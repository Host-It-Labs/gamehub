/** Cards run A..K in clubs, diamonds, hearts, spades. The stock draws from the end. */
export const MAX_SEATS = 6;
export type Kind = 'durak' | 'rummy500' | 'yaniv';
export type Card = number;
export type Move = { type: string; cards?: Card[]; target?: number };
type Pair = { attack: Card; defense?: Card };
type Phase = 'attack' | 'defend' | 'throw' | 'draw' | 'play' | 'drop' | 'end';
export type State = {
  kind: Kind;
  names: string[];
  hands: Card[][];
  turn: number;
  phase: Phase;
  scores: number[];
  banked: number[];
  winner: number | null;
  winners: number[];
  eliminated: number[];
  attacker?: number;
  defender?: number;
  passed: number[];
  roundOver: boolean;
  round: number;
  last: string;
  stock: Card[];
  discard: Card[];
  trump?: Card;
  pairs: Pair[];
  previous?: Pair[];
  limit: number;
  melds: Card[][];
  lead?: number;
  required?: Card;
  blocked?: Card;
  pending: Card[];
  spent: Card[];
  recycled?: boolean;
};
export type View = Omit<State, 'stock' | 'spent' | 'blocked' | 'limit'> & {
  stock: number;
  moves: Move[];
};

const rank = (c: Card) => (c % 13) + 1;
const high = (c: Card) => (rank(c) === 1 ? 14 : rank(c));
const suit = (c: Card) => Math.floor(c / 13) % 4;
const label = (c: Card) =>
  ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][
    rank(c) - 1
  ] + '♣♦♥♠'[suit(c)];
const bySuit = (a: Card, b: Card) => (a % 52) - (b % 52) || a - b;
const value = (c: Card) => Math.min(rank(c), 10);
const points = (cs: Card[], rummy = false) =>
  cs.reduce((n, c) => n + (rummy && rank(c) === 1 ? 15 : value(c)), 0);

function shuffle(cards: Card[]) {
  for (let i = cards.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function create(kind: Kind, names: string[]): State {
  return deal(kind, names, []);
}

function deal(kind: Kind, names: string[], eliminated: number[]): State {
  if (
    names.length < 2 ||
    names.length > MAX_SEATS ||
    !['durak', 'rummy500', 'yaniv'].includes(kind)
  )
    throw new Error('Invalid deal');
  const durak = kind === 'durak';
  const stock = shuffle(
    Array.from(
      { length: kind === 'rummy500' && names.length >= 5 ? 104 : 52 },
      (_, c) => c,
    ).filter((c) => !durak || high(c) >= 6),
  );
  const size = durak ? 6 : kind === 'yaniv' ? 5 : names.length === 2 ? 13 : 7;
  // With six players the exposed final card belongs to the last player.
  const trump = durak ? stock[0] : undefined;
  const hands = names.map((_, i) =>
    eliminated.includes(i) ? [] : stock.splice(-size).sort(bySuit),
  );
  let turn = Math.floor(Math.random() * names.length);
  if (trump !== undefined) {
    const lowest = hands.map((h) =>
      Math.min(...h.filter((c) => suit(c) === suit(trump)).map(high)),
    );
    const first = Math.min(...lowest);
    if (Number.isFinite(first)) turn = lowest.indexOf(first);
  }
  return {
    kind,
    names: [...names],
    stock,
    hands,
    turn,
    trump,
    limit: 6,
    pairs: [],
    melds: [],
    pending: [],
    spent: [],
    phase: durak ? 'attack' : kind === 'yaniv' ? 'drop' : 'draw',
    scores: names.map(() => 0),
    banked: names.map(() => 0),
    eliminated: [...eliminated],
    passed: [],
    winners: [],
    attacker: durak ? turn : undefined,
    defender: durak ? (turn + 1) % names.length : undefined,
    round: 1,
    last: '',
    winner: null,
    roundOver: false,
    discard: durak ? [] : [stock.pop()!],
  };
}

function durakMoves(s: State, hand: Card[]): Move[] {
  if (s.phase === 'defend') {
    const a = s.pairs.at(-1)!.attack;
    const legal = hand.filter((c) =>
      suit(c) === suit(a) ? high(c) > high(a) : suit(c) === suit(s.trump!),
    );
    return [
      { type: 'take' },
      ...legal.map((c) => ({ type: 'defend', cards: [c] })),
    ];
  }
  const moves: Move[] = s.pairs.length ? [{ type: 'pass' }] : [];
  if (s.pairs.length < s.limit) {
    for (const c of hand)
      if (
        !s.pairs.length ||
        s.pairs.some(
          (p) =>
            rank(p.attack) === rank(c) ||
            (p.defense !== undefined && rank(p.defense) === rank(c)),
        )
      )
        moves.push({ type: 'attack', cards: [c] });
  }
  return moves;
}

function end(s: State, winner: number | null) {
  s.roundOver = true;
  s.phase = 'end';
  s.turn = 0;
  s.winner = winner;
  s.winners = winner === null || winner < 0 ? [] : [winner];
}

/** Active seats clockwise from start, inclusive. */
function seats(s: State, start: number) {
  return s.names
    .map((_, i) => (i + start) % s.names.length)
    .filter((i) => !s.eliminated.includes(i));
}

function finishBout(s: State) {
  const attacker = s.attacker!,
    defender = s.defender!;
  const taken = s.phase === 'throw';
  const table = s.pairs.flatMap((p) =>
    p.defense === undefined ? [p.attack] : [p.attack, p.defense],
  );
  (taken ? s.hands[defender] : s.spent).push(...table);
  s.previous = s.pairs;
  s.pairs = [];
  // Lead draws first, other attackers clockwise, defender last.
  const attackers = seats(s, attacker).filter((i) => i !== defender);
  for (const seat of [...attackers, defender]) {
    const hand = s.hands[seat];
    while (hand.length < 6 && s.stock.length) hand.push(s.stock.pop()!);
    hand.sort(bySuit);
  }
  s.last = (taken ? 'Taken ' : 'Beaten ') + label(table.at(-1)!);
  s.passed = [];
  s.eliminated = s.hands.flatMap((h, i) => (h.length ? [] : [i]));
  const remaining = seats(s, defender + (taken ? 1 : 0));
  if (remaining.length < 2) {
    end(s, remaining.length ? s.eliminated[0] : -1);
    if (remaining.length) s.winners = [...s.eliminated];
    return;
  }
  s.phase = 'attack';
  s.turn = s.attacker = remaining[0];
  s.defender = remaining[1];
  s.limit = Math.min(6, s.hands[s.defender].length);
}

function durak(s: State, m: Move) {
  if (m.type === 'pass') {
    s.passed.push(s.turn);
  } else if (m.type === 'take') {
    s.phase = 'throw';
    s.last = 'Take';
  } else {
    const c = m.cards![0];
    s.last = label(c);
    if (m.type === 'attack') {
      delete s.previous;
      if (!s.pairs.length) {
        s.attacker = s.turn;
        s.defender = seats(s, s.turn + 1)[0];
        s.limit = Math.min(6, s.hands[s.defender].length);
      }
      s.pairs.push({ attack: c });
      if (s.phase !== 'throw') {
        s.phase = 'defend';
        s.turn = s.defender!;
        return;
      }
    } else {
      s.pairs.at(-1)!.defense = c;
      s.phase = 'attack';
    }
  }
  // Lead has priority. Skipped hands may become playable on a later
  // defense, but an explicit pass retires that player for this bout.
  const next = seats(s, s.attacker!).find(
    (i) =>
      i !== s.defender &&
      !s.passed.includes(i) &&
      durakMoves(s, s.hands[i]).length > 1,
  );
  if (next === undefined) finishBout(s);
  else s.turn = next;
}

const sameRank = (cards: Card[]) =>
  cards.every((c) => rank(c) === rank(cards[0]));

/** A second deck adds choices of physical card, but never allows a
 * duplicate suit within a set or a duplicate rank within a run. */
function groups(hand: Card[], rummy: boolean) {
  const result: Card[][] = [];
  const held = new Set(hand);
  function run(cards: Card[], n: number) {
    if (cards.length >= 3) result.push(cards);
    if (n > (rummy ? 14 : 13) || cards.length === 13) return;
    const c = suit(cards[0]) * 13 + ((n - 1) % 13);
    if (held.has(c)) run([...cards, c], n + 1);
    if (held.has(c + 52)) run([...cards, c + 52], n + 1);
  }
  function set(cards: Card[], nextSuit: number) {
    if (cards.length >= (rummy ? 3 : 2)) result.push(cards);
    for (let i = nextSuit; i < 4; i++) {
      const c = i * 13 + rank(cards[0]) - 1;
      if (held.has(c)) set([...cards, c], i + 1);
      if (held.has(c + 52)) set([...cards, c + 52], i + 1);
    }
  }
  for (const first of hand) {
    run([first], rank(first) + 1);
    set([first], suit(first) + 1);
  }
  return result;
}

function extend(meld: Card[], card: Card): Card[] | undefined {
  const first = meld[0],
    last = meld.at(-1)!;
  if (meld.some((c) => c % 52 === card % 52)) return;
  if (sameRank(meld))
    return rank(card) === rank(first) ? [...meld, card] : undefined;
  if (suit(first) !== suit(card)) return;
  if (rank(card) + 1 === rank(first)) return [card, ...meld];
  if (rank(card) === (rank(last) % 13) + 1 && rank(last) !== 1)
    return [...meld, card];
}

function placements(s: State, hand: Card[], required?: Card): Move[] {
  const moves: Move[] = groups(hand, true)
    .filter((cs) => required === undefined || cs.includes(required))
    .map((cards) => ({ type: 'meld', cards }));
  for (const card of required === undefined ? hand : [required])
    s.melds.forEach((meld, target) => {
      if (extend(meld, card))
        moves.push({ type: 'lay', target, cards: [card] });
    });
  return moves;
}

// Physical duplicates are equivalent for evaluating a potential pickup.
// Keep the selected card itself, since the play must use that exact copy.
function pickupPlays(s: State, hand: Card[], picked: Card[]) {
  const unique = new Map([...hand, ...picked].map((c) => [c % 52, c]));
  unique.set(picked[0] % 52, picked[0]);
  return placements(s, [...unique.values()], picked[0]);
}

function rummyMoves(s: State, hand: Card[]) {
  if (s.phase === 'draw') {
    const moves: Move[] = [{ type: 'draw' }];
    s.discard.forEach((card, target) => {
      if (
        target === s.discard.length - 1 ||
        pickupPlays(s, hand, s.discard.slice(target)).length
      )
        moves.push({ type: 'pick', target });
    });
    return moves;
  }
  // A lone pickup cannot be discarded this turn. Never strand it as
  // the last card unless it can be laid on an existing or new meld.
  const blocked = s.blocked;
  const moves = placements(s, hand, s.required).filter((m) => {
    if (
      blocked === undefined ||
      !hand.includes(blocked) ||
      m.cards!.includes(blocked) ||
      m.cards!.length !== hand.length - 1
    )
      return true;
    const melds = [...s.melds];
    if (m.type === 'meld') melds.push(m.cards!);
    else melds[m.target!] = extend(melds[m.target!], m.cards![0])!;
    return melds.some((group) => extend(group, blocked));
  });
  if (s.required === undefined)
    for (const card of hand)
      if (card !== s.blocked) moves.push({ type: 'discard', cards: [card] });
  return moves;
}

function rummy(s: State, m: Move) {
  const hand = s.hands[s.turn];
  if (s.phase === 'draw') {
    if (m.type === 'draw') {
      hand.push(s.stock.pop()!);
      s.last = 'Draw';
    } else {
      const picked = s.discard.splice(m.target!);
      hand.push(...picked);
      if (picked.length === 1) s.blocked = picked[0];
      else s.required = picked[0];
      s.last = 'Pick ' + label(picked[0]);
    }
    hand.sort(bySuit);
    s.phase = 'play';
    return;
  }
  const cards = m.cards!;
  if (m.type === 'discard') {
    s.discard.push(cards[0]);
    s.last = 'Discard ' + label(cards[0]);
    s.phase = 'draw';
    s.turn = seats(s, s.turn + 1)[0];
    delete s.blocked;
    if (hand.length && s.stock.length) return;
  } else {
    const laid =
      m.type === 'meld' ? cards : extend(s.melds[m.target!], cards[0])!;
    if (m.type === 'meld') s.melds.push(laid);
    else s.melds[m.target!] = laid;
    delete s.required;
    const lowAce = rank(laid[0]) === 1 && !sameRank(laid);
    s.banked[s.turn] += points(cards, !lowAce);
    s.last =
      (m.type === 'meld' ? 'Meld ' : 'Lay ') + cards.map(label).join(' ');
    if (hand.length) return;
  }
  s.scores = s.scores.map((n, i) => n + s.banked[i] - points(s.hands[i], true));
  const top = Math.max(...s.scores);
  end(
    s,
    top >= 500 && s.scores.indexOf(top) === s.scores.lastIndexOf(top)
      ? s.scores.indexOf(top)
      : null,
  );
}

function yanivMoves(s: State, hand: Card[]): Move[] {
  if (s.phase === 'drop') {
    const moves: Move[] = hand.map((c) => ({ type: 'drop', cards: [c] }));
    for (const cards of groups(hand, false))
      moves.push({ type: 'drop', cards });
    if (points(hand) <= 7) moves.push({ type: 'yaniv' });
    return moves;
  }
  const moves: Move[] = [{ type: 'draw' }];
  const set = sameRank(s.discard);
  s.discard.forEach((_, target) => {
    if (set || target === 0 || target === s.discard.length - 1)
      moves.push({ type: 'pick', target });
  });
  return moves;
}

function yaniv(s: State, m: Move) {
  if (m.type === 'yaniv') {
    const totals = s.hands.map((h) => points(h));
    // Break ties clockwise after the caller so an equal hand always catches them.
    const active = seats(s, s.turn + 1);
    const low = Math.min(...active.map((i) => totals[i]));
    s.lead = active.find((i) => totals[i] === low)!;
    s.last = s.turn === s.lead ? 'Yaniv' : 'Asaf';
    for (const i of active) {
      if (i === s.lead) continue;
      s.scores[i] += totals[i] + (i === s.turn ? 30 : 0);
      if ([50, 100].includes(s.scores[i])) s.scores[i] /= 2;
      if (s.scores[i] > 100) s.eliminated.push(i);
    }
    end(s, seats(s, 0).length === 1 ? s.lead : null);
    return;
  }
  if (m.type === 'drop') {
    s.pending = m.cards!;
    s.last = s.pending.map(label).join(' ');
    s.phase = 'draw';
    return;
  }
  const card =
    m.type === 'draw' ? s.stock.pop()! : s.discard.splice(m.target!, 1)[0];
  s.hands[s.turn].push(card);
  s.hands[s.turn].sort(bySuit);
  s.last = m.type === 'draw' ? 'Draw' : 'Pick ' + label(card);
  s.spent.push(...s.discard);
  s.discard = s.pending;
  s.pending = [];
  if (!s.stock.length) {
    s.recycled = true;
    s.stock = shuffle(s.spent);
    s.spent = [];
  }
  s.phase = 'drop';
  s.turn = seats(s, s.turn + 1)[0];
}

function legal(s: State): Move[] {
  if (s.winner !== null) return [];
  if (s.roundOver) return [{ type: 'next' }];
  const hand = s.hands[s.turn];
  if (s.kind === 'durak') return durakMoves(s, hand);
  if (s.kind === 'rummy500') return rummyMoves(s, hand);
  return yanivMoves(s, hand);
}

export function view(s: State, seat: number): View {
  const {
    stock,
    spent: _spent,
    blocked: _blocked,
    limit: _limit,
    ...visible
  } = s;
  return {
    ...visible,
    winners: s.winners ?? [],
    eliminated: s.eliminated ?? [],
    stock: stock.length,
    hands: s.hands.map((h, i) =>
      i === seat || s.roundOver ? h : h.map(() => -1),
    ),
    moves: seat === s.turn ? legal(s) : [],
  };
}

export function play(state: State, move: Move): State {
  const m = legal(state).find(
    (candidate) =>
      candidate.type === move?.type &&
      candidate.target === move.target &&
      (candidate.cards === undefined
        ? move.cards === undefined
        : Array.isArray(move.cards) &&
          move.cards.length === candidate.cards.length &&
          candidate.cards.every((c) => move.cards!.includes(c))),
  );
  if (!m) throw new Error('Illegal move');
  if (m.type === 'next') {
    const next = deal(state.kind, state.names, state.eliminated ?? []);
    next.round = state.round + 1;
    next.scores = [...state.scores];
    if (state.kind === 'yaniv') next.turn = state.lead!;
    return next;
  }
  const s = structuredClone(state);
  // Earlier two-seat saves did not track inactive seats or a lead attacker.
  s.eliminated ??= [];
  s.winners ??= [];
  s.passed ??= [];
  if (s.kind === 'durak' && s.attacker === undefined) {
    s.attacker = s.phase === 'defend' ? 1 - s.turn : s.turn;
    s.defender = 1 - s.attacker;
  }
  if (m.cards)
    s.hands[s.turn] = s.hands[s.turn].filter((c) => !m.cards!.includes(c));
  if (s.kind === 'durak') durak(s, m);
  else if (s.kind === 'rummy500') rummy(s, m);
  else yaniv(s, m);
  return s;
}

/** Heuristics use only the deciding seat's hand and public cards. */
export function bot(s: State): Move {
  const moves = legal(s);
  if (!moves.length) throw new Error('Match finished');
  if (moves.length === 1) return moves[0];
  const hand = s.hands[s.turn];
  const score = (m: Move) => {
    const cards = m.cards ?? [];
    const card = cards[0];
    if (s.kind === 'durak') {
      if (m.type === 'take' || m.type === 'pass') return -100;
      const trump = suit(card) === suit(s.trump!);
      if (trump && s.stock.length && s.pairs.length && m.type === 'attack')
        return -101;
      return -high(card) - (trump ? 20 : 0);
    }
    if (s.kind === 'yaniv') {
      if (m.type === 'yaniv') return 100;
      if (m.type === 'pick') {
        const candidate = s.discard[m.target!];
        if (hand.some((c) => rank(c) === rank(candidate))) return 10;
        return Math.min(5, points(s.pending)) - value(candidate);
      }
      if (cards.length > 1) return 20 + points(cards);
      // Large tables can hold every low card between them. Once the
      // stock has cycled, trade a middle card to look for a pair.
      if (
        s.recycled &&
        hand.length >= 3 &&
        value(card) === hand.map(value).sort((a, b) => b - a)[1]
      )
        return 15;
      return points(cards);
    }
    switch (m.type) {
      case 'draw':
        return 0;
      case 'pick': {
        const picked = s.discard.slice(m.target!);
        // Only take a pile for an immediate play worth its extra deadwood.
        const plays = pickupPlays(s, hand, picked);
        return Math.max(
          ...plays.map(
            (p) => 2 * points(p.cards!, true) - points(picked, true),
          ),
        );
      }
      case 'discard': {
        const links = hand.filter(
          (c) =>
            c !== card &&
            (rank(c) === rank(card) ||
              (suit(c) === suit(card) &&
                Math.min(
                  Math.abs(high(c) - high(card)),
                  Math.abs(rank(c) - rank(card)),
                ) <= 2)),
        );
        return points(cards, true) - links.length * 5;
      }
      default:
        return 100 + points(cards, true);
    }
  };
  return moves.map((m) => ({ m, n: score(m) })).sort((a, b) => b.n - a.n)[0].m;
}
