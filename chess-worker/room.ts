import { DurableObject } from 'cloudflare:workers';
import { apply, other, restore, roleNames, square, view, type Command, type Hello, type Reply, type Seat, type Snapshot } from '../src/lib/chess';

interface Env {
  ROOMS: DurableObjectNamespace<ChessRoom>;
  /** Set by `npm run chess:dev` only. */
  LOCAL?: string;
}
type Room = Omit<Snapshot, 'online'> & { keys: [string, string]; expires: number };
type Session = { seat: Seat; since: number; count: number; points: number };

const lifetime = 30 * 24 * 60 * 60 * 1000;
const token = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);
const send = (ws: WebSocket, reply: Reply) => ws.send(JSON.stringify(reply));
function stop(ws: WebSocket, reason: string) {
  send(ws, { type: 'stop', reason });
  ws.close(4000, 'Session ended');
}
function name(value: unknown) {
  return typeof value === 'string' && value.length <= 24
    ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim()
    : '';
}

export default {
  fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    // Everything else the page links to lives on the main site.
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return Response.redirect('https://nasser1931.com' + url.pathname + url.search, 302);
    const origin = request.headers.get('Origin') ?? '';
    const local = env.LOCAL === 'yes' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
    const site = /^https:\/\/((chess\.)?nasser1931\.com|nasser-portfolio(--[a-z0-9-]+)?\.web\.app|nasser-portfolio\.firebaseapp\.com)$/.test(origin);
    if (!local && !site) return new Response('Forbidden', { status: 403 });
    const id = url.pathname.slice(1);
    if (!token(id)) return new Response('Expected a room', { status: 400 });
    return env.ROOMS.getByName(id).fetch(request);
  },
};

export class ChessRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  fetch() {
    const [client, socket] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(socket);
    return new Response(null, { status: 101, webSocket: client });
  }

  private read() {
    return this.ctx.storage.kv.get<Room>('room');
  }

  private save(room: Room) {
    room.expires = Date.now() + lifetime;
    this.ctx.storage.kv.put('room', room);
    this.ctx.waitUntil(this.ctx.storage.setAlarm(room.expires));
  }

  private broadcast(room: Room, skip?: WebSocket) {
    const online: [boolean, boolean] = [false, false];
    const peers = new Map<WebSocket, Seat>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === skip || ws.readyState !== WebSocket.OPEN) continue;
      const session: Session | null = ws.deserializeAttachment();
      if (session) {
        online[session.seat] = true;
        peers.set(ws, session.seat);
      }
    }
    const { names, host, messages, board } = room;
    for (const [ws, seat] of peers) {
      const state = { names, host, messages, board: view(board, seat), online };
      send(ws, { type: 'state', state, seat, invite: seat === host ? room.keys[other(host)] : undefined });
    }
  }

  private join(ws: WebSocket, hello: Hello, room: Room | undefined) {
    if (!token(hello.key)) return stop(ws, 'This link is incomplete. Ask your friend to send it again.');
    if (!room) {
      if (hello.host !== 0 && hello.host !== 1) return stop(ws, 'This room has closed or expired.');
      const board = restore(hello.start, hello.host);
      if (!board || !token(hello.invite) || hello.invite === hello.key) return stop(ws, 'Could not start this position.');
      const keys: Room['keys'] = [hello.key, hello.invite];
      if (hello.host === 1) keys.reverse();
      room = { board, host: hello.host, keys, names: ['', ''], messages: [], expires: 0 };
    }
    // The link is the seat, so each person can come back from any browser or device.
    const index = room.keys.indexOf(hello.key);
    if (index < 0) return stop(ws, 'This link does not open this room. Ask your friend to send it again.');
    const seat: Seat = index === 0 ? 0 : 1;
    room.names[seat] = name(hello.name) || room.names[seat] || roleNames[seat];
    const session: Session = { seat, since: Date.now(), count: 0, points: 0 };
    ws.serializeAttachment(session);
    this.save(room);
    this.broadcast(room);
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const session: Session | null = ws.deserializeAttachment();
    if (typeof raw !== 'string' || raw.length > (session ? 1200 : 9000)) return stop(ws, 'Message too long.');
    let cmd: Command;
    try {
      cmd = JSON.parse(raw);
    } catch {
      return stop(ws, 'Invalid message.');
    }
    const room = this.read();
    if (room && room.expires <= Date.now()) return this.closeRoom('This room has expired.');
    if (!session && cmd?.type === 'hello') return this.join(ws, cmd, room);
    if (!room || !session) return stop(ws, 'Open a new invitation.');
    const { seat } = session;
    if (Date.now() - session.since > 5000) {
      session.since = Date.now();
      session.count = 0;
      session.points = 0;
    }
    if (cmd?.type === 'point') session.points++;
    else session.count++;
    ws.serializeAttachment(session);
    if (session.count > 40) return send(ws, { type: 'error', reason: 'Please wait a few seconds before trying again.' });
    const relay = (reply: Reply) => {
      for (const peer of this.ctx.getWebSockets()) {
        if (peer.readyState === WebSocket.OPEN && peer.deserializeAttachment()?.seat === other(seat)) send(peer, reply);
      }
    };
    // Selections and pointers are transient. Never relay a player's intentions during a match.
    if (cmd?.type === 'point') {
      const at = cmd.at;
      const inside = Array.isArray(at) && at.length === 2 && at.every(n => typeof n === 'number' && n >= 0 && n <= 1);
      if (session.points <= 60 && room.board.mode === 'lesson' && (at === null || inside)) relay({ type: 'point', at });
      return;
    }
    if (cmd?.type === 'focus') {
      if (room.board.mode !== 'lesson' || cmd.revision !== room.board.revision || (cmd.square !== null && !square(cmd.square))) return;
      relay({ type: 'focus', square: cmd.square, revision: cmd.revision });
      return;
    }
    if (cmd?.type === 'end' && seat === room.host) return this.closeRoom('The host closed this room.');
    if (cmd?.type === 'chat' && typeof cmd.text === 'string' && cmd.text.trim() && cmd.text.length <= 400) {
      room.messages = [...room.messages.slice(-59), { seat, text: cmd.text.trim(), time: Date.now() }];
    } else if (cmd?.type === 'act' && cmd.action && cmd.revision === room.board.revision) {
      if (['game', 'ask'].includes(cmd.action.type) && !room.names[other(seat)])
        return send(ws, { type: 'error', reason: 'Wait for your friend to join first.' });
      const board = apply(room.board, cmd.action, seat);
      if (!board) return send(ws, { type: 'error', reason: 'That action is unavailable in this position.' });
      room.board = board;
    } else {
      return send(ws, { type: 'error', reason: 'The board changed. Please try again.' });
    }
    this.save(room);
    this.broadcast(room);
  }

  webSocketClose(ws: WebSocket) {
    const room = this.read();
    if (room && ws.deserializeAttachment()) this.broadcast(room, ws);
  }

  webSocketError(ws: WebSocket) {
    this.webSocketClose(ws);
  }

  private async closeRoom(message: string) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState === WebSocket.OPEN) stop(ws, message);
    }
    await this.ctx.storage.deleteAll();
  }

  async alarm() {
    const room = this.read();
    if (room && room.expires > Date.now()) return this.ctx.storage.setAlarm(room.expires);
    await this.closeRoom('This room has expired.');
  }
}
