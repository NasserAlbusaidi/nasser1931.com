import type { Command, Focus, Hello, Point, Reply, Seat, Snapshot } from '../../lib/chess';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const endpoint = local ? 'ws://127.0.0.1:8787' : (import.meta.env.PUBLIC_CHESS_SERVER ?? '');
const token = () => crypto.randomUUID().replaceAll('-', '');
const prefix = 'chess-room:';

type Saved = { key: string; seen?: number; friend?: string };

function saved(id: string): Saved | null {
  try {
    const value = localStorage.getItem(prefix + id);
    return value && JSON.parse(value);
  } catch {
    return null;
  }
}

export function invitation() {
  const parts = /^#([a-f0-9]{32})(?:\.([a-f0-9]{32}))?$/.exec(location.hash);
  if (!parts) return null;
  const [, id, key] = parts;
  const member = saved(id);
  return { id, key: member?.key ?? key, returning: !!member };
}

/** The room this browser was in last, if it has not expired. */
export function lastRoom() {
  let last: { id: string; seen: number; friend: string } | null = null;
  try {
    for (const name of Object.keys(localStorage)) {
      if (!name.startsWith(prefix)) continue;
      const id = name.slice(prefix.length);
      const { seen = 0, friend = '' } = saved(id) ?? {};
      if (Date.now() - seen < 30 * 24 * 60 * 60 * 1000 && seen > (last?.seen ?? 0)) last = { id, seen, friend };
    }
  } catch {
    return null;
  }
  return last;
}

export function connect(
  join: Omit<Hello, 'type' | 'key'> & { id?: string; key?: string },
  update: (state: Snapshot, seat: Seat, first: boolean) => void,
  peer: (event: Focus | Point) => void,
  status: (message: string) => void,
  error: (message: string) => void,
  stop: (message: string) => void,
) {
  const id = join.id ?? token();
  const key = join.key ?? token();
  let invite = join.id ? '' : token();
  const url = new URL(location.pathname, location.origin);
  let socket: WebSocket;
  let closed = false;
  let initial = true;
  let retry = 0;
  let heartbeat = 0;
  let last = 0;
  let timeout = 0;

  function finish(message: string) {
    closed = true;
    clearTimeout(timeout);
    clearInterval(heartbeat);
    socket?.close();
    history.replaceState(null, '', location.pathname);
    try {
      localStorage.removeItem(prefix + id);
    } catch {
      error('Browser storage is unavailable.');
    }
    stop(message);
  }

  function open() {
    if (closed) return;
    if (!endpoint) return finish('Online rooms are not configured on this site yet.');
    status(initial ? 'Connecting to the room…' : 'Reconnecting…');
    const ws = socket = new WebSocket(endpoint + '/' + id);
    timeout = window.setTimeout(() => ws.close(), 12000);
    ws.onopen = () => {
      const hello: Hello = initial ? { type: 'hello', name: join.name, host: join.host, start: join.start, key, invite: invite || undefined } : { type: 'hello', key };
      ws.send(JSON.stringify(hello));
      last = Date.now();
      heartbeat = window.setInterval(() => {
        if (Date.now() - last > 55000) ws.close();
        else if (ws.readyState === WebSocket.OPEN) ws.send('ping');
      }, 20000);
    };
    ws.onmessage = event => {
      last = Date.now();
      if (event.data === 'pong') return;
      const reply = JSON.parse(event.data) as Reply;
      if (reply.type === 'stop') return finish(reply.reason);
      if (reply.type === 'error') return error(reply.reason);
      if (reply.type === 'focus' || reply.type === 'point') return peer(reply);
      if (reply.type !== 'state') return;
      clearTimeout(timeout);
      retry = 0;
      invite = reply.invite ?? '';
      try {
        const friend = reply.state.names[reply.seat ? 0 : 1];
        localStorage.setItem(prefix + id, JSON.stringify({ key, seen: Date.now(), friend } satisfies Saved));
      } catch {
        if (initial) error('This browser cannot save your seat. Keep your link.');
      }
      // A guest keeps the full link, so "open in browser" from a chat app still works.
      // The host's address stays without a key, in case they send that instead of the invitation.
      url.hash = reply.invite ? id : id + '.' + key;
      if (initial) history.replaceState(null, '', url);
      status('');
      update(reply.state, reply.seat, initial);
      initial = false;
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      clearInterval(heartbeat);
      if (closed) return;
      if (initial && retry >= 2) {
        closed = true;
        stop('Could not connect. Check your connection and try again.');
        return;
      }
      status('Connection lost. Reconnecting…');
      timeout = window.setTimeout(open, Math.min(8000, 500 * 2 ** retry++) + Math.random() * 300);
    };
  }

  queueMicrotask(open);
  return {
    /** The friend's link. Only the host can see it. */
    get link() {
      url.hash = id + '.' + invite;
      return url.href;
    },
    /** The same seat on another device. */
    get own() {
      url.hash = id + '.' + key;
      return url.href;
    },
    send(cmd: Command) {
      if (socket?.readyState !== WebSocket.OPEN || closed) {
        error('Wait for the room to reconnect.');
        return false;
      }
      socket.send(JSON.stringify(cmd));
      return true;
    },
  };
}
