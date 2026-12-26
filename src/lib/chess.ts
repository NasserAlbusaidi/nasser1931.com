import { Chess, DEFAULT_POSITION, validateFen, type Color, type Square } from 'chess.js';

export const load = (fen: string) => new Chess(fen, { skipValidation: true });

type Lesson = {
  title: string; piece: string; fen: string; goal: string; hint: string; success: string;
  group: 'pieces' | 'ideas';
  /** Squares to visit. Black never replies in these lessons. */
  stars?: Square[];
  solved?: (chess: Chess) => boolean;
};
const at = (chess: Chess, s: Square, type: string) => chess.get(s)?.type === type && chess.get(s)?.color === 'w';

export const lessons: Lesson[] = [
  {
    title: 'The rook', piece: 'r', group: 'pieces', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', stars: ['a5', 'e5', 'e2'],
    goal: 'Collect the stars. A rook moves in straight lines, as far as it likes.',
    hint: 'Go up to a5, across to e5, then down to e2.',
    success: 'The rook owns its row and its column. Keep it on open lines.',
  },
  {
    title: 'The bishop', piece: 'b', group: 'pieces', fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', stars: ['g5', 'e7', 'b4'],
    goal: 'Collect the stars. A bishop moves diagonally, as far as it likes.',
    hint: 'Start with g5. Every star is on a dark square, like the bishop.',
    success: 'A bishop never leaves the square colour it starts on.',
  },
  {
    title: 'The queen', piece: 'q', group: 'pieces', fen: '8/8/8/8/8/8/8/3Q4 w - - 0 1', stars: ['h5', 'c5', 'c8'],
    goal: 'Collect the stars. A queen moves like a rook and a bishop together.',
    hint: 'Slide diagonally to h5, across to c5, then up to c8.',
    success: 'The queen is the strongest piece, so look after her.',
  },
  {
    title: 'The king', piece: 'k', group: 'pieces', fen: '3r4/8/8/8/8/8/8/4K3 w - - 0 1', stars: ['f2', 'f3', 'e4'],
    goal: 'Collect the stars. A king moves one square in any direction.',
    hint: 'The black rook guards the whole d column, so your king cannot step there. Go by f2.',
    success: 'The king can never step onto a square that is under attack.',
  },
  {
    title: 'The knight', piece: 'n', group: 'pieces', fen: '8/8/8/8/8/8/ppp5/1N6 w - - 0 1', stars: ['c3', 'd5', 'f6'],
    goal: 'Collect the stars. A knight moves two squares one way and one to the side.',
    hint: 'Jump over the pawns to c3, then d5, then f6.',
    success: 'The knight is the only piece that can jump over others.',
  },
  {
    title: 'The pawn', piece: 'p', group: 'pieces', fen: '8/8/8/3p4/8/8/4P3/8 w - - 0 1', stars: ['e4', 'd5', 'd8'],
    goal: 'Collect the stars. A pawn moves forward but captures diagonally.',
    hint: 'Move two squares to e4, capture on d5, then keep going to the last row.',
    success: 'A pawn that reaches the last row becomes a new piece, usually a queen.',
  },
  {
    title: 'Opening move', piece: 'p', group: 'ideas', fen: DEFAULT_POSITION,
    goal: 'Can you put a pawn in the centre?',
    hint: 'Move the pawn in front of your king from e2 to e4. It can move two squares on its first turn.',
    solved: chess => at(chess, 'e4', 'p') || at(chess, 'd4', 'p'),
    success: 'That pawn controls two squares diagonally. Try a reply for Black.',
  },
  {
    title: 'Free piece', piece: 'n', group: 'ideas', fen: '6k1/p4ppp/1b6/3n4/8/2N5/5PPP/1R4K1 w - - 0 1',
    goal: 'You can take two pieces. Only one of them is free.',
    hint: 'If your rook takes the bishop, a pawn takes your rook. Nothing protects the knight.',
    solved: chess => at(chess, 'd5', 'n'),
    success: 'Before you take, check what can take back.',
  },
  {
    title: 'Out of check', piece: 'k', group: 'ideas', fen: '4r1k1/5ppp/8/8/B7/8/3P1PPP/R2QK3 w - - 0 1',
    goal: 'The rook attacks your king. Find a way out.',
    hint: 'Move the king, put a piece in between, or take the rook.',
    solved: () => true,
    success: 'There are three ways out: move, block or capture. Try the other two.',
  },
  {
    title: 'Castling', piece: 'k', group: 'ideas', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    goal: 'Move the king and rook in one turn.',
    hint: 'Move the king two squares towards the rook on h1. The rook will jump over the king.',
    solved: chess => at(chess, 'g1', 'k') && at(chess, 'f1', 'r'),
    success: 'You castled. The king and rook moved in the same turn.',
  },
  {
    title: 'Knight fork', piece: 'n', group: 'ideas', fen: '3q3k/8/8/4N3/8/8/8/6K1 w - - 0 1',
    goal: 'Attack the king and queen with one move.',
    hint: 'Look for a square the knight can reach that also attacks h8 and d8.',
    solved: chess => at(chess, 'f7', 'n'),
    success: 'The king must escape check. Then the knight can take the queen.',
  },
  {
    title: 'Mate in one', piece: 'r', group: 'ideas', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    goal: 'Can you end the game in one move?',
    hint: 'The black pawns block their own king. Send the white rook to the back row.',
    solved: chess => chess.isCheckmate(),
    success: 'Checkmate. The king cannot escape the rook on the back row.',
  },
];
const pawnsOnly = '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1';

export const roleNames = ['Learner', 'Teacher'] as const;
export type Seat = 0 | 1;
export type Mark = { from: Square; to: Square; seat: Seat };
export type Step = { from: Square; to: Square; san: string; fen: string };
type Turn = { from: Square; to: Square; promotion?: string };
export type Offer = 'takeback' | 'pause' | 'draw';
/** `seat` asks. The room hides the answer from the other seat. */
export type Quiz = { seat: Seat; answer?: Turn; tries: number; hint?: Square };
export type Board = {
  mode: 'lesson' | 'game';
  lesson: number;
  /** A position set up by hand. It takes priority over the lesson. */
  base?: string;
  steps: Step[];
  index: number;
  marks: Mark[];
  white: Seat;
  resigned?: Seat;
  drawn?: boolean;
  offer?: { what: Offer; seat: Seat };
  /** The game to go back to after a pause. */
  paused?: { base?: string; steps: Step[]; white: Seat };
  quiz?: Quiz;
  /** The last quiz answer, until the next action. */
  verdict?: { ok: boolean; shown?: boolean; from: Square; to: Square };
  attacks?: boolean;
  revision: number;
};
export type Action =
  | ({ type: 'move' | 'ask' } & Turn)
  | { type: 'mark'; from: Square; to: Square }
  | { type: 'clear' | 'review' | 'resign' | 'attacks' | 'hint' | 'reveal' | 'unask' | 'resume' }
  | { type: 'jump'; index: number }
  | { type: 'lesson'; lesson: number }
  | { type: 'setup'; placement: string; turn: Color }
  | { type: 'offer'; what: Offer }
  | { type: 'reply'; yes: boolean }
  | { type: 'game'; white: Seat; from?: 'start' | 'pawns' | 'here' };
export type Message = { seat: Seat; text: string; time: number };
export type Snapshot = {
  board: Board;
  names: [string, string];
  online: [boolean, boolean];
  messages: Message[];
  host: Seat;
};
export type Hello = {
  type: 'hello'; key: string; invite?: string; name?: string; host?: Seat;
  start?: { lesson: number; base?: string; moves: string[]; marks: Mark[] };
};
export type Focus = { type: 'focus'; square: Square | null; revision: number };
/** Board coordinates from 0 to 1, with White at the bottom. */
export type Point = { type: 'point'; at: [number, number] | null };
export type Command = Hello | Focus | Point | { type: 'chat'; text: string } | { type: 'act'; action: Action; revision: number } | { type: 'end' };
export type Reply = Focus | Point | { type: 'state'; state: Snapshot; seat: Seat; invite?: string } | { type: 'error' | 'stop'; reason: string };

export function fresh(lesson = -1): Board {
  return { mode: 'lesson', lesson, steps: [], index: 0, marks: [], white: 0, revision: 0 };
}

export const startOf = (b: Board) => b.base ?? lessons[b.lesson]?.fen ?? DEFAULT_POSITION;
export const position = (b: Board) => b.steps[b.index - 1]?.fen ?? startOf(b);

/** Stars left to collect at the shared cursor. */
export function starsLeft(b: Board) {
  const stars = b.base ? [] : lessons[b.lesson]?.stars ?? [];
  const visited = b.steps.slice(0, b.index).map(s => s.to);
  return stars.filter(s => !visited.includes(s));
}
export function solved(b: Board, chess = load(position(b))) {
  const item = lessons[b.lesson];
  if (!item || b.base || b.mode !== 'lesson' || !b.index) return false;
  return item.stars ? !starsLeft(b).length : b.index === 1 && !!item.solved?.(chess);
}

const king = (chess: Chess, color: Color) => chess.findPiece({ type: 'k', color })[0];
const bothKings = (chess: Chess) => !!king(chess, 'w') && !!king(chess, 'b');
export const flip = (fen: string) => {
  const [men, turn, castling, , half, full] = fen.split(' ');
  return [men, turn === 'w' ? 'b' : 'w', castling, '-', half, full].join(' ');
};

/** Hands the turn back when the other side has nothing to play with, so a lone piece can keep moving. */
function settle(b: Board, fen: string) {
  const chess = load(fen);
  const alone = !b.base && b.mode === 'lesson' && !!lessons[b.lesson]?.stars && chess.turn() === 'b';
  return alone || (!king(chess, chess.turn()) && !chess.moves().length) ? flip(fen) : fen;
}

function play(b: Board, turn: Turn | string): Step | null {
  try {
    const { from, to, san, after } = typeof turn === 'string'
      ? load(position(b)).move(turn, { strict: true })
      : load(position(b)).move({ from: turn.from, to: turn.to, promotion: turn.promotion });
    return { from, to, san, fen: settle(b, after) };
  } catch {
    return null;
  }
}

/** Turns a placement from the editor into a playable position, or null if the kings make that impossible. */
export function arrange(placement: unknown, turn: unknown) {
  if (typeof placement !== 'string' || placement.length > 71 || (turn !== 'w' && turn !== 'b')) return null;
  const rows = placement.split('/');
  const full = (row: string) => /^[1-8pnbrqkPNBRQK]+$/.test(row) && [...row].reduce((n, c) => n + (Number(c) || 1), 0) === 8;
  if (rows.length !== 8 || !rows.every(full) || /p/i.test(rows[0] + rows[7])) return null;
  if ((placement.match(/K/g)?.length ?? 0) > 1 || (placement.match(/k/g)?.length ?? 0) > 1) return null;
  const draft = load(`${placement} w - - 0 1`);
  const is = (s: Square, type: string, color: Color) => draft.get(s)?.type === type && draft.get(s)?.color === color;
  const castling = [['K', 'e1', 'h1', 'w'], ['Q', 'e1', 'a1', 'w'], ['k', 'e8', 'h8', 'b'], ['q', 'e8', 'a8', 'b']]
    .filter(([, k, r, c]) => is(k as Square, 'k', c as Color) && is(r as Square, 'r', c as Color)).map(([right]) => right).join('') || '-';
  const inCheck = (color: Color) => {
    const square = king(draft, color);
    return !!square && draft.attackers(square, color === 'w' ? 'b' : 'w').length > 0;
  };
  const white = inCheck('w');
  const black = inCheck('b');
  if (white && black) return null;
  let side = white ? 'w' : black ? 'b' : turn;
  // A side with no pieces cannot take a turn.
  if (!/[PNBRQK]/.test(placement)) side = 'b';
  if (!/[pnbrqk]/.test(placement)) side = 'w';
  return `${placement} ${side} ${castling} - 0 1`;
}
const validBase = (fen: unknown): fen is string => {
  if (typeof fen !== 'string') return false;
  const [placement, turn] = fen.split(' ');
  return arrange(placement, turn) === fen || validateFen(fen).ok;
};

/** The board as one seat may see it. */
export function view(b: Board, seat: Seat): Board {
  if (!b.quiz || b.quiz.seat === seat) return b;
  const { answer, ...quiz } = b.quiz;
  return { ...b, quiz };
}

export const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;
export const colour = (side: Color) => side === 'w' ? 'White' : 'Black';
export const sideFor = (b: Board, seat: Seat): Color => seat === b.white ? 'w' : 'b';

export function result(b: Board, chess: Chess) {
  if (b.resigned !== undefined) return colour(sideFor(b, other(b.resigned))) + ' wins by resignation';
  if (b.drawn) return 'Draw · Agreed';
  // Practice positions can leave out a king.
  if (!bothKings(chess)) return '';
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'Checkmate · Black wins' : 'Checkmate · White wins';
  if (chess.isStalemate()) return 'Draw · Stalemate';
  if (chess.isInsufficientMaterial()) return 'Draw · Insufficient material';
  if (chess.isDrawByFiftyMoves()) return 'Draw · Fifty moves';
  // FEN clocks do not affect repetition. Only count positions up to the shared cursor.
  const key = (fen: string) => fen.split(' ', 4).join(' ');
  const current = key(position(b));
  let count = Number(key(startOf(b)) === current);
  for (let i = 0; i < b.index; i++) {
    if (key(b.steps[i].fen) === current && ++count === 3) return 'Draw · Repetition';
  }
  return '';
}

export const square = (s: unknown) => typeof s === 'string' && /^[a-h][1-8]$/.test(s);
const validLesson = (n: number) => Number.isInteger(n) && n >= -1 && n < lessons.length;

// Both the solo board and the room use the same rules. Only the server commits shared actions.
export function apply(b: Board, a: Action, seat: Seat): Board | null {
  const next: Board = { ...b, revision: b.revision + 1 };
  const game = b.mode === 'game';
  const over = () => !!result(b, load(position(b)));
  const begin = (lesson: number): Board => ({ ...fresh(lesson), revision: next.revision, paused: b.paused, attacks: b.attacks });
  const commit = (step: Step) => {
    next.steps = [...b.steps.slice(0, b.index), step];
    next.index++;
    next.marks = [];
    delete next.offer;
    delete next.quiz;
  };
  delete next.verdict;
  switch (a.type) {
    case 'move':
    case 'ask': {
      if (!square(a.from) || !square(a.to) || b.index >= 512) return null;
      if (a.promotion !== undefined && (typeof a.promotion !== 'string' || !/^[qrbn]$/.test(a.promotion))) return null;
      if (over() || (game && load(position(b)).turn() !== sideFor(b, seat))) return null;
      const step = play(b, a);
      if (!step) return null;
      const { from, to, promotion } = a;
      if (a.type === 'ask') {
        if (game || b.quiz) return null;
        next.quiz = { seat, answer: { from, to, promotion }, tries: 0 };
        next.marks = [];
        break;
      }
      if (b.quiz) {
        if (b.quiz.seat === seat) return null;
        const wanted = b.quiz.answer && play(b, b.quiz.answer);
        // Any checkmate is as good as the one the teacher had in mind.
        const ok = wanted?.san === step.san || !!(wanted?.san.endsWith('#') && step.san.endsWith('#'));
        next.verdict = { ok, from, to };
        if (!ok) {
          next.quiz = { ...b.quiz, tries: b.quiz.tries + 1 };
          break;
        }
      }
      commit(step);
      break;
    }
    case 'hint':
      if (!b.quiz?.answer) return null;
      next.quiz = { ...b.quiz, hint: b.quiz.answer.from };
      break;
    case 'reveal': {
      const answer = b.quiz?.answer;
      const step = answer && play(b, answer);
      if (!step) return null;
      commit(step);
      next.verdict = { ok: true, shown: true, from: step.from, to: step.to };
      break;
    }
    case 'unask':
      if (b.quiz?.seat !== seat) return null;
      delete next.quiz;
      break;
    case 'mark': {
      if (game || !square(a.from) || !square(a.to)) return null;
      const marks = b.marks.filter(m => m.from !== a.from || m.to !== a.to);
      if (marks.length === b.marks.length) marks.push({ from: a.from, to: a.to, seat });
      next.marks = marks.slice(-24);
      break;
    }
    case 'clear':
      if (game) return null;
      next.marks = [];
      break;
    case 'attacks':
      if (game) return null;
      next.attacks = !b.attacks;
      break;
    case 'jump':
      if (game || b.quiz || !Number.isInteger(a.index) || a.index < 0 || a.index > b.steps.length) return null;
      next.index = a.index;
      next.marks = [];
      break;
    case 'lesson':
      if (game || !validLesson(a.lesson)) return null;
      return begin(a.lesson);
    case 'setup': {
      const base = arrange(a.placement, a.turn);
      if (game || !base) return null;
      return { ...begin(-1), base };
    }
    case 'offer': {
      if (!game || over() || !['takeback', 'pause', 'draw'].includes(a.what)) return null;
      // Both players asking for the same thing is an agreement.
      if (b.offer?.what === a.what && b.offer.seat !== seat) return apply(b, { type: 'reply', yes: true }, seat);
      if (b.offer || (a.what === 'takeback' && !b.steps[takebackTo(b, seat)])) return null;
      next.offer = { what: a.what, seat };
      break;
    }
    case 'reply': {
      if (!b.offer || (a.yes && b.offer.seat === seat)) return null;
      delete next.offer;
      if (!a.yes) break;
      if (b.offer.what === 'draw') next.drawn = true;
      if (b.offer.what === 'takeback') {
        next.steps = b.steps.slice(0, takebackTo(b, b.offer.seat));
        next.index = next.steps.length;
      }
      if (b.offer.what === 'pause') {
        next.mode = 'lesson';
        next.paused = { base: b.base, steps: b.steps, white: b.white };
      }
      break;
    }
    case 'resume': {
      if (game || !b.paused) return null;
      const { base, steps, white } = b.paused;
      return { ...fresh(), revision: next.revision, mode: 'game', base, steps, index: steps.length, white };
    }
    case 'game': {
      if ((a.white !== 0 && a.white !== 1) || (game && !over())) return null;
      let base: string | undefined;
      if (a.from === 'pawns') base = pawnsOnly;
      if (a.from === 'here') {
        base = position(b);
        if (!validateFen(base).ok || over()) return null;
      }
      return { ...fresh(), revision: next.revision, mode: 'game', white: a.white, base };
    }
    case 'resign':
      if (!game || over()) return null;
      delete next.offer;
      next.resigned = seat;
      break;
    case 'review':
      if (!game || !over()) return null;
      next.mode = 'lesson';
      delete next.resigned;
      delete next.drawn;
      break;
    default:
      return null;
  }
  return next;
}

/** How many moves stay after `seat` takes back their last one. */
function takebackTo(b: Board, seat: Seat) {
  const theirs = load(position(b)).turn() !== sideFor(b, seat);
  return b.steps.length - (theirs ? 1 : 2);
}

export function restore(start: Hello['start'], seat: Seat) {
  if (!start || !validLesson(start.lesson) || !Array.isArray(start.moves) || start.moves.length > 512 ||
      !Array.isArray(start.marks) || start.marks.length > 24 || (start.base !== undefined && !validBase(start.base))) return null;
  const board = fresh(start.lesson);
  if (start.base) board.base = start.base;
  for (const notation of start.moves) {
    if (typeof notation !== 'string' || notation === '--' || notation.length > 10) return null;
    const step = play(board, notation);
    if (!step) return null;
    board.steps.push(step);
    board.index++;
  }
  for (const mark of start.marks) {
    if (!square(mark?.from) || !square(mark?.to)) return null;
    board.marks.push({ from: mark.from, to: mark.to, seat });
  }
  return board;
}
