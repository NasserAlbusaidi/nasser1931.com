import { Chess, DEFAULT_POSITION, type Color, type Square } from 'chess.js';

export const lessons = [
  {
    title: 'Opening moves', piece: 'p', fen: DEFAULT_POSITION,
    goal: 'Can you put a pawn in the centre?',
    hint: 'Move the pawn in front of your king from e2 to e4. It can move two squares on its first turn.',
    solved: (chess: Chess) => ['e4', 'd4'].some(s => chess.get(s as Square)?.type === 'p'),
    success: 'That pawn controls two squares diagonally. Try a reply for Black.',
  },
  {
    title: 'A knight fork', piece: 'n', fen: '3q3k/8/8/4N3/8/8/8/6K1 w - - 0 1',
    goal: 'Attack the king and queen with one move.',
    hint: 'Look for a square the knight can reach that also attacks h8 and d8.',
    solved: (chess: Chess) => chess.get('f7')?.type === 'n',
    success: 'The king must escape check. Then the knight can take the queen.',
  },
  {
    title: 'Castle the king', piece: 'k', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    goal: 'Move the king and rook in one turn.',
    hint: 'Move the king two squares towards the rook on h1. The rook will jump over the king.',
    solved: (chess: Chess) => chess.get('g1')?.type === 'k' && chess.get('f1')?.type === 'r',
    success: 'You castled. The king and rook moved in the same turn.',
  },
  {
    title: 'Checkmate in one', piece: 'r', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    goal: 'Can you end the game in one move?',
    hint: 'The black pawns block their own king. Send the white rook to the back row.',
    solved: (chess: Chess) => chess.isCheckmate(),
    success: 'Checkmate. The king cannot escape the rook on the back row.',
  },
] as const;

export const roleNames = ['Learner', 'Teacher'] as const;
export type Seat = 0 | 1;
export type Mark = { from: Square; to: Square; seat: Seat };
export type Step = { from: Square; to: Square; san: string; fen: string };
export type Board = {
  mode: 'lesson' | 'game';
  lesson: number;
  steps: Step[];
  index: number;
  marks: Mark[];
  white: Seat;
  resigned?: Seat;
  revision: number;
};
export type Action =
  | { type: 'move'; from: Square; to: Square; promotion?: string }
  | { type: 'mark'; from: Square; to: Square }
  | { type: 'clear' | 'review' | 'resign' }
  | { type: 'jump'; index: number }
  | { type: 'lesson'; lesson: number }
  | { type: 'game'; white: Seat };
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
  start?: { lesson: number; moves: string[]; marks: Mark[] };
};
export type Focus = { type: 'focus'; square: Square | null; revision: number };
export type Command = Hello | Focus | { type: 'chat'; text: string } | { type: 'act'; action: Action; revision: number } | { type: 'end' };
export type Reply = Focus | { type: 'state'; state: Snapshot; seat: Seat } | { type: 'error' | 'stop'; reason: string };

export function fresh(lesson = -1): Board {
  return { mode: 'lesson', lesson, steps: [], index: 0, marks: [], white: 0, revision: 0 };
}

export function position(b: Board) {
  return b.steps[b.index - 1]?.fen ?? lessons[b.lesson]?.fen ?? DEFAULT_POSITION;
}

export const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;
export const colour = (side: Color) => side === 'w' ? 'White' : 'Black';
export const sideFor = (b: Board, seat: Seat): Color => seat === b.white ? 'w' : 'b';

export function result(b: Board, chess: Chess) {
  if (b.resigned !== undefined) return colour(sideFor(b, other(b.resigned))) + ' wins by resignation';
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'Checkmate · Black wins' : 'Checkmate · White wins';
  if (chess.isStalemate()) return 'Draw · Stalemate';
  if (chess.isInsufficientMaterial()) return 'Draw · Insufficient material';
  if (chess.isDrawByFiftyMoves()) return 'Draw · Fifty moves';
  // FEN clocks do not affect repetition. Only count positions up to the shared cursor.
  const key = (fen: string) => fen.split(' ', 4).join(' ');
  const current = key(position(b));
  const initial = lessons[b.lesson]?.fen ?? DEFAULT_POSITION;
  let count = Number(key(initial) === current);
  for (let i = 0; i < b.index; i++) {
    if (key(b.steps[i].fen) === current && ++count === 3) return 'Draw · Repetition';
  }
  return '';
}

export const square = (s: unknown) => typeof s === 'string' && /^[a-h][1-8]$/.test(s);
const validLesson = (n: number) => Number.isInteger(n) && n >= -1 && n < lessons.length;

// Both the solo board and the room use the same rules. Only the server commits shared actions.
export function apply(b: Board, a: Action, seat: Seat): Board | null {
  const next = { ...b, revision: b.revision + 1 };
  const game = b.mode === 'game';
  switch (a.type) {
    case 'move': {
      if (!square(a.from) || !square(a.to) || b.index >= 512) return null;
      if (a.promotion !== undefined && (typeof a.promotion !== 'string' || !/^[qrbn]$/.test(a.promotion))) return null;
      const chess = new Chess(position(b));
      if (result(b, chess) || (game && chess.turn() !== sideFor(b, seat))) return null;
      try {
        const { from, to, san, after } = chess.move({ from: a.from, to: a.to, promotion: a.promotion });
        next.steps = [...b.steps.slice(0, b.index), { from, to, san, fen: after }];
      } catch {
        return null;
      }
      next.index++;
      next.marks = [];
      break;
    }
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
    case 'jump':
      if (game || !Number.isInteger(a.index) || a.index < 0 || a.index > b.steps.length) return null;
      next.index = a.index;
      next.marks = [];
      break;
    case 'lesson':
      if (game || !validLesson(a.lesson)) return null;
      return { ...fresh(a.lesson), revision: next.revision };
    case 'game':
      if ((a.white !== 0 && a.white !== 1) || (game && !result(b, new Chess(position(b))))) return null;
      return { ...fresh(), revision: next.revision, mode: 'game', white: a.white };
    case 'resign':
      if (!game || result(b, new Chess(position(b)))) return null;
      next.resigned = seat;
      break;
    case 'review':
      if (!game || !result(b, new Chess(position(b)))) return null;
      next.mode = 'lesson';
      delete next.resigned;
      break;
    default:
      return null;
  }
  return next;
}

export function restore(start: Hello['start'], seat: Seat) {
  if (!start || !validLesson(start.lesson) || !Array.isArray(start.moves) || start.moves.length > 512 ||
      !Array.isArray(start.marks) || start.marks.length > 24) return null;
  const board = fresh(start.lesson);
  const chess = new Chess(position(board));
  for (const notation of start.moves) {
    if (typeof notation !== 'string' || notation === '--' || notation.length > 10 || chess.isGameOver()) return null;
    try {
      const { from, to, san, after } = chess.move(notation, { strict: true });
      board.steps.push({ from, to, san, fen: after });
      board.index++;
    } catch {
      return null;
    }
  }
  for (const mark of start.marks) {
    if (!square(mark?.from) || !square(mark?.to)) return null;
    board.marks.push({ from: mark.from, to: mark.to, seat });
  }
  return board;
}
