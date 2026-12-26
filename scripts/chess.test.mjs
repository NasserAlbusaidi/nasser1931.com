import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, arrange, fresh, lessons, position, restore, result, solved, starsLeft, view, load } from '../src/lib/chess.ts';

const run = (board, ...actions) => actions.reduce((b, [action, seat = 0]) => {
	const next = apply(b, action, seat);
	assert.ok(next, `refused ${JSON.stringify(action)}`);
	assert.equal(next.revision, b.revision + 1);
	return next;
}, board);
const mv = (from, to, promotion) => ({ type: 'move', from, to, promotion });
const game = (white = 0, from) => run(fresh(), [{ type: 'game', white, from }]);

test('every lesson can be solved the way its hint says', () => {
	const answers = {
		'The rook': ['a1a5', 'a5e5', 'e5e2'], 'The bishop': ['c1g5', 'g5e7', 'e7b4'], 'The queen': ['d1h5', 'h5c5', 'c5c8'],
		'The king': ['e1f2', 'f2f3', 'f3e4'], 'The knight': ['b1c3', 'c3d5', 'd5f6'], 'The pawn': ['e2e4', 'e4d5', 'd5d6', 'd6d7', 'd7d8q'],
		'Opening move': ['e2e4'], 'Free piece': ['c3d5'], 'Out of check': ['a4e8'], Castling: ['e1g1'], 'Knight fork': ['e5f7'], 'Mate in one': ['a1a8'],
	};
	lessons.forEach((item, i) => {
		let board = fresh(i);
		assert.equal(solved(board), false, item.title);
		for (const m of answers[item.title]) {
			assert.equal(solved(board), false, `${item.title} finished early`);
			board = run(board, [mv(m.slice(0, 2), m.slice(2, 4), m[4])]);
		}
		assert.equal(solved(board), true, item.title);
	});
});

test('star lessons never hand the turn to Black, and stepping back returns the star', () => {
	let board = run(fresh(0), [mv('a1', 'a5')]);
	assert.equal(load(position(board)).turn(), 'w');
	assert.deepEqual(starsLeft(board), ['e5', 'e2']);
	board = run(board, [{ type: 'jump', index: 0 }]);
	assert.equal(starsLeft(board).length, 3);
	assert.equal(apply(fresh(3), mv('e1', 'd1'), 0), null, 'the king cannot step onto the guarded column');
});

test('a set-up position is checked, and the side in check moves first', () => {
	assert.equal(arrange('8/8/8/8/8/8/8/8', 'b'), '8/8/8/8/8/8/8/8 w - - 0 1');
	assert.equal(arrange('4k3/8/8/8/8/8/8/4RK2', 'w'), '4k3/8/8/8/8/8/8/4RK2 b - - 0 1');
	assert.equal(arrange('r3k3/8/8/8/8/8/8/4K2R', 'w'), 'r3k3/8/8/8/8/8/8/4K2R w Kq - 0 1');
	for (const bad of ['P7/8/8/8/8/8/8/8', '9/8/8/8/8/8/8/8', '8/8/8/8', 'KK6/8/8/8/8/8/8/8', '8/8/8/3kK3/8/8/8/8', '<b>', 7]) assert.equal(arrange(bad, 'w'), null, String(bad));
	const alone = run(fresh(), [{ type: 'setup', placement: '8/8/8/8/8/8/8/R7', turn: 'w' }], [mv('a1', 'a8')], [mv('a8', 'h8')]);
	assert.equal(result(alone, load(position(alone))), '');
});

test('a quiz hides its answer, counts tries and accepts the right move', () => {
	let board = run(fresh(9), [{ type: 'ask', from: 'e1', to: 'g1' }, 1]);
	assert.equal(position(board), lessons[9].fen);
	assert.equal(view(board, 1).quiz.answer.to, 'g1');
	assert.ok(!JSON.stringify(view(board, 0)).includes('g1'));
	assert.equal(apply(board, mv('e1', 'g1'), 1), null, 'the teacher cannot answer');
	board = run(board, [mv('d2', 'd3')]);
	assert.equal(board.index, 0);
	assert.deepEqual([board.quiz.tries, board.verdict.ok], [1, false]);
	board = run(board, [{ type: 'hint' }]);
	assert.equal(view(board, 0).quiz.hint, 'e1');
	board = run(board, [mv('e1', 'g1')]);
	assert.ok(board.verdict.ok && !board.quiz && board.index === 1);
	assert.equal(run(board, [{ type: 'clear' }]).verdict, undefined);
});

test('showing the answer plays it, and only the teacher can cancel', () => {
	const board = run(fresh(), [{ type: 'ask', from: 'e2', to: 'e4' }, 1]);
	assert.equal(run(board, [{ type: 'reveal' }]).steps[0].san, 'e4');
	assert.equal(apply(board, { type: 'unask' }, 0), null);
	assert.equal(run(board, [{ type: 'unask' }, 1]).quiz, undefined);
});

test('taking back needs the other player and returns to your own turn', () => {
	let board = run(game(), [mv('e2', 'e4'), 0], [mv('e7', 'e5'), 1], [{ type: 'offer', what: 'takeback' }, 0]);
	assert.equal(apply(board, { type: 'reply', yes: true }, 0), null);
	assert.equal(run(board, [{ type: 'reply', yes: false }, 1]).steps.length, 2);
	assert.equal(run(board, [{ type: 'reply', yes: true }, 1]).steps.length, 0);
	board = run(game(), [mv('e2', 'e4'), 0], [{ type: 'offer', what: 'takeback' }, 0], [{ type: 'reply', yes: true }, 1]);
	assert.equal(board.index, 0);
	assert.equal(apply(run(game(), [mv('e2', 'e4'), 0]), { type: 'offer', what: 'takeback' }, 1), null, 'Black has not moved');
	assert.equal(apply(game(), { type: 'offer', what: 'takeback' }, 0), null);
});

test('a paused game survives a detour and comes back exactly', () => {
	const before = run(game(1), [mv('e2', 'e4'), 1], [mv('e7', 'e5'), 0]);
	const paused = run(before, [{ type: 'offer', what: 'pause' }, 1], [{ type: 'reply', yes: true }, 0]);
	assert.equal(paused.mode, 'lesson');
	const after = run(paused, [{ type: 'jump', index: 1 }], [{ type: 'lesson', lesson: 2 }], [{ type: 'setup', placement: '8/8/8/8/8/8/8/R7', turn: 'w' }], [{ type: 'resume' }]);
	assert.deepEqual([after.mode, after.white, position(after)], ['game', 1, position(before)]);
	assert.equal(after.paused, undefined);
});

test('games start from the board, or with pawns only, and draws are agreed', () => {
	assert.ok(position(game(0, 'pawns')).startsWith('4k3/pppppppp'));
	const lone = run(fresh(), [{ type: 'setup', placement: '8/8/8/8/8/8/8/R7', turn: 'w' }]);
	assert.equal(apply(lone, { type: 'game', white: 0, from: 'here' }, 0), null, 'a game needs both kings');
	const ending = run(fresh(), [{ type: 'setup', placement: '4k3/8/8/8/8/8/4P3/4K3', turn: 'w' }], [{ type: 'game', white: 1, from: 'here' }]);
	assert.equal(apply(ending, mv('e2', 'e4'), 0), null);
	const drawn = run(ending, [{ type: 'offer', what: 'draw' }, 0], [{ type: 'offer', what: 'draw' }, 1]);
	assert.equal(result(drawn, load(position(drawn))), 'Draw · Agreed');
	assert.equal(result(run(drawn, [{ type: 'review' }]), load(position(drawn))), '');
});

test('a room can start from a solo board', () => {
	const solo = run(fresh(), [{ type: 'setup', placement: '4k3/8/8/8/8/8/4P3/4K3', turn: 'w' }], [mv('e2', 'e4')]);
	const start = { lesson: -1, base: solo.base, moves: solo.steps.map(s => s.san), marks: [] };
	assert.equal(position(restore(start, 0)), position(solo));
	const stars = run(fresh(0), [mv('a1', 'a5')], [mv('a5', 'e5')]);
	assert.equal(position(restore({ lesson: 0, moves: stars.steps.map(s => s.san), marks: [] }, 0)), position(stars));
	assert.equal(restore({ ...start, base: 'nonsense' }, 0), null);
	assert.equal(restore({ ...start, moves: ['Ke9'] }, 0), null);
});
