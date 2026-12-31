import { printedBoxArt } from './box-covers.ts';
import { isHumanOnlyGame } from './player-policy.ts';
import type { GameId } from './trio/engine';
import { standaloneGames } from './standalone/registry.ts';
import type { StandaloneId } from './standalone/types.ts';

/**
 * Library presentation data for the games that ship. There are no placeholder
 * games, fake friends or fake tables: every entry here opens and plays.
 * Nothing here is persisted or sent to the server.
 */
export type Mode = 'Competitive' | 'Co-op' | 'Teams';
export type Material =
  | 'kraft'
  | 'cloth'
  | 'tin'
  | 'card'
  | 'wood'
  | 'woven'
  | 'embossed'
  | 'board'
  | 'glass';
export type Friend = {
  id: string;
  name: string;
  hue: number;
  online?: boolean;
};
export type LibraryGame = {
  id: string;
  /** Set for the three games the trio engine runs, which carry box artwork. */
  gameId?: GameId;
  /** Set for games with their own rules module and their own table. */
  standaloneId?: StandaloneId;
  href?: string;
  /** How long a match runs, as shown on the time badge: '5–10 min', '60 min+'.
   * Always in minutes; 60 min+ is the longest a badge ever reads. */
  duration: string;
  /** The same length read aloud. */
  durationSpoken: string;
  /** A second, longer way to play the same game: it puts the game on the
   * long shelf too. Its time is not shown. */
  longMode?: { name: string; duration: string; durationSpoken: string };
  name: string;
  cover?: string;
  /** The cover image contains its own generated, styled game title. */
  coverIncludesTitle?: boolean;
  spine?: string;
  world: string;
  players: [number, number];
  mode: Mode;
  /** What kind of game it is in a word or two, on one badge that never
   * wraps: the play, not the theme or the crowd. */
  kind: string;
  genre: string;
  material: Material;
  palette: [string, string, string];
  motif: string;
  playing: string[];
};

/** There are no accounts yet, so nobody is shown playing a game. */
export const friends: Friend[] = [];
export const you: Friend = { id: 'you', name: 'You', hue: 44, online: true };
export const friendById = (id: string) =>
  friends.find((f) => f.id === id) ?? you;

const real = (
  gameId: GameId,
  name: string,
  rest: Omit<LibraryGame, 'id' | 'gameId' | 'name'>,
): LibraryGame => ({
  id: gameId,
  gameId,
  name,
  ...rest,
  ...printedBoxArt(gameId),
});

export const realGames: Record<GameId, LibraryGame> = {
  undertow: real('undertow', 'Nox', {
    world: 'A pirate treasure map at night, and a table of tricks nobody wants',
    duration: '5–10 min',
    durationSpoken: '5 to 10 minutes',
    players: [3, 6],
    mode: 'Competitive',
    kind: 'Trick taking',
    genre: 'Trick taking',
    material: 'wood',
    palette: ['#1d1a16', '#5a4523', '#e8c777'],
    motif: 'lantern',
    playing: [],
  }),
  wildgrove: real('wildgrove', 'Mora', {
    world: 'A paper observatory where wild creatures move back in',
    duration: '5–10 min',
    durationSpoken: '5 to 10 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Card drafting',
    genre: 'Draft & place',
    material: 'kraft',
    palette: ['#5a6b3c', '#a3b06a', '#f3efdf'],
    motif: 'leaf',
    playing: [],
  }),
  midnight: real('midnight', 'Yata', {
    world:
      'Lantern-lit night market, a red drum table, orders shouted over the canal',
    duration: '5 min',
    durationSpoken: '5 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Set collecting',
    genre: 'Set collection',
    material: 'card',
    palette: ['#1b2557', '#c9352d', '#ffd98a'],
    motif: 'flame',
    playing: [],
  }),
};

const own = (
  standaloneId: StandaloneId,
  rest: Omit<LibraryGame, 'id' | 'standaloneId' | 'name'>,
): LibraryGame => ({
  id: standaloneId,
  standaloneId,
  name: standaloneGames[standaloneId].name,
  ...printedBoxArt(standaloneId),
  ...rest,
});

/**
 * Games with their own rules and their own table. Their printed covers come
 * from box-covers.ts; material and motif only colour the box's edges.
 */
const partyBoxes = {
  orin: own('orin', {
    world: 'Party games about how well your group really knows each other',
    duration: '5–60 min+',
    durationSpoken: '5 to 60 minutes or more',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Mind reading',
    genre: 'Knowing each other',
    material: 'card',
    palette: ['#b8432b', '#f2b531', '#fff6e2'],
    motif: 'grid',
    playing: [],
  }),
  miro: own('miro', {
    world:
      'Quick Play, a tower to build, or an expedition to draft finds: four trivia mini-games',
    duration: '5–60 min+',
    durationSpoken: '5 to 60 minutes or more',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Best guess',
    genre: 'Trivia',
    material: 'tin',
    palette: ['#1f5a4a', '#ff5a3c', '#fbf6e9'],
    motif: 'flame',
    playing: [],
  }),
  impostor: own('impostor', {
    world:
      'Everyone draws the same secret word, except the impostor, who got a close one and doesn’t know it. Find them',
    duration: '10–40 min',
    durationSpoken: '10 to 40 minutes',
    players: [3, 8],
    mode: 'Competitive',
    kind: 'Draw & bluff',
    genre: 'Drawing & deduction',
    material: 'kraft',
    palette: ['#18213a', '#d2372b', '#f5ecd6'],
    motif: 'grid',
    playing: [],
  }),
};
/** The games inside Know Me and Trivia have no box of their own; their
 * tables open the set's box. */
export const standaloneLibraryGames: Record<StandaloneId, LibraryGame> = {
  ...partyBoxes,
  dial: partyBoxes.orin,
  coins: partyBoxes.orin,
  size: partyBoxes.miro,
  year: partyBoxes.miro,
  order: partyBoxes.miro,
};

export const libraryGames: LibraryGame[] = [
  {
    id: 'folio',
    name: 'Puzzles',
    href: '/folio',
    ...printedBoxArt('folio'),
    world:
      'Ten famous daily puzzles on one endless branching trail. Beat the bosses and climb as far as you can together.',
    duration: '5–60 min+',
    durationSpoken: '5 to 60 minutes or more',
    players: [1, 3],
    mode: 'Co-op',
    kind: 'Brain teasers',
    genre: 'Puzzle roguelike',
    material: 'card',
    palette: ['#193d79', '#c5472c', '#f1dc93'],
    motif: 'grid',
    playing: [],
  },
  {
    id: 'relic',
    name: 'Lucky',
    href: '/relic',
    ...printedBoxArt('relic'),
    world:
      'Scratch tickets that are little puzzles, and build a factory that prints more',
    duration: '60 min+',
    durationSpoken: '60 minutes or more',
    players: [1, 3],
    mode: 'Co-op',
    kind: 'Scratch cards',
    genre: 'Puzzle scratch tickets & factory',
    material: 'kraft',
    palette: ['#76583d', '#a5c8a0', '#f6e3bb'],
    motif: 'gem',
    playing: [],
  },
  {
    id: 'arena',
    name: 'Arena',
    href: '/arena',
    ...printedBoxArt('arena'),
    world:
      'Two hill forts across a mountain stream. Send troops over the bridges in real time and knock the towers down',
    duration: '5 min',
    durationSpoken: '5 minutes',
    longMode: {
      name: 'Quest',
      duration: '30–60 min',
      durationSpoken: 'or a Quest of 30 to 60 minutes',
    },
    players: [1, 4],
    mode: 'Competitive',
    kind: 'Tower battle',
    genre: 'Real-time battle',
    material: 'board',
    palette: ['#1d3f8f', '#c7372b', '#f4d27a'],
    motif: 'tent',
    playing: [],
  },
  {
    id: 'rota',
    name: 'Rota',
    href: '/rota',
    ...printedBoxArt('rota'),
    world:
      'Everyone rolls the same dice and draws roads and rails on their own survey map. Link the exits, dodge loose ends',
    duration: '10–20 min',
    durationSpoken: '10 to 20 minutes',
    players: [1, 6],
    mode: 'Competitive',
    kind: 'Roll & draw',
    genre: 'Roll & draw',
    material: 'board',
    palette: ['#1f5498', '#f1f6ff', '#d8b26a'],
    motif: 'train',
    playing: [],
  },
  {
    id: 'durak',
    name: 'Durak',
    href: '/durak',
    ...printedBoxArt('durak'),
    world: 'Beat each attack or take the cards. Empty your hand once the deck runs out.',
    duration: '5–10 min',
    durationSpoken: '5 to 10 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Shedding',
    genre: 'Cards',
    material: 'card',
    palette: ['#852b36', '#fff5db', '#ddac5a'],
    motif: 'cards',
    playing: [],
  },
  {
    id: 'rummy500',
    name: '500 Rummy',
    href: '/rummy500',
    ...printedBoxArt('rummy500'),
    world: 'Build sets and runs, add to any meld and race to 500 points.',
    duration: '20–40 min',
    durationSpoken: '20 to 40 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Melding',
    genre: 'Cards',
    material: 'card',
    palette: ['#185545', '#fff5db', '#e4be6f'],
    motif: 'cards',
    playing: [],
  },
  {
    id: 'yaniv',
    name: 'Yaniv',
    href: '/yaniv',
    ...printedBoxArt('yaniv'),
    world: 'Shrink your hand to seven points or less. Call Yaniv before your rival goes lower.',
    duration: '10–20 min',
    durationSpoken: '10 to 20 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Bluffing',
    genre: 'Cards',
    material: 'card',
    palette: ['#25437c', '#fff5db', '#fab077'],
    motif: 'cards',
    playing: [],
  },
  {
    id: 'alto',
    name: 'Alto',
    href: '/alto',
    ...printedBoxArt('alto'),
    world:
      'Build and refit your cargo ship, combine tools and trade routes, then turn your hauls into a thriving home base',
    duration: '20–35 min',
    durationSpoken: '20 to 35 minutes',
    players: [2, 6],
    mode: 'Competitive',
    kind: 'Engine builder',
    genre: 'Engine building',
    material: 'cloth',
    palette: ['#1d2550', '#f3eadb', '#f0a040'],
    motif: 'wind',
    playing: [],
  },
  {
    id: 'diner',
    name: 'Diner',
    href: '/diner',
    ...printedBoxArt('diner'),
    world:
      'Tow a diner car through one night of forks, bosses and upgrades, or serve together in free play',
    duration: '2–3 min / shift',
    durationSpoken: 'Up to three minutes per shift',
    players: [1, 4],
    mode: 'Co-op',
    kind: 'Serving rush',
    genre: 'Real-time diner',
    material: 'board',
    palette: ['#c8162f', '#fff4de', '#7fd6c2'],
    motif: 'cup',
    playing: [],
  },
  ...Object.values(realGames),
  standaloneLibraryGames.orin,
  standaloneLibraryGames.miro,
  standaloneLibraryGames.impostor,
];
export const playableGame = (id: string) =>
  libraryGames.find(
    (g) => g.id === id && (g.gameId || g.standaloneId || g.href),
  );
export const gameByLibraryId = (id: string) =>
  libraryGames.find((g) => g.id === id);

/**
 * The library has three shelves: quick games you can start on your own right
 * now, longer ones to settle into (runs, shifts and a factory you come back
 * to), and games made for a group of people. Bots fill any seats on the first
 * two. A game with a long mode (Arena's Quest) sits on both. A new game goes
 * in `quickOrder` or `longOrder`, or lands on With friends by being
 * human-only in player-policy.ts.
 */
export type LibrarySection = { id: string; title: string; games: string[] };
const available = (ids: string[]) =>
  ids.filter((id) => libraryGames.some((g) => g.id === id));
const quickOrder = [
  'arena',
  'rota',
  'durak',
  'yaniv',
  'wildgrove',
  'alto',
  'midnight',
  'undertow',
];
const longOrder = ['arena', 'rummy500', 'diner', 'folio', 'relic'];
export const quickGames = available(quickOrder).filter(
  (id) => !isHumanOnlyGame(id),
);
export const longGames = available(longOrder).filter(
  (id) => !isHumanOnlyGame(id),
);
export const withFriendsGames = available(['miro', 'impostor', 'orin']).filter(
  (id) => isHumanOnlyGame(id),
);
/** Every game you can start alone, once each. */
export const playNowGames = [...new Set([...quickGames, ...longGames])];
/** On the landing page: quick games, longer ones, then the games for a group. */
export const librarySections: LibrarySection[] = [
  { id: 'quick', title: 'Quick games', games: quickGames },
  { id: 'long', title: 'Stay a while', games: longGames },
  { id: 'friends', title: 'With friends', games: withFriendsGames },
];
/** At a table everyone is already together: the party games lead. */
export const tableSections: LibrarySection[] = [
  { id: 'party', title: 'Party', games: withFriendsGames },
  { id: 'games', title: 'Games', games: playNowGames },
];
/** The showcase leads with the games to show off first; the games for a
 * group close it (Trivia, Impostor, Know Me). */
export const showcaseGames = available([
  'arena',
  'rota',
  'wildgrove',
  'diner',
  'alto',
  'durak',
  'yaniv',
  'midnight',
  'undertow',
  'folio',
  'relic',
  'rummy500',
  'miro',
  'impostor',
  'orin',
]);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
export const playerRange = ([min, max]: [number, number]) =>
  min === max ? String(min) : `${min}–${max}`;
/** "1 player", "2–6 players": the count read aloud. */
export const playersSpoken = (players: [number, number]) =>
  `${playerRange(players)} ${players[1] === 1 ? 'player' : 'players'}`;
