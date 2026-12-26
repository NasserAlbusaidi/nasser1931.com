import { Chess, SQUARES, type PieceSymbol, type Square } from 'chess.js';
import { colour, position, result, sideFor, type Action, type Board, type Mark, type Seat } from '../../lib/chess';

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
};
type Tool = keyof typeof hints;

export function piece(type: PieceSymbol, black: boolean) {
  return `<svg class="man${black ? ' black' : ''}" viewBox="0 0 64 64" aria-hidden="true"><use href="#piece-${type}"/></svg>`;
}

export function createBoard(
  act: (action: Action) => void,
  promote: (choose: (type: PieceSymbol) => void) => void,
  notify: (message: string) => void,
  share: (square: Square | null) => void,
) {
  const grid = document.querySelector<HTMLElement>('#squares')!;
  const overlay = document.querySelector<SVGSVGElement>('#marks')!;
  const hint = document.querySelector<HTMLElement>('#hint')!;
  let board: Board;
  let chess: Chess;
  let seat: Seat | null;
  let flipped = false;
  let selected: Square | undefined;
  let remote: Square | undefined;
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

  function draw({ from, to, seat }: Mark) {
    const [x, y] = point(from);
    const [u, v] = point(to);
    const color = seat ? '#eb3600' : '#0051d9';
    if (from === to) return `<circle cx="${x}" cy="${y}" r="43" fill="none" stroke="${color}" stroke-width="9"/>`;
    const length = Math.hypot(u - x, v - y);
    const angle = Math.atan2(v - y, u - x) * 180 / Math.PI;
    return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${color}" opacity=".87">
      <path d="M0 -8 H${length - 40} V-24 L${length - 4} 0 ${length - 40} 24 V8 H0 Z"/><circle r="8"/>
    </g>`;
  }

  function paint() {
    order = flipped ? [...SQUARES].reverse() : SQUARES;
    const focus = selected ?? remote;
    const targets = focus && tool === 'move' ? chess.moves({ square: focus, verbose: true }).map(m => m.to) : [];
    const last = board.steps[board.index - 1];
    const check = chess.isCheck();
    let message = hints[tool];
    const current = focus && chess.get(focus);
    if (tool === 'move' && current) {
      const intro = !selected ? 'Your friend selected ' + focus + '. ' : '';
      message = intro + tips[current.type] + (targets.length ? '' : ' This piece has no legal move.');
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
      cell.classList.toggle('target', target);
      cell.classList.toggle('occupied', !!man);
      cell.classList.toggle('check', check && man?.type === 'k' && man.color === chess.turn());
      cell.setAttribute('aria-label', [s, man ? colour(man.color) + ' ' + names[man.type] : 'empty', target ? 'legal move' : ''].filter(Boolean).join(', '));
      cell.setAttribute('aria-pressed', String(selected === s));
      cell.innerHTML = (man ? piece(man.type, man.color === 'b') : '') +
        (i % 8 === 0 ? '<span class="rank">' + s[1] + '</span>' : '') +
        (i >= 56 ? '<span class="file">' + s[0] + '</span>' : '');
    });
    overlay.innerHTML = board.marks.map(draw).join('');
    document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(btn => {
      if (btn.dataset.tool === 'clear') btn.disabled = !board.marks.length;
      else btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool));
    });
    grid.dataset.tool = tool;
  }

  function chooseTool(next: Tool) {
    if (selected && tool === 'move') share(null);
    selected = undefined;
    tool = next;
    paint();
  }
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(btn => btn.onclick = () => {
    if (btn.dataset.tool === 'clear') {
      selected = undefined;
      act({ type: 'clear' });
    } else chooseTool(btn.dataset.tool as Tool);
  });
  document.querySelector<HTMLButtonElement>('#flip')!.onclick = () => {
    flipped = !flipped;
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
    if (legal.promotion) {
      const revision = board.revision;
      promote(promotion => {
        if (board.revision === revision) act({ type: 'move', from, to, promotion });
        else notify('The position changed. Choose the move again.');
      });
    } else act({ type: 'move', from, to });
  }

  function tap(s: Square) {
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
    else if (remote && chess.moves({ square: remote, verbose: true }).some(m => m.to === s)) return move(remote, s);
    else if (man) {
      const over = result(board, chess);
      if (over) return notify(over);
      if (board.mode === 'game' && seat !== null && chess.turn() !== sideFor(board, seat))
        return notify('It is your friend’s turn.');
      if (man.color !== chess.turn()) return notify(colour(chess.turn()) + ' moves next.');
      selected = s;
    } else selected = undefined;
    share(selected ?? null);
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
  grid.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    const to = hit(e);
    const from = drag.from;
    if (!drag.moved && !drag.quick && tool === 'move' && chess.get(from)?.color === chess.turn() && !result(board, chess) &&
        (board.mode === 'lesson' || seat === null || sideFor(board, seat) === chess.turn())) {
      selected = from;
      share(selected);
      paint();
      cells[order.indexOf(from)].classList.add('dragging');
    }
    drag.moved = true;
    if (drag.quick || tool === 'arrow') {
      overlay.innerHTML = board.marks.map(draw).join('') + (to ? draw({ from, to, seat: seat ?? 0 }) : '');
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
    if (!to) return paint();
    if (quick || (tool === 'arrow' && moved && to !== from)) {
      selected = undefined;
      paint();
      return act({ type: 'mark', from, to });
    }
    if (moved && tool === 'move' && from !== to && selected === from) return move(from, to);
    if (!moved || to === from) tap(from);
    else paint();
  };

  function render(next: Board, who: Seat | null) {
    const moved = board && next.index === board.index + 1 && next.mode === board.mode && next.lesson === board.lesson;
    if (next.mode !== board?.mode || next.white !== board?.white) {
      flipped = next.mode === 'game' && who !== null && sideFor(next, who) === 'b';
      tool = 'move';
    }
    if (!board || next.revision !== board.revision || who !== seat) {
      cancelDrag();
      selected = undefined;
      remote = undefined;
    }
    board = next;
    seat = who;
    chess = new Chess(position(board));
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
  return { render, watch };
}
