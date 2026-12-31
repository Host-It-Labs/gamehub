import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_SEATS,
  bot,
  create,
  play,
  view,
} from '../lib/games/classics/engine.ts';

const names = ['Ada', 'Bo'];
function deal(kind, hands, extra = {}) {
  return { ...create(kind, names), turn: 0, hands, ...extra };
}
function act(s, type, cards, target) {
  return play(s, { type, cards, target });
}

await test('Deals conceal hands and the draw order. Only the active player can see choices', () => {
  for (const [kind, count, stock] of [
    ['durak', 6, 24],
    ['rummy500', 13, 25],
    ['yaniv', 5, 41],
  ]) {
    const s = create(kind, names);
    const v = view(s, 1 - s.turn);
    assert.deepEqual(v.hands[s.turn], Array(count).fill(-1));
    assert.deepEqual(v.moves, []);
    assert.equal(v.stock, stock);
    assert.equal(v.spent, undefined);
    assert.ok(view(s, s.turn).moves.length);
    const saved = structuredClone(s);
    assert.throws(() => act(s, 'next'));
    play(s, bot(s));
    assert.deepEqual(s, saved);
  }
});

await test('Durak beats with a higher suit or trump, then throws in either rank', () => {
  let s = deal(
    'durak',
    [
      [7, 20, 21, 30],
      [6, 8, 25, 31, 40],
    ],
    { trump: 44, stock: [], limit: 5 },
  );
  s = act(s, 'attack', [7]);
  const moves = view(s, 1).moves;
  assert.deepEqual(
    moves.filter((m) => m.type === 'defend').map((m) => m.cards[0]),
    [8, 40],
  );
  assert.throws(() => act(s, 'defend', [25]));
  s = act(s, 'defend', [8]);
  assert.deepEqual(
    view(s, 0)
      .moves.filter((m) => m.type === 'attack')
      .map((m) => m.cards[0]),
    [20, 21],
  );
  s = act(s, 'attack', [21]);
  s = act(s, 'take');
  assert.equal(s.phase, 'throw');
  s = act(s, 'attack', [20]);
  assert.equal(s.turn, 0);
  assert.deepEqual(s.hands, [[30], [6, 7, 8, 20, 21, 25, 31, 40]]);
  assert.equal(s.limit, 6);
});

await test('Durak replenishes attacker first, the last defender can force a draw', () => {
  let s = deal('durak', [[12], [0]], { trump: 31, stock: [31], limit: 1 });
  s = act(act(s, 'attack', [12]), 'defend', [0]);
  assert.equal(s.winner, 1);
  assert.deepEqual(view(s, 0).previous, [{ attack: 12, defense: 0 }]);
  assert.deepEqual(s.hands[0], [31]);
  s = deal('durak', [[12], [0]], { trump: 31, stock: [], limit: 1 });
  assert.equal(act(act(s, 'attack', [12]), 'defend', [0]).winner, -1);
});

await test('Rummy requires the buried card immediately and prohibits returning a lone pickup', () => {
  let s = deal('rummy500', [[0, 2, 7], [44]], { discard: [9, 1, 29] });
  assert.throws(() => act(s, 'pick', undefined, 0));
  const top = act(s, 'pick', undefined, 2);
  assert.throws(() => act(top, 'discard', [29]));
  s = act(s, 'pick', undefined, 1);
  assert.equal(s.required, 1);
  assert.throws(() => act(s, 'discard', [7]));
  assert.throws(() => act(s, 'meld', [1, 1, 1]));
  s = act(s, 'meld', [2, 1, 0]);
  assert.deepEqual(s.melds, [[0, 1, 2]]);
  assert.deepEqual(s.banked, [6, 0]);
  assert.deepEqual(s.hands[0], [7, 29]);
});

await test('Rummy scores each player’s own layoffs and high ace, never wrapping a run', () => {
  let s = deal('rummy500', [[0, 1], [23]], {
    phase: 'play',
    melds: [[9, 10, 11, 12]],
    banked: [0, 40],
    scores: [490, 470],
  });
  s = act(s, 'lay', [0], 0);
  assert.equal(s.banked[0], 15);
  assert.throws(() => act(s, 'lay', [1], 0));
  s = act(s, 'discard', [1]);
  assert.deepEqual(s.scores, [505, 500]);
  assert.equal(s.winner, 0);
  assert.equal(s.roundOver, true);
});

await test('Rummy ends after the final stock turn and subtracts remaining cards', () => {
  let s = deal('rummy500', [[13, 1], [39]], { stock: [4] });
  s = act(s, 'draw');
  assert.equal(s.roundOver, false);
  s = act(s, 'discard', [4]);
  assert.deepEqual(s.scores, [-17, -15]);
  assert.deepEqual(view(s, 1).moves, []);
  assert.deepEqual(act(s, 'next').scores, [-17, -15]);
});

await test('Yaniv takes only an end of the previous run and keeps the new pile intact', () => {
  let s = deal(
    'yaniv',
    [
      [4, 17, 30],
      [11, 22],
    ],
    { discard: [0, 1, 2], stock: [7] },
  );
  s = act(s, 'drop', [4, 17, 30]);
  assert.throws(() => act(s, 'pick', undefined, 1));
  assert.throws(() => act(s, 'yaniv'));
  s = act(s, 'pick', undefined, 0);
  assert.deepEqual(s.discard, [4, 17, 30]);
  assert.deepEqual(s.hands[0], [0]);
  s = act(s, 'drop', [11]);
  assert.ok(view(s, 1).moves.some((m) => m.target === 1));
  s = act(s, 'draw');
  assert.equal(s.stock.length, 5);
  assert.deepEqual(s.discard, [11]);
});

await test('Yaniv calls at seven, punishes ties, halves 50 and 100 and ends above 100', () => {
  assert.throws(() => act(deal('yaniv', [[7], [8]]), 'yaniv'));
  let s = act(deal('yaniv', [[6], [19]], { scores: [13, 0] }), 'yaniv');
  assert.equal(s.last, 'Asaf');
  assert.deepEqual(s.scores, [25, 0]);
  assert.deepEqual(view(s, 0).hands[1], [19]);
  assert.equal(act(s, 'next').turn, 1);
  s = act(deal('yaniv', [[0], [12]], { scores: [0, 90] }), 'yaniv');
  assert.deepEqual(s.scores, [0, 50]);
  assert.equal(s.winner, null);
  s = act(deal('yaniv', [[0], [12]], { scores: [0, 91] }), 'yaniv');
  assert.equal(s.winner, 0);
});

await test('Bots finish full matches without duplicating or losing a card', (t) => {
  let seed = 937;
  t.mock.method(
    Math,
    'random',
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  for (const kind of ['durak', 'rummy500', 'yaniv']) {
    for (let n = 2; n <= MAX_SEATS; ++n) {
      const labels = Array.from({ length: n }, (_, i) => 'Seat ' + i);
      let s = create(kind, labels);
      const handSize =
        kind === 'rummy500' ? (n === 2 ? 13 : 7) : kind === 'durak' ? 6 : 5;
      assert.ok(s.hands.every((h) => h.length === handSize));
      if (n === 6 && kind === 'durak') {
        assert.equal(s.stock.length, 0);
        assert.ok(s.hands[5].includes(s.trump));
      }
      for (let i = 0; s.winner === null && i < 5000; i++) {
        const cards = [
          ...s.stock,
          ...s.hands.flat(),
          ...s.discard,
          ...s.spent,
          ...s.melds.flat(),
          ...s.pending,
          ...s.pairs.flatMap((p) =>
            p.defense === undefined ? [p.attack] : [p.attack, p.defense],
          ),
        ];
        assert.equal(
          cards.length,
          kind === 'durak' ? 36 : kind === 'rummy500' && n >= 5 ? 104 : 52,
        );
        assert.equal(new Set(cards).size, cards.length);
        if (!s.roundOver) {
          assert.ok(!s.eliminated.includes(s.turn));
          const other = (s.turn + 1) % n;
          const v = view(s, other);
          assert.deepEqual(v.moves, []);
          assert.deepEqual(v.hands[other], s.hands[other]);
          assert.ok(
            v.hands.every((h, i) => i === other || h.every((c) => c === -1)),
          );
        }
        const m = bot(s);
        assert.ok(
          view(s, s.turn).moves.some(
            (candidate) => JSON.stringify(candidate) === JSON.stringify(m),
          ),
        );
        s = play(s, m);
      }
      assert.notEqual(s.winner, null);
      assert.deepEqual(view(s, 0).moves, []);
      if (s.winner !== -1)
        assert.equal(s.winners.length, kind === 'durak' ? n - 1 : 1);
    }
  }
});

await test('A meld cannot strand the lone pickup, but can leave it a legal layoff', () => {
  const turn = (card) =>
    act(
      deal('rummy500', [[1, 2, 3], [8]], { discard: [card] }),
      'pick',
      undefined,
      0,
    );
  assert.throws(() => act(turn(10), 'meld', [1, 2, 3]));
  const s = act(turn(4), 'meld', [1, 2, 3]);
  assert.deepEqual(view(s, 0).moves, [{ type: 'lay', cards: [4], target: 0 }]);
});

await test('Durak passes priority clockwise, other attackers add ranks before a take', () => {
  let s = {
    ...create('durak', ['A', 'B', 'C', 'D']),
    turn: 0,
    stock: [],
    hands: [
      [5, 18],
      [6, 7, 9],
      [19, 12],
      [31, 8],
    ],
  };
  s = act(s, 'attack', [5]);
  assert.equal(s.defender, 1);
  s = act(s, 'defend', [6]);
  assert.equal(s.turn, 0);
  s = act(s, 'pass');
  assert.equal(s.turn, 2);
  s = act(s, 'attack', [19]);
  assert.equal(s.turn, 1);
  s = act(s, 'take');
  assert.equal(s.phase, 'throw');
  assert.equal(s.turn, 3);
  s = act(s, 'attack', [31]);
  assert.equal(s.turn, 2);
  assert.equal(s.defender, 3);
  assert.deepEqual(s.hands, [[18], [5, 6, 7, 9, 19, 31], [12], [8]]);
});

await test('Durak skips empty hands and names every player except the last holder', () => {
  let s = {
    ...create('durak', ['A', 'B', 'C']),
    turn: 0,
    stock: [],
    hands: [[5], [6, 7], [8]],
  };
  s = act(act(s, 'attack', [5]), 'defend', [6]);
  assert.deepEqual(s.eliminated, [0]);
  assert.equal(s.turn, 1);
  assert.equal(s.defender, 2);
  s = act(act(s, 'attack', [7]), 'take');
  assert.deepEqual(s.winners, [0, 1]);
  assert.equal(s.winner, 0);
});

await test('Yaniv skips eliminated seats on later hands and scores every active player', () => {
  let s = {
    ...create('yaniv', ['A', 'B', 'C', 'D']),
    turn: 1,
    hands: [[9], [4], [17], [30]],
    scores: [95, 75, 0, 45],
  };
  s = act(s, 'yaniv');
  assert.equal(s.lead, 2);
  assert.deepEqual(s.scores, [105, 110, 0, 25]);
  assert.deepEqual(s.eliminated, [0, 1]);
  assert.equal(s.winner, null);
  s = act(s, 'next');
  assert.equal(s.turn, 2);
  assert.deepEqual(
    s.hands.map((h) => h.length),
    [0, 0, 5, 5],
  );
  assert.equal(s.stock.length, 41);
  for (let i = 0; i < 2; ++i)
    s = act(act(s, 'drop', [s.hands[s.turn][0]]), 'draw');
  assert.equal(s.turn, 2);
});

await test('Rummy three-way hands rotate and keep a tied race open', () => {
  let s = {
    ...create('rummy500', ['A', 'B', 'C']),
    turn: 2,
    hands: [[3], [4], [6, 7]],
    stock: [8],
    scores: [504, 505, 500],
  };
  s = act(act(s, 'draw'), 'discard', [8]);
  assert.deepEqual(s.scores, [500, 500, 485]);
  assert.equal(s.roundOver, true);
  assert.equal(s.winner, null);
  assert.deepEqual(
    act(s, 'next').hands.map((h) => h.length),
    [7, 7, 7],
  );
});

await test('Rummy with two decks mixes copies across a run and requires different suits for sets', () => {
  const s = {
    ...create('rummy500', ['A', 'B', 'C', 'D', 'E']),
    turn: 0,
    phase: 'play',
    hands: [[0, 52, 1, 53, 2, 13, 78], [3], [4], [5], [6]],
  };
  assert.throws(() => act(s, 'meld', [0, 52, 13]));
  assert.throws(() => act(s, 'meld', [1, 53, 2]));
  const laid = act(s, 'meld', [52, 13, 78]);
  assert.throws(() => act(laid, 'lay', [0], 0));
  const run = act(laid, 'meld', [0, 53, 2]);
  assert.deepEqual(run.melds, [
    [52, 13, 78],
    [0, 53, 2],
  ]);
  assert.deepEqual(run.hands[0], [1]);
  assert.equal(run.banked[0], 51);
  const picked = act(
    { ...s, phase: 'draw', discard: [54, 7] },
    'pick',
    undefined,
    0,
  );
  assert.throws(() => act(picked, 'meld', [0, 1, 2]));
  assert.deepEqual(act(picked, 'meld', [0, 1, 54]).melds, [[0, 1, 54]]);
});
