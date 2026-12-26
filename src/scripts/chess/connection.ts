import type { Command, Focus, Hello, Reply, Seat, Snapshot } from '../../lib/chess';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const endpoint = local ? 'ws://127.0.0.1:8787' : import.meta.env.PUBLIC_CHESS_SERVER;
const token = () => crypto.randomUUID().replaceAll('-', '');
const prefix = 'chess-room:';

export function invitation() {
  const parts = /^#([a-f0-9]{32})(?:\.([a-f0-9]{32}))?$/.exec(location.hash);
  if (!parts) return null;
  const [, id, invite] = parts;
  try {
    const saved = localStorage.getItem(prefix + id);
    const member: { key: string; invite?: string } | null = saved && JSON.parse(saved);
    return { id, invite: member?.invite ?? invite, key: member?.key };
  } catch {
    return { id, invite, key: undefined };
  }
}

export function connect(
  join: Omit<Hello, 'type' | 'key'> & { id?: string; key?: string },
  update: (state: Snapshot, seat: Seat, first: boolean) => void,
  focus: (selection: Focus) => void,
  status: (message: string) => void,
  error: (message: string) => void,
  stop: (message: string) => void,
) {
  const id = join.id ?? token();
  const key = join.key ?? token();
  const invite = join.id ? join.invite : token();
  const url = new URL(location.pathname, location.origin);
  url.hash = id;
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
      const hello: Hello = initial ? { ...join, type: 'hello', key, invite } : { type: 'hello', key };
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
      if (reply.type === 'focus') return focus(reply);
      if (reply.type !== 'state') return;
      clearTimeout(timeout);
      retry = 0;
      if (initial) {
        try {
          localStorage.setItem(prefix + id, JSON.stringify({ key, invite: reply.state.host === reply.seat ? invite : undefined }));
        } catch {
          error('This browser cannot save your seat. Keep this tab open.');
        }
        history.replaceState(null, '', url);
      }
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
    link: url.href + '.' + invite,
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
