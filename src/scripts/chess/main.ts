import type { Chess, Color, PieceSymbol, Square } from 'chess.js';
import { apply, colour, fresh, lessons, load, other, position, result, roleNames, sideFor, solved, startOf, starsLeft, type Action, type Board, type Offer, type Seat, type Snapshot } from '../../lib/chess';
import { createBoard, piece } from './board';
import { connect, invitation, lastRoom } from './connection';
import { play, soundOn, toggleSound } from './sound';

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
let entering = false;

const friend = () => room && seat !== null ? room.names[other(seat)] || 'your friend' : 'your friend';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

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

function guide(title: string, lines: string) {
  dialog(title, lines + `<div class="actions"><button class="primary" id="got-it">Got it</button><a href="/play/chess-license.txt" target="_blank" rel="noopener">chess.js licence</a></div>`);
  button('got-it').onclick = () => popup.close();
}
const line = (name: string, text: string) => `<li>${icon(name)}<span>${text}</span></li>`;
const teacherGuide = '<ul class="guide">' +
  line('move', '<b>Move</b> pieces for either side. Your friend sees every move and your mouse.') +
  line('arrow', '<b>Arrow</b> and <b>Circle</b> draw on the board to explain an idea.') +
  line('ask', '<b>Ask a move</b>: play the right move in secret, then your friend tries to find it.') +
  line('setup', '<b>Set up</b> builds any position. Put pieces anywhere, even one piece on its own.') +
  line('attacks', '<b>Attacked</b> marks every piece that can be taken.') +
  line('game', '<b>Game</b> starts a match. <b>Pause</b> it to explain something, then carry on.') + '</ul>';
const learnerGuide = '<ul class="guide">' +
  line('move', 'Tap a piece to see where it can go, then tap a dot. You can also drag it.') +
  line('practice', '<b>Practice</b> has six short lessons on how the pieces move. Start there if you are new.') +
  line('arrow', '<b>Arrow</b> and <b>Circle</b> show your friend what you mean.') +
  line('chat', '<b>Chat</b> about a square by its name, like e4. Tap the name to see the square.') +
  line('undo', 'You can always step back, in a lesson or by asking in a game.') + '</ul>';
button('help').onclick = () => guide('How to play', seat === 1 ? teacherGuide + '<h3>Your friend</h3>' + learnerGuide : seat === 0 ? learnerGuide :
  '<p>Use the board alone, or choose <b>Invite a friend</b> and send the link.</p>' + learnerGuide + '<h3>To teach</h3>' + teacherGuide);

function localPlayer(): Seat {
  if (board.mode === 'lesson') return 0;
  return load(position(board)).turn() === 'w' ? board.white : other(board.white);
}

function act(action: Action) {
  if (busy) return notify('Wait for the room to reconnect.');
  if (connection) {
    connection.send({ type: 'act', action, revision: board.revision });
    return;
  }
  if (action.type === 'ask') return notify('Invite a friend first, then ask them to find a move.');
  let next = apply(board, action, localPlayer());
  // On one device both players are here, so a request is already an agreement.
  if (next?.offer) next = apply(next, { type: 'reply', yes: true }, other(next.offer.seat));
  if (!next) return notify(action.type === 'setup' ? 'The kings cannot stand like that. One of them could be taken.' : 'That action is unavailable in this position.');
  const previous = board;
  board = next;
  react(previous);
  render();
}

/** Sounds for whatever just changed. */
function react(previous: Board) {
  const { verdict } = board;
  if (verdict && !verdict.ok) return play('wrong');
  if (solved(board) && !solved(previous)) return play('right');
  if (verdict && !verdict.shown) return play('right');
  if (board.index !== previous.index + 1 || board.mode !== previous.mode) return;
  const { san } = board.steps[board.index - 1];
  play(/[+#]/.test(san) ? 'check' : san.includes('x') || starsLeft(board).length < starsLeft(previous).length ? 'capture' : 'move');
}

const paint = createBoard(act, choose => {
  const choices: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  const black = load(position(board)).turn() === 'b';
  dialog('Promote your pawn', '<div class="promotions">' + choices.map((p, i) =>
    `<button>${piece(p, black)}${['Queen', 'Rook', 'Bishop', 'Knight'][i]}</button>`).join('') + '</div>');
  content.querySelectorAll('button').forEach((btn, i) => btn.onclick = () => {
    popup.close();
    choose(choices[i]);
  });
}, notify, square => {
  if (room && seat !== null && room.online[other(seat)] && board.mode === 'lesson' && !busy)
    connection?.send({ type: 'focus', square, revision: board.revision });
}, at => {
  if (room && seat !== null && room.online[other(seat)] && !busy) connection?.send({ type: 'point', at });
}, tool => {
  el('#setup').hidden = tool !== 'setup';
  el('.chess').classList.toggle('editing', tool === 'setup');
  if (tool === 'setup' && window.innerWidth < 900) el('#board').scrollIntoView({ block: 'start' });
});

document.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach(btn => btn.onclick = () => {
  const [color, type] = btn.dataset.brush!;
  paint.setBrush(btn.dataset.brush === 'erase' ? null : { color: color as Color, type: type as PieceSymbol });
  document.querySelectorAll('[data-brush]').forEach(other => other.setAttribute('aria-pressed', String(other === btn)));
});
button('empty').onclick = () => paint.empty();
button('done').onclick = () => paint.chooseTool('move');
button('side').onclick = () => {
  const turn = load(position(board)).turn() === 'w' ? 'b' : 'w';
  paint.turn(turn);
};
// Asking needs someone to answer.
el<HTMLButtonElement>('[data-tool=ask]').addEventListener('click', event => {
  if (room && seat !== null && room.names[other(seat)]) return;
  event.stopImmediatePropagation();
  dialog('Ask a move', '<p>Play a move in secret, and your friend tries to find it. You need a friend in the room first.</p><div class="actions"><button class="primary" id="ask-invite">Invite a friend</button></div>');
  button('ask-invite').onclick = invite;
}, { capture: true });
document.querySelectorAll<HTMLButtonElement>('[data-offer]').forEach(btn => btn.onclick = () => act({ type: 'offer', what: btn.dataset.offer as Offer }));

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
    list.innerHTML = '<p class="empty">No moves yet.</p>';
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
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.send input, .send button').forEach(field => field.disabled = !room);
  const latest = room?.messages.at(-1);
  el('#dock').hidden = !room;
  el('.chess').classList.toggle('docked', !!room);
  button('latest').hidden = !latest;
  button('latest').dir = 'auto';
  if (latest) button('latest').textContent = (latest.seat === seat ? 'You' : room!.names[latest.seat]) + ': ' + latest.text;
  renderQuick();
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
    // A square's name in a message points at that square.
    for (const part of msg.text.split(/\b([a-h][1-8])\b/)) {
      if (!/^[a-h][1-8]$/.test(part)) {
        text.append(part);
        continue;
      }
      const chip = document.createElement('button');
      chip.className = 'chip';
      chip.textContent = part;
      chip.onclick = () => {
        paint.flash(part as Square);
        if (window.innerWidth < 900) el('#board').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
      };
      text.append(chip);
    }
    row.classList.toggle('mine', msg.seat === seat);
    row.append(sender, time, text);
    log.append(row);
  }
  if (atEnd || room.messages.at(-1)?.seat === seat) log.scrollTop = log.scrollHeight;
}

const quick = [
  ['Why?', 'Show me', 'I’m stuck', 'Got it 👍'],
  ['Nice move! 👏', 'Look again 👀', 'What does it attack?', 'Your turn'],
];
function renderQuick() {
  const row = el('#quick');
  row.hidden = !room;
  if (seat === null || row.dataset.seat === String(seat)) return;
  row.dataset.seat = String(seat);
  row.replaceChildren(...quick[seat].map(text => {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.onclick = () => {
      if (!busy) connection?.send({ type: 'chat', text });
    };
    return btn;
  }));
}

document.querySelectorAll<HTMLFormElement>('.send').forEach(form => form.onsubmit = event => {
  event.preventDefault();
  const input = form.querySelector('input')!;
  const text = input.value.trim();
  if (text && !busy && connection?.send({ type: 'chat', text })) input.value = '';
  input.focus();
});
button('latest').onclick = () => {
  openTab('chat');
  el('#chat').scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
};

function renderPeople() {
  const people = el('#people');
  const joined = room && seat !== null && room.names[other(seat)];
  people.hidden = !room;
  button('room-options').hidden = !room || !!joined;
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

const doneKey = 'chess-done';
function doneLessons(): string[] {
  try {
    return JSON.parse(localStorage.getItem(doneKey) ?? '[]');
  } catch {
    return [];
  }
}
function markDone(title: string) {
  const done = doneLessons();
  if (done.includes(title)) return;
  try {
    localStorage.setItem(doneKey, JSON.stringify([...done, title]));
  } catch {
    // Ticks are a nicety. The lesson works without them.
  }
}

function renderExercise(chess: Chess) {
  const item = board.base ? undefined : lessons[board.lesson];
  const box = el('#exercise');
  const success = solved(board, chess);
  if (item && success) markDone(item.title);
  const done = doneLessons();
  document.querySelectorAll<HTMLElement>('[data-preset]').forEach(btn => {
    const index = Number(btn.dataset.preset);
    btn.classList.toggle('done', done.includes(lessons[index].title));
    btn.setAttribute('aria-pressed', String(!!item && index === board.lesson));
  });
  box.hidden = !item;
  if (!item) return;
  box.classList.toggle('solved', success);
  el('#exercise h2').textContent = item.title;
  const left = starsLeft(board).length;
  const total = item.stars?.length ?? 0;
  el('#exercise p').textContent = success ? item.success :
    left && left < total ? `${total - left} of ${total} stars. Keep going.` :
    board.index > 0 && !item.stars ? 'Try again or explore this line together.' : item.goal;
  el('#solution').textContent = item.hint;
  button('clue').hidden = success;
  button('next').hidden = !success || board.lesson === lessons.length - 1;
  if (success) el('#solution').hidden = true;
  button('clue').textContent = el('#solution').hidden ? 'Show hint' : 'Hide hint';
}
button('next').onclick = () => loadPosition(board.lesson + 1, false);
button('clue').onclick = () => {
  el('#solution').hidden = !el('#solution').hidden;
  button('clue').textContent = el('#solution').hidden ? 'Show hint' : 'Hide hint';
};

const offers: Record<Offer, string> = { takeback: 'take back a move', pause: 'pause and talk about the position', draw: 'call it a draw' };

/** The one line under the board that asks for something. */
function renderBanner() {
  const box = el('#banner');
  const { quiz, offer, verdict, paused, mode } = board;
  let tone = '';
  let text = '';
  let buttons: [string, () => void, boolean?][] = [];
  if (offer) {
    const mine = offer.seat === seat;
    text = mine ? `Waiting for ${friend()} to answer.` : `${friend()} wants to ${offers[offer.what]}.`;
    buttons = mine ? [['Cancel', () => act({ type: 'reply', yes: false })]] :
      [['No', () => act({ type: 'reply', yes: false })], ['Yes', () => act({ type: 'reply', yes: true }), true]];
  } else if (quiz) {
    const tries = quiz.tries === 1 ? '1 try so far.' : quiz.tries ? `${quiz.tries} tries so far.` : '';
    const hint: typeof buttons = quiz.hint ? [] : [['Hint', () => act({ type: 'hint' })]];
    if (quiz.seat === seat) {
      text = `${friend()} is looking for your move. ${tries}`;
      buttons = [['Cancel', () => act({ type: 'unask' })], ...hint, ['Show answer', () => act({ type: 'reveal' })]];
    } else {
      const side = colour(load(position(board)).turn());
      text = verdict ? 'Not that one. Try again.' : `Your turn to think: find the best move for ${side}.`;
      buttons = [...hint, ['Show me', () => act({ type: 'reveal' })]];
      tone = verdict ? 'wrong' : 'ask';
    }
  } else if (verdict?.ok) {
    const { san } = board.steps[board.index - 1];
    text = verdict.shown ? `The move was ${san}.` : `Correct! ${san} was the move.`;
    tone = verdict.shown ? 'ask' : 'right';
  } else if (solved(board)) {
    text = lessons[board.lesson].success;
    tone = 'right';
    if (board.lesson < lessons.length - 1) buttons = [['Next lesson', () => loadPosition(board.lesson + 1, false), true]];
  } else if (paused && mode === 'lesson') {
    text = 'The game is paused. Try things out, then go back to it.';
    buttons = [['Back to the game', () => act({ type: 'resume' }), true]];
  }
  box.hidden = !text;
  box.className = tone;
  const message = document.createElement('p');
  message.dir = 'auto';
  message.textContent = text;
  box.replaceChildren(message, ...buttons.map(([label, run, primary]) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.className = primary ? 'primary' : 'outlined';
    btn.onclick = run;
    return btn;
  }));
}

function renderTaken(chess: Chess) {
  const count = (fen: string) => {
    const men: Record<string, number> = {};
    for (const c of fen.split(' ')[0]) men[c] = (men[c] ?? 0) + 1;
    return men;
  };
  const before = count(startOf(board));
  const now = count(chess.fen());
  el('#taken').innerHTML = ['w', 'b'].map(color => {
    const lost = (['q', 'r', 'b', 'n', 'p'] as const).map(type => {
      const key = color === 'w' ? type.toUpperCase() : type;
      return piece(type, color === 'b').repeat(Math.max(0, (before[key] ?? 0) - (now[key] ?? 0)));
    }).join('');
    return lost && `<div>${lost}</div>`;
  }).join('');
}

function render() {
  const game = board.mode === 'game';
  const chess = load(position(board));
  const end = result(board, chess);
  const side = colour(chess.turn());
  const yours = seat !== null && chess.turn() === sideFor(board, seat);
  paint.render(board, seat);
  el('#turn i').classList.toggle('dark-piece', chess.turn() === 'b');
  el('#turn i').hidden = !!end;
  el('#turn span').textContent = end || (chess.isCheck() ? 'Check · ' : '') + (game && yours ? 'Your move · ' + side : side + ' to move');
  button('undo').disabled = board.index === 0 || !!board.quiz;
  button('redo').disabled = board.index === board.steps.length || !!board.quiz;
  el<HTMLButtonElement>('[data-tool=ask]').disabled = !!board.quiz;
  button('side').textContent = 'First move: ' + side;
  for (const id of ['undo', 'redo', 'reset']) button(id).hidden = game;
  button('lesson').setAttribute('aria-pressed', String(!game));
  button('game').setAttribute('aria-pressed', String(game));
  el('#lesson-tools').hidden = game;
  el('#match').hidden = !game;
  el('#playing').hidden = !!end;
  document.querySelectorAll<HTMLButtonElement>('[data-offer]').forEach(btn => {
    const moved = board.steps.length > (seat !== null && sideFor(board, seat) === 'b' ? 1 : 0);
    btn.disabled = !!board.offer || (btn.dataset.offer === 'takeback' && !moved);
  });
  button('again').hidden = !end;
  button('review').hidden = !end;
  el('[data-tab="practice"]').hidden = game;
  renderBanner();
  if (game) {
    renderTaken(chess);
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
    paint.chooseTool('move');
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
  const online = room && seat !== null;
  const chess = load(position(board));
  const touched = board.mode === 'lesson' && position(board) !== startOf(fresh());
  const playable = touched && chess.findPiece({ type: 'k', color: 'w' }).length && chess.findPiece({ type: 'k', color: 'b' }).length && !result(board, chess);
  dialog(rematch ? 'Play again' : 'Start a game', `
    <form id="new-game">
      <fieldset class="stack"><legend>Start from</legend>
        <label><input type="radio" name="from" value="start" checked/><span>Full game<small>All the pieces</small></span></label>
        <label><input type="radio" name="from" value="pawns"/><span>Pawns only<small>A short first game. Race a pawn to the other side</small></span></label>
        ${playable ? '<label><input type="radio" name="from" value="here"/><span>This position<small>Play on from the board as it is</small></span></label>' : ''}
      </fieldset>
      ${online ? `<fieldset><legend>I play</legend>
        <label><input type="radio" name="side" value="w"/>White</label>
        <label><input type="radio" name="side" value="b"/>Black</label>
      </fieldset>` : ''}
      <p class="fine">${online ? 'White moves first. This replaces the board for both of you.' : 'Take turns on this device, or invite a friend to play online.'}</p>
      <div class="actions">${online ? '' : '<button type="button" id="online">Invite a friend</button>'}<button class="primary">Start game</button></div>
    </form>`);
  if (online) {
    const mine = rematch ? sideFor(board, other(seat!)) : 'w';
    el<HTMLInputElement>(`#new-game [value=${mine}]`).checked = true;
  } else button('online').onclick = invite;
  el<HTMLFormElement>('#new-game').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const white = online ? (form.get('side') === 'w' ? seat! : other(seat!)) : 0;
    popup.close();
    act({ type: 'game', white, from: form.get('from') as 'start' | 'pawns' | 'here' });
    openTab(online ? 'chat' : 'moves');
  };
}
button('game').onclick = () => {
  if (board.mode === 'lesson' || result(board, load(position(board)))) gameDialog();
};
button('again').onclick = gameDialog;
button('resign').onclick = () => {
  const player = seat ?? localPlayer();
  confirmAction('Resign this game?', colour(sideFor(board, other(player))) + ' wins. You can still review the moves.', 'Resign', () => act({ type: 'resign' }));
};
button('review').onclick = button('lesson').onclick = () => {
  if (board.mode !== 'game') return openTab('practice');
  if (!result(board, load(position(board)))) return notify('Finish the game or resign to review it.');
  act({ type: 'review' });
  openTab('moves');
};

function showLink() {
  if (!connection) return;
  dialog('Invite your friend', `
    <p>Send this link to your friend. They are the <b>${roleNames[other(seat!)].toLowerCase()}</b>. It works on a phone or a computer, and it stays the same for next time.</p>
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
  const host = seat === room.host;
  dialog('Room settings', `
    <p>The room keeps the board and the last 60 messages. It is deleted after 30 days without use.</p>
    ${host ? `<button class="wide" id="friend-link">${icon('link')}Copy your friend’s link</button>` : ''}
    <button class="wide" id="own-link">${icon('copy')}Copy your link for another device</button>
    <p class="fine">Your own link opens your seat. Keep it to yourself.</p>
    <div class="actions"><button id="leave">Leave for now</button><button class="outlined" id="end">Delete room</button></div>`);
  const copy = (id: string, link: () => string) => {
    const btn = document.getElementById(id);
    if (btn) btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link());
        btn.textContent = 'Link copied';
      } catch {
        btn.textContent = link();
      }
    };
  };
  copy('friend-link', () => connection!.link);
  copy('own-link', () => connection!.own);
  button('leave').onclick = () => location.assign(location.pathname + '?leave');
  button('end').hidden = !host;
  button('end').onclick = () => confirmAction('Delete this room?', 'This deletes the chat and the board for both of you. The link stops working.', 'Delete room', () => connection?.send({ type: 'end' }));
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
    el('#pointer span').textContent = state.names[partner];
    el('#pointer').className = partner ? 'teacher' : 'learner';
    if (!first && previous && previous.board.revision !== board.revision) react(previous.board);
    if (first || previous?.board.revision !== board.revision) {
      if (!first && previous?.board.mode !== board.mode) popup.close();
      if (previous?.board.lesson !== board.lesson) {
        el('#solution').hidden = true;
        if (board.lesson >= 0) openTab('practice');
      }
      render();
    } else {
      renderPeople();
    }
    if (!state.online[partner]) {
      paint.watch(null);
      paint.follow(null);
    }
    if (first || newMessage) renderChat();
    if (joined) {
      if (popup.open && document.getElementById('link')) popup.close();
      if (!first) notify(state.names[partner] + ' joined the room.');
      if (board.lesson < 0 && board.mode === 'lesson') openTab('chat');
    }
    if (first && entering) guide(who ? 'You are the teacher' : 'You are the learner', who ? teacherGuide : learnerGuide);
    if (first && state.host === who && !state.names[partner]) showLink();
    if (!first && newMessage && last.seat !== seat) {
      play('message');
      if (tab !== 'chat') {
        el('#unread').hidden = false;
        el('#unread').textContent = String(++unread);
      }
      if (window.innerWidth >= 900 && (tab !== 'chat' || el('#messages').getBoundingClientRect().bottom > window.innerHeight))
        notify(state.names[partner] + ' · ' + last.text.slice(0, 70));
    }
  }, event => {
    if (event.type === 'point') return paint.follow(event.at);
    const selection = event;
    if (selection.revision === board.revision && board.mode === 'lesson') paint.watch(selection.square);
  }, status, notify, message => {
    const shared = !!room;
    paint.follow(null);
    el('#rejoin').hidden = true;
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
    document.querySelectorAll<HTMLInputElement>('.send input').forEach(input => input.value = '');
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
      board = { ...board, mode: 'lesson', resigned: undefined, drawn: undefined, revision: board.revision + 1 };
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
      <p class="fine">Only you two can open the room. It is deleted after 30 days without use.</p>
      <button class="primary">${icon('link')}Create invite link</button>
    </form>`);
  el<HTMLFormElement>('#create').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    startRoom({ host: Number(form.get('role')) as Seat, name: String(form.get('name')),
      start: { lesson: board.lesson, base: board.base, moves: board.steps.slice(0, board.index).map(m => m.san), marks: board.marks } });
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
if (entry?.returning) startRoom(entry);
else if (entry && !entry.key) {
  dialog('Open the full link', '<p>This link is missing its last part. Ask your friend to send the invitation again.</p><button class="primary" id="return">Use the board alone</button>');
  button('return').onclick = () => popup.close();
} else if (entry) {
  dialog('Join the chess room', `
    <p>You share one board. You can both move pieces, draw on it and chat.</p>
    <form id="join">
      <label>Your name <small>(optional)</small><input type="text" name="name" maxlength="24" autocomplete="given-name" placeholder="Use my role"/></label>
      <button class="primary">Join room</button>
    </form>`);
  el<HTMLFormElement>('#join').onsubmit = event => {
    event.preventDefault();
    entering = true;
    startRoom({ ...entry, name: String(new FormData(event.currentTarget as HTMLFormElement).get('name')) });
  };
}
else {
  const last = lastRoom();
  if (last) {
    const box = el('#rejoin');
    const btn = document.createElement('button');
    btn.className = 'outlined';
    btn.textContent = 'Open your room' + (last.friend ? ' with ' + last.friend : '');
    btn.onclick = () => location.assign('#' + last.id);
    box.append(btn);
    box.hidden = false;
  }
}

function renderSound() {
  button('sound').innerHTML = icon(soundOn() ? 'sound' : 'mute') + `<span>Sound ${soundOn() ? 'on' : 'off'}</span>`;
}
button('sound').onclick = () => {
  toggleSound();
  renderSound();
  play('move');
};
renderSound();
