import { SQUARES, type Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { colour, load, position, result, sideFor, starsLeft, type Action, type Board, type Mark, type Seat } from '../../lib/chess';

const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const tips = {
  p: 'Pawns move forward one square, or two on their first move. They capture diagonally.',
  n: 'Knights jump two squares in one direction and one to the side. They can jump over pieces.',
  b: 'Bishops move diagonally. They stay on the same square colour.',
  r: 'Rooks move in straight lines along rows and columns.',
  q: 'Queens move any distance in a straight line or diagonally.',
  k: 'Kings move one square in any direction. They cannot move into check.',
};
const hints = {
  move: 'Select a piece to see its legal moves. In a lesson, either of you can move both colours.',
  arrow: 'Tap the start and end squares, or drag between them. Repeat an arrow to remove it.',
  circle: 'Tap a square to circle it. Tap the same square again to remove the circle.',
  ask: 'Play the move you want your friend to find. They only see the question.',
  setup: 'Choose a piece, then tap squares to place it. Drag pieces to move them.',
};
export type Tool = keyof typeof hints;
type Man = { type: PieceSymbol; color: Color };

export function piece(type: PieceSymbol, black: boolean) {
  return `<svg class="man${black ? ' black' : ''}" viewBox="0 0 64 64" aria-hidden="true"><use href="#piece-${type}"/></svg>`;
}

export function createBoard(
  act: (action: Action) => void,
  promote: (choose: (type: PieceSymbol) => void) => void,
  notify: (message: string) => void,
  share: (square: Square | null) => void,
  pointAt: (at: [number, number] | null) => void,
  changed: (tool: Tool) => void,
) {
  const grid = document.querySelector<HTMLElement>('#squares')!;
  const overlay = document.querySelector<SVGSVGElement>('#marks')!;
  const hint = document.querySelector<HTMLElement>('#hint')!;
  const cursor = document.querySelector<HTMLElement>('#pointer')!;
  const star = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6Z"/></svg>';
  let board: Board;
  let chess: Chess;
  let seat: Seat | null;
  let flipped = false;
  let selected: Square | undefined;
  let remote: Square | undefined;
  let brush: Man | null = { type: 'q', color: 'w' };
  let pointed = 0;
  let flashed = 0;
  let tool: Tool = 'move';
  let order = [...SQUARES];
  let drag: { id: number; from: Square; x: number; y: number; moved: boolean; quick: boolean } | undefined;

  const cells = SQUARES.map((_, i) => {
    const cell = document.createElement('button');
    cell.tabIndex = i === 52 ? 0 : -1;
    cell.className = 'cell' + ((i + Math.floor(i / 8)) % 2 ? ' blue' : '');
    cell.addEventListener('click', event => {
      if (!event.detail) tap(order[i]);
    });
    grid.append(cell);
    return cell;
  });

  function focusCell(index: number) {
    cells.forEach((cell, i) => cell.tabIndex = i === index ? 0 : -1);
    cells[index].focus({ preventScroll: true });
  }

  grid.addEventListener('keydown', event => {
    if (event.key === 'Escape') return chooseTool('move');
    const i = cells.indexOf(event.target as HTMLButtonElement);
    if (i < 0) return;
    const index: Record<string, number> = {
      ArrowLeft: i % 8 ? i - 1 : i, ArrowRight: i % 8 < 7 ? i + 1 : i,
      ArrowUp: i >= 8 ? i - 8 : i, ArrowDown: i < 56 ? i + 8 : i,
    };
    if (index[event.key] !== undefined) {
      event.preventDefault();
      focusCell(index[event.key]);
    }
  });

  function point(s: Square) {
    const index = order.indexOf(s);
    return [index % 8 * 100 + 50, Math.floor(index / 8) * 100 + 50];
  }

  function draw({ from, to, seat }: Mark, dashed = false) {
    const [x, y] = point(from);
    const [u, v] = point(to);
    const color = seat ? '#eb3600' : '#0051d9';
    if (from === to) return `<circle cx="${x}" cy="${y}" r="43" fill="none" stroke="${color}" stroke-width="9"${dashed ? ' stroke-dasharray="20 14"' : ''}/>`;
    const length = Math.hypot(u - x, v - y);
    const angle = Math.atan2(v - y, u - x) * 180 / Math.PI;
    return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${color}" opacity=".87">
      ${dashed ? `<path d="M0 0 H${length - 40}" stroke="${color}" stroke-width="14" stroke-dasharray="20 14"/><path d="M${length - 40} -24` : `<path d="M0 -8 H${length - 40} V-24`} L${length - 4} 0 ${length - 40} 24 ${dashed ? '' : 'V8 H0 '}Z"/><circle r="8"/>
    </g>`;
  }

  function drawing(extra = '') {
    const answer = board.quiz?.answer;
    overlay.innerHTML = board.marks.map(mark => draw(mark)).join('') +
      (answer ? draw({ from: answer.from, to: answer.to, seat: board.quiz!.seat }, true) : '') + extra;
  }

  function paint() {
    order = flipped ? [...SQUARES].reverse() : SQUARES;
    const focus = tool === 'ask' ? selected : selected ?? remote;
    const moving = tool === 'move' || tool === 'ask';
    const targets = focus && moving ? chess.moves({ square: focus, verbose: true }).map(m => m.to) : [];
    const last = board.steps[board.index - 1];
    const check = chess.isCheck();
    const stars = board.mode === 'lesson' ? starsLeft(board) : [];
    const { verdict, quiz } = board;
    let message: string = hints[tool];
    const current = focus && chess.get(focus);
    if (moving && current) {
      const intro = !selected ? 'Your friend selected ' + focus + '. ' : '';
      message = intro + tips[current.type] + (targets.length ? '' : current.color === chess.turn() ? ' This piece has no legal move.' : '');
    }
    if (tool === 'arrow' && selected) message = 'Now tap the square where the arrow should end.';
    hint.textContent = message;
    cells.forEach((cell, i) => {
      const s = order[i];
      const man = chess.get(s);
      const target = targets.includes(s);
      cell.dataset.square = s;
      cell.classList.toggle('selected', selected === s);
      cell.classList.toggle('watching', !selected && remote === s);
      cell.classList.toggle('last', s === last?.from || s === last?.to);
      cell.classList.toggle('wrong', verdict?.ok === false && (s === verdict.from || s === verdict.to));
      cell.classList.toggle('right', !!verdict?.ok && (s === verdict.from || s === verdict.to));
      cell.classList.toggle('hinted', quiz?.hint === s);
      const attacked = !!man && !!board.attacks && board.mode === 'lesson' && chess.attackers(s, man.color === 'w' ? 'b' : 'w').length > 0;
      cell.classList.toggle('attacked', attacked);
      cell.classList.toggle('target', target);
      cell.classList.toggle('occupied', !!man);
      cell.classList.toggle('check', check && man?.type === 'k' && man.color === chess.turn());
      cell.setAttribute('aria-label', [s, man ? colour(man.color) + ' ' + names[man.type] : 'empty', target ? 'legal move' : '', stars.includes(s) ? 'star' : '', attacked ? 'under attack' : ''].filter(Boolean).join(', '));
      cell.setAttribute('aria-pressed', String(selected === s));
      cell.innerHTML = (man ? piece(man.type, man.color === 'b') : '') + (stars.includes(s) ? star : '') +
        (i % 8 === 0 ? '<span class="rank">' + s[1] + '</span>' : '') +
        (i >= 56 ? '<span class="file">' + s[0] + '</span>' : '');
    });
    drawing();
    document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(btn => {
      if (btn.dataset.tool === 'clear') btn.disabled = !board.marks.length;
      else if (btn.dataset.tool === 'attacks') btn.setAttribute('aria-pressed', String(!!board.attacks));
      else btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool));
    });
    grid.dataset.tool = tool;
  }

  function chooseTool(next: Tool) {
    if (selected && tool === 'move') share(null);
    selected = undefined;
    tool = next;
    paint();
    changed(tool);
  }
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(btn => btn.onclick = () => {
    if (btn.dataset.tool === 'clear') {
      selected = undefined;
      act({ type: 'clear' });
    } else if (btn.dataset.tool === 'attacks') act({ type: 'attacks' });
    else {
      const next = btn.dataset.tool as Tool;
      chooseTool(next === tool ? 'move' : next);
    }
  });
  document.querySelector<HTMLButtonElement>('#flip')!.onclick = () => {
    flipped = !flipped;
    cursor.hidden = true;
    paint();
  };

  function move(from: Square, to: Square) {
    const legal = chess.moves({ square: from, verbose: true }).find(m => m.to === to);
    if (!legal) {
      paint();
      return notify('Choose one of the marked squares.');
    }
    selected = undefined;
    share(null);
    paint();
    const type = tool === 'ask' ? 'ask' : 'move';
    if (type === 'ask') chooseTool('move');
    if (legal.promotion) {
      const revision = board.revision;
      promote(promotion => {
        if (board.revision === revision) act({ type, from, to, promotion });
        else notify('The position changed. Choose the move again.');
      });
    } else act({ type, from, to });
  }

  /** Rewrites the position from the editor. */
  function arrange(edit: (men: Map<Square, Man>) => boolean | void, turn: Color = chess.turn()) {
    const men = new Map<Square, Man>();
    for (const s of SQUARES) {
      const man = chess.get(s);
      if (man) men.set(s, man);
    }
    if (edit(men) === false) return;
    const rows = Array.from({ length: 8 }, (_, y) => SQUARES.slice(y * 8, y * 8 + 8).map(s => {
      const man = men.get(s);
      return !man ? '1' : man.color === 'w' ? man.type.toUpperCase() : man.type;
    }).join('').replace(/1+/g, run => String(run.length)));
    act({ type: 'setup', placement: rows.join('/'), turn });
  }
  function place(men: Map<Square, Man>, s: Square, man: Man) {
    if (man.type === 'p' && /[18]/.test(s)) {
      notify('A pawn cannot stand on the first or last row.');
      return false;
    }
    // There is one king a side, so placing another moves it.
    if (man.type === 'k') for (const [t, other] of men) if (other.type === 'k' && other.color === man.color) men.delete(t);
    men.set(s, man);
    return true;
  }

  function tap(s: Square) {
    if (tool === 'setup') return arrange(men => {
      const old = men.get(s);
      if (!brush || (old?.type === brush.type && old.color === brush.color)) men.delete(s);
      else return place(men, s, brush);
    });
    if (tool === 'circle') return act({ type: 'mark', from: s, to: s });
    if (tool === 'arrow') {
      const from = selected;
      selected = from ? undefined : s;
      paint();
      if (from && from !== s) act({ type: 'mark', from, to: s });
      return;
    }
    const man = chess.get(s);
    if (selected === s) selected = undefined;
    else if (selected && man?.color !== chess.turn()) return move(selected, s);
    else if (remote && tool === 'move' && chess.moves({ square: remote, verbose: true }).some(m => m.to === s)) return move(remote, s);
    else if (man) {
      const over = result(board, chess);
      if (over) return notify(over);
      if (board.mode === 'game' && seat !== null && chess.turn() !== sideFor(board, seat))
        return notify('It is your friend’s turn.');
      if (man.color !== chess.turn()) return notify(colour(chess.turn()) + ' moves next.');
      selected = s;
    } else selected = undefined;
    if (tool === 'move') share(selected ?? null);
    paint();
  }

  function hit(e: PointerEvent) {
    return document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-square]')?.dataset.square as Square | undefined;
  }

  grid.oncontextmenu = e => e.preventDefault();
  grid.onpointerdown = e => {
    const from = hit(e);
    if (!from || !e.isPrimary || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    focusCell(order.indexOf(from));
    grid.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from, moved: false, quick: e.button === 2 && board.mode === 'lesson' };
  };
  grid.onpointerleave = () => {
    if (pointed) pointAt(null);
    pointed = 0;
  };
  grid.onpointermove = e => {
    if (e.pointerType === 'mouse' && tool !== 'ask' && board.mode === 'lesson' && Date.now() - pointed > 120) {
      pointed = Date.now();
      const box = grid.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
      pointAt(flipped ? [1 - x, 1 - y] : [x, y]);
    }
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    const to = hit(e);
    const from = drag.from;
    if (!drag.moved && !drag.quick && tool === 'setup' && chess.get(from)) {
      selected = from;
      paint();
      cells[order.indexOf(from)].classList.add('dragging');
    }
    if (!drag.moved && !drag.quick && (tool === 'move' || tool === 'ask') && chess.get(from)?.color === chess.turn() && !result(board, chess) &&
        (board.mode === 'lesson' || seat === null || sideFor(board, seat) === chess.turn())) {
      selected = from;
      if (tool === 'move') share(selected);
      paint();
      cells[order.indexOf(from)].classList.add('dragging');
    }
    drag.moved = true;
    if (drag.quick || tool === 'arrow') {
      drawing(to ? draw({ from, to, seat: seat ?? 0 }) : '');
    } else {
      const cell = cells[order.indexOf(from)];
      const rect = cell.getBoundingClientRect();
      cell.style.setProperty('--dx', (e.clientX - rect.left - rect.width / 2) + 'px');
      cell.style.setProperty('--dy', (e.clientY - rect.top - rect.height / 2) + 'px');
    }
  };

  function cancelDrag() {
    if (!drag) return;
    cells[order.indexOf(drag.from)].classList.remove('dragging');
    drag = undefined;
  }
  grid.onpointercancel = () => { cancelDrag(); paint(); };
  grid.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const { from, moved, quick } = drag;
    const to = hit(e);
    cancelDrag();
    if (tool === 'setup' && moved && !quick) {
      const held = selected === from;
      selected = undefined;
      paint();
      if (!held || to === from) return;
      return arrange(men => {
        const man = men.get(from)!;
        men.delete(from);
        if (to) return place(men, to, man);
      });
    }
    if (!to) return paint();
    if (quick || (tool === 'arrow' && moved && to !== from)) {
      selected = undefined;
      paint();
      return act({ type: 'mark', from, to });
    }
    if (moved && (tool === 'move' || tool === 'ask') && from !== to && selected === from) return move(from, to);
    if (!moved || to === from) tap(from);
    else paint();
  };

  function render(next: Board, who: Seat | null) {
    const moved = board && next.index === board.index + 1 && next.mode === board.mode && next.lesson === board.lesson && next.base === board.base;
    if (next.mode !== board?.mode || next.white !== board?.white) {
      flipped = next.mode === 'game' && who !== null && sideFor(next, who) === 'b';
      if (tool !== 'move') {
        tool = 'move';
        changed(tool);
      }
    }
    if (!board || next.revision !== board.revision || who !== seat) {
      cancelDrag();
      selected = undefined;
      remote = undefined;
    }
    board = next;
    seat = who;
    chess = load(position(board));
    if (board.mode === 'game') cursor.hidden = true;
    paint();
    if (moved && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const { from, to } = board.steps[board.index - 1];
      const start = cells[order.indexOf(from)].getBoundingClientRect();
      const cell = cells[order.indexOf(to)];
      const end = cell.getBoundingClientRect();
      cell.querySelector('.man')?.animate([
        { transform: `translate(${start.x - end.x}px, ${start.y - end.y}px)`, zIndex: 1 },
        { transform: 'translate(0, 0)', zIndex: 1 },
      ], { duration: 185, easing: 'ease-out' });
    }
  }
  function watch(s: Square | null) {
    remote = s ?? undefined;
    if (!drag) paint();
  }
  /** Where the friend's mouse is. */
  function follow(at: [number, number] | null) {
    cursor.hidden = !at || board.mode === 'game';
    if (!at) return;
    const [x, y] = flipped ? [1 - at[0], 1 - at[1]] : at;
    cursor.style.left = x * 100 + '%';
    cursor.style.top = y * 100 + '%';
  }
  /** Points out one square on this screen only. */
  function flash(s: Square) {
    const cell = cells[order.indexOf(s)];
    clearTimeout(flashed);
    cells.forEach(c => c.classList.remove('flash'));
    void cell.offsetWidth;
    cell.classList.add('flash');
    flashed = window.setTimeout(() => cell.classList.remove('flash'), 1800);
  }
  return {
    render, watch, follow, flash, chooseTool,
    setBrush(next: Man | null) { brush = next; },
    empty: () => arrange(men => men.clear()),
    turn: (color: Color) => arrange(() => {}, color),
  };
}
