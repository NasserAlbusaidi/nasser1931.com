import { Chess, type PieceSymbol } from 'chess.js';
import { apply, colour, fresh, lessons, other, position, result, roleNames, sideFor, type Action, type Seat, type Snapshot } from '../../lib/chess';
import { createBoard, piece } from './board';
import { connect, invitation } from './connection';

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const button = (id: string) => el<HTMLButtonElement>('#' + id);
const popup = el<HTMLDialogElement>('#popup');
const content = el('#content');
const icon = (id: string) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
let board = fresh();
let room: Snapshot | null = null;
let seat: Seat | null = null;
let connection: ReturnType<typeof connect> | null = null;
let tab = 'practice';
let busy = false;
let timer = 0;
let unread = 0;

function notify(text: string) {
  const box = el('#toast');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => box.hidden = true, 3200);
}

function dialog(title: string, html: string) {
  el('#dialog-title').textContent = title;
  content.innerHTML = html;
  if (!popup.open) popup.showModal();
}
button('close').onclick = () => popup.close();

function confirmAction(title: string, explanation: string, label: string, run: () => void) {
  dialog(title, '<p></p><div class="actions"><button id="cancel">Cancel</button><button class="primary" id="confirm"></button></div>');
  el('#content p').textContent = explanation;
  button('confirm').textContent = label;
  button('cancel').onclick = () => popup.close();
  const revision = board.revision;
  button('confirm').onclick = () => {
    popup.close();
    if (revision !== board.revision) return notify('The board changed. Please try again.');
    run();
  };
}

button('help').onclick = () => {
  dialog('How to play', `
    <h3>Learn together</h3>
    <p>Choose <b>Invite a friend</b>, pick your role and send the link. Your friend gets the other role. You can both move pieces and draw.</p>
    <h3>Move a piece</h3>
    <p>White goes first. Select a piece, then tap a dot or a marked capture. You can also drag. Use the arrow keys and Enter with a keyboard.</p>
    <h3>Explain a move</h3>
    <p>Choose <b>Arrow</b> and tap two squares, or <b>Circle</b> and tap one. You can also right-drag or right-click. Choose <b>Move</b> to play again.</p>
    <h3>Review or play</h3>
    <p>Pick a move in <b>Moves</b> to go back together. A new move replaces the later moves. Choose <b>Game</b> for a match with fixed colours.</p>
    <div class="actions"><button class="primary" id="got-it">Got it</button><a href="/play/chess-license.txt" target="_blank" rel="noopener">chess.js licence</a></div>`);
  button('got-it').onclick = () => popup.close();
};

function localPlayer(): Seat {
  if (board.mode === 'lesson') return 0;
  return new Chess(position(board)).turn() === 'w' ? board.white : other(board.white);
}

function act(action: Action) {
  if (busy) return notify('Wait for the room to reconnect.');
  if (connection) {
    connection.send({ type: 'act', action, revision: board.revision });
    return;
  }
  const next = apply(board, action, localPlayer());
  if (!next) return notify('That action is unavailable in this position.');
  board = next;
  render();
}

const paint = createBoard(act, choose => {
  const choices: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  const black = new Chess(position(board)).turn() === 'b';
  dialog('Promote your pawn', '<div class="promotions">' + choices.map((p, i) =>
    `<button>${piece(p, black)}${['Queen', 'Rook', 'Bishop', 'Knight'][i]}</button>`).join('') + '</div>');
  content.querySelectorAll('button').forEach((btn, i) => btn.onclick = () => {
    popup.close();
    choose(choices[i]);
  });
}, notify, square => {
  if (room && seat !== null && room.online[other(seat)] && board.mode === 'lesson' && !busy)
    connection?.send({ type: 'focus', square, revision: board.revision });
});

function openTab(name: string) {
  tab = name;
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(btn => {
    const id = btn.dataset.tab!;
    btn.setAttribute('aria-pressed', String(tab === id));
    el('#' + id).hidden = tab !== id;
  });
  if (tab === 'chat') {
    unread = 0;
    el('#unread').hidden = true;
    el('#messages').scrollTop = el('#messages').scrollHeight;
  }
  if (tab === 'moves') scrollMoves();
}
document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(btn => btn.onclick = () => {
  openTab(btn.dataset.tab!);
  if (window.innerWidth < 900 && tab !== 'practice') el('#' + tab).scrollIntoView({ block: 'nearest' });
});

function scrollMoves() {
  const list = el('#moves');
  const active = list.querySelector<HTMLElement>('.current');
  if (active) list.scrollTop = active.offsetTop - list.clientHeight / 2;
}

function renderMoves() {
  const list = el('#moves');
  const review = board.mode === 'lesson';
  if (!board.steps.length) {
    list.innerHTML = '<p class="empty">No moves yet. Select a white piece to begin.</p>';
    return;
  }
  list.replaceChildren();
  function add(label: string, index: number) {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.disabled = !review;
    btn.classList.toggle('current', index === board.index);
    btn.onclick = () => act({ type: 'jump', index });
    list.append(btn);
  }
  if (review) add('Starting position', 0);
  board.steps.forEach((move, i) => {
    const ply = i % 2 ? '…' : '.';
    add(`${Math.floor(i / 2) + 1}${ply} ${move.san}  ·  ${move.from} → ${move.to}`, i + 1);
  });
  scrollMoves();
}

function renderChat() {
  const log = el('#messages');
  const atEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 60;
  const input = el<HTMLInputElement>('#send input');
  input.disabled = !room;
  el<HTMLButtonElement>('#send button').disabled = !room;
  if (!room) {
    log.innerHTML = '<div class="empty"><p>Invite someone to chat while you play.</p><button class="outlined">Invite a friend</button></div>';
    el('#messages button').onclick = invite;
    return;
  }
  if (!room.messages.length) {
    log.innerHTML = '<p class="empty">Use this chat to explain a move or ask a question.</p>';
    return;
  }
  log.replaceChildren();
  for (const msg of room.messages) {
    const row = document.createElement('p');
    const sender = document.createElement('strong');
    sender.textContent = msg.seat === seat ? 'You' : room.names[msg.seat];
    const time = document.createElement('time');
    time.textContent = new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const text = document.createElement('span');
    text.dir = 'auto';
    text.textContent = msg.text;
    row.classList.toggle('mine', msg.seat === seat);
    row.append(sender, time, text);
    log.append(row);
  }
  if (atEnd || room.messages.at(-1)?.seat === seat) log.scrollTop = log.scrollHeight;
}

el<HTMLFormElement>('#send').onsubmit = event => {
  event.preventDefault();
  const input = el<HTMLInputElement>('#send input');
  const text = input.value.trim();
  if (text && !busy && connection?.send({ type: 'chat', text })) input.value = '';
  input.focus();
};

function renderPeople() {
  const people = el('#people');
  const joined = room && seat !== null && room.names[other(seat)];
  people.hidden = !room;
  button('room-options').hidden = !room;
  button('invite').innerHTML = joined ? icon('users') + '<span>Room settings</span>' :
    room ? icon('link') + '<span>Invite link</span>' : icon('invite') + '<span>Invite a friend</span>';
  if (!room || seat === null) return;
  people.replaceChildren();
  for (const index of [seat, other(seat)]) {
    const row = document.createElement('div');
    row.classList.toggle('here', room.online[index]);
    const name = document.createElement('strong');
    name.dir = 'auto';
    name.textContent = room.names[index] ? (index === seat ? 'You' : room.names[index]) : 'Waiting…';
    const role = document.createElement('span');
    role.textContent = board.mode === 'lesson' ? roleNames[index] : colour(sideFor(board, index));
    if (!room.online[index] && room.names[index]) role.textContent += ' · Offline';
    row.append(name, role);
    people.append(row);
  }
}

function renderExercise(chess: Chess) {
  const item = lessons[board.lesson];
  const box = el('#exercise');
  box.hidden = !item;
  if (!item) return;
  const success = board.index === 1 && item.solved(chess);
  el('#exercise h2').textContent = item.title;
  el('#exercise p').textContent = success ? item.success : board.index > 0 ? 'Try again or explore this line together.' : item.goal;
  el('#solution').textContent = item.hint;
  button('clue').hidden = success;
  if (success) el('#solution').hidden = true;
  button('clue').textContent = el('#solution').hidden ? 'Show hint' : 'Hide hint';
}
button('clue').onclick = () => {
  el('#solution').hidden = !el('#solution').hidden;
  button('clue').textContent = el('#solution').hidden ? 'Show hint' : 'Hide hint';
};

function render() {
  const game = board.mode === 'game';
  const chess = new Chess(position(board));
  const end = result(board, chess);
  const side = colour(chess.turn());
  const yours = seat !== null && chess.turn() === sideFor(board, seat);
  paint.render(board, seat);
  el('#turn i').classList.toggle('dark-piece', chess.turn() === 'b');
  el('#turn i').hidden = !!end;
  el('#turn span').textContent = end || (chess.isCheck() ? 'Check · ' : '') + (game && yours ? 'Your move · ' + side : side + ' to move');
  button('undo').disabled = board.index === 0;
  button('redo').disabled = board.index === board.steps.length;
  for (const id of ['undo', 'redo', 'reset']) button(id).hidden = game;
  button('lesson').setAttribute('aria-pressed', String(!game));
  button('game').setAttribute('aria-pressed', String(game));
  el('#lesson-tools').hidden = game;
  el('#match').hidden = !game;
  button('resign').hidden = !!end;
  button('again').hidden = !end;
  button('review').hidden = !end;
  el('[data-tab="practice"]').hidden = game;
  if (game) {
    if (tab === 'practice') openTab('moves');
    el('#match-info').textContent = end || (seat === null ? 'Pass the device after each move.' :
      'You play ' + colour(sideFor(board, seat)) + '. ' + (yours ? 'Choose your move.' : 'Waiting for your friend.'));
  } else renderExercise(chess);
  renderPeople();
  renderMoves();
}

function loadPosition(lesson: number, ask = true) {
  const change = () => {
    el('#solution').hidden = true;
    act({ type: 'lesson', lesson });
    openTab('practice');
    if (window.innerWidth < 900) el('#board').scrollIntoView({ block: 'start' });
  };
  if (ask && (board.steps.length || board.marks.length)) {
    confirmAction('Replace this position?', 'This clears the moves and drawings' + (room ? ' for both of you.' : '.'), lesson === -1 ? 'Reset board' : 'Load position', change);
  } else change();
}
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(btn => btn.onclick = () => loadPosition(Number(btn.dataset.preset)));
button('retry').onclick = () => loadPosition(board.lesson, false);
button('undo').onclick = () => act({ type: 'jump', index: board.index - 1 });
button('redo').onclick = () => act({ type: 'jump', index: board.index + 1 });
button('reset').onclick = () => loadPosition(-1);

function gameDialog() {
  if (room && seat !== null && !room.names[other(seat)]) return showLink();
  const rematch = board.mode === 'game';
  const white = rematch ? other(board.white) : 0;
  const start = (pick: Seat) => {
    popup.close();
    act({ type: 'game', white: pick });
    openTab('moves');
  };
  if (room && seat !== null) {
    dialog(rematch ? 'Play again' : 'Start a game', `
      <p>Choose your colour. White moves first. This replaces the current position for both of you.</p>
      <div class="actions"><button class="outlined" id="black">Play Black</button><button class="primary" id="white">Play White</button></div>`);
    button('white').onclick = () => start(seat!);
    button('black').onclick = () => start(other(seat!));
  } else {
    dialog('Play a game', '<p>Invite a friend to play online, or take turns on this device. A new game clears the board.</p><div class="actions"><button id="local">Same device</button><button class="primary" id="online">Invite a friend</button></div>');
    button('online').onclick = invite;
    button('local').onclick = () => start(white);
  }
}
button('game').onclick = () => {
  if (board.mode === 'lesson' || result(board, new Chess(position(board)))) gameDialog();
};
button('again').onclick = gameDialog;
button('resign').onclick = () => {
  const player = seat ?? localPlayer();
  confirmAction('Resign this game?', colour(sideFor(board, other(player))) + ' wins. You can still review the moves.', 'Resign', () => act({ type: 'resign' }));
};
button('review').onclick = button('lesson').onclick = () => {
  if (board.mode !== 'game') return openTab('practice');
  if (!result(board, new Chess(position(board)))) return notify('Finish the game or resign to review it.');
  act({ type: 'review' });
  openTab('moves');
};

function showLink() {
  if (!connection) return;
  dialog('Invite your friend', `
    <p>Send this link to one person. They get the <b>${roleNames[other(seat!)]}</b> seat. Keep this page open to see them join.</p>
    <label>Invitation link<input id="link" readonly /></label>
    <div class="actions"><button class="outlined" id="waiting">Back to board</button><button class="primary" id="copy">${icon('copy')}Copy link</button></div>`);
  const field = el<HTMLInputElement>('#link');
  field.value = connection.link;
  field.onfocus = () => field.select();
  button('waiting').onclick = () => popup.close();
  button('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      button('copy').textContent = 'Link copied';
    } catch {
      field.select();
      button('copy').textContent = 'Copy selected text';
    }
  };
}

function settings() {
  if (!room) return;
  dialog('Room settings', '<p>Use this browser to return to your seat. The room and its last 60 messages expire after 24 hours of inactivity.</p><div class="actions"><button id="leave">Leave room</button><button class="outlined" id="end">End room</button></div>');
  button('leave').onclick = () => location.assign(location.pathname + '?leave');
  button('end').hidden = seat !== room.host;
  button('end').onclick = () => confirmAction('End this room?', 'This deletes the chat and the board for both of you.', 'End room', () => connection?.send({ type: 'end' }));
}
button('room-options').onclick = settings;

function startRoom(options: Parameters<typeof connect>[0]) {
  popup.close();
  busy = true;
  function status(message: string) {
    busy = !!message;
    el('#connection').textContent = message;
    el('#connection').hidden = !message;
    button('invite').disabled = busy;
  }
  connection = connect(options, (state, who, first) => {
    const partner = other(who);
    const previous = room;
    const last = state.messages.at(-1);
    const newMessage = last && last.time !== previous?.messages.at(-1)?.time;
    const joined = !previous?.names[partner] && state.names[partner];
    seat = who;
    room = state;
    board = state.board;
    if (first || previous?.board.revision !== board.revision) {
      if (previous?.board.lesson !== board.lesson) {
        el('#solution').hidden = true;
        if (board.lesson >= 0) openTab('practice');
      }
      render();
    } else {
      if (!state.online[partner]) paint.watch(null);
      renderPeople();
    }
    if (first || newMessage) renderChat();
    if (joined) {
      if (popup.open && document.getElementById('link')) popup.close();
      if (!first) notify(state.names[partner] + ' joined the room.');
      if (board.lesson < 0 && board.mode === 'lesson') openTab('chat');
    }
    if (first && state.host === who && !state.names[partner]) showLink();
    if (!first && newMessage && last.seat !== seat) {
      if (tab !== 'chat') {
        el('#unread').hidden = false;
        el('#unread').textContent = String(++unread);
      }
      if (tab !== 'chat' || el('#messages').getBoundingClientRect().bottom > window.innerHeight)
        notify(state.names[partner] + ' · ' + last.text.slice(0, 70));
    }
  }, selection => {
    if (selection.revision === board.revision && board.mode === 'lesson') paint.watch(selection.square);
  }, status, notify, message => {
    const shared = !!room;
    status('');
    room = null;
    seat = null;
    connection = null;
    if (shared) board = fresh();
    render();
    renderChat();
    openTab('practice');
    unread = 0;
    el('#unread').hidden = true;
    el<HTMLInputElement>('#send input').value = '';
    el('#toast').hidden = true;
    dialog(shared ? 'Room closed' : 'Room unavailable', '<p></p><button class="primary" id="return">Back to board</button>');
    el('#content p').textContent = message;
    button('return').onclick = () => popup.close();
  });
}

function invite() {
  if (room && seat !== null) return room.names[other(seat)] ? settings() : showLink();
  if (board.mode === 'game') {
    return confirmAction('Share this position?', 'This ends the game on this device and opens the current position as a lesson.', 'Continue', () => {
      board = { ...board, mode: 'lesson', resigned: undefined, revision: board.revision + 1 };
      render();
      invite();
    });
  }
  dialog('Invite a friend', `
    <p>Choose your role. Your friend gets the other one. You can both move pieces, draw and chat.</p>
    <form id="create">
      <fieldset><legend>I want to</legend>
        <label><input type="radio" name="role" value="0" checked/>Learn</label>
        <label><input type="radio" name="role" value="1"/>Teach</label>
      </fieldset>
      <label>Your name <small>(optional)</small><input type="text" name="name" maxlength="24" autocomplete="given-name" placeholder="Use my role"/></label>
      <p class="fine">Only two seats. The board and chat expire after 24 hours of inactivity.</p>
      <button class="primary">${icon('link')}Create invite link</button>
    </form>`);
  el<HTMLFormElement>('#create').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    startRoom({ host: Number(form.get('role')) as Seat, name: String(form.get('name')),
      start: { lesson: board.lesson, moves: board.steps.slice(0, board.index).map(m => m.san), marks: board.marks } });
  };
}
button('invite').onclick = invite;

render();
renderChat();
if (location.search === '?leave') history.replaceState(null, '', location.pathname);
// Opening another invitation in this tab changes only the fragment.
window.addEventListener('hashchange', () => {
  if (!location.hash || invitation()) location.reload();
});
const entry = invitation();
if (entry?.key) startRoom(entry);
else if (entry) {
  dialog('Join the chess room', `
    <p>Your friend saved you a seat. You can both move pieces, draw and chat.</p>
    <form id="join">
      <label>Your name <small>(optional)</small><input type="text" name="name" maxlength="24" autocomplete="given-name" placeholder="Use my role"/></label>
      <button class="primary">Join room</button>
    </form>`);
  el<HTMLFormElement>('#join').onsubmit = event => {
    event.preventDefault();
    startRoom({ ...entry, name: String(new FormData(event.currentTarget as HTMLFormElement).get('name')) });
  };
}
