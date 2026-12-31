import type { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import {
  MAX_SEATS,
  bot,
  create,
  play,
  view,
  type State,
  type Kind,
} from '../lib/games/classics/engine.ts';
import type { ClassicRoomView } from '../lib/games/classics/room.ts';
import { check, token, type Identity } from './auth.ts';
import { nextHostOf, type StoredTable, type Tables } from './tables.ts';

type Room = {
  leader: number;
  game: State;
  revision: number;
  botAt?: number;
};

/** A table keeps one current card match. Only its seated players
 * may open it, and an abandoned room URL cannot revive an old deal. */
export class ClassicRooms {
  private db: DatabaseSync;
  private tables: Tables;
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private botMs: number;
  private stopped = false;
  constructor(db: DatabaseSync, tables: Tables, botMs = 850) {
    this.botMs = botMs;
    this.db = db;
    this.tables = tables;
    db.exec(`CREATE TABLE IF NOT EXISTS classic_rooms (
      token TEXT PRIMARY KEY,
      table_token TEXT UNIQUE NOT NULL REFERENCES tables(token) ON DELETE CASCADE,
      state TEXT NOT NULL
    )`);
    // A restart can happen between any two bot plays, including midway
    // through a meld. Continue at the saved deadline without a browser open.
    const pending = db
      .prepare(`SELECT token,json_extract(state,'$.botAt') AS due
      FROM classic_rooms WHERE json_extract(state,'$.botAt') IS NOT NULL`)
      .all() as { token: string; due: number }[];
    for (const { token, due } of pending) this.schedule(token, due);
  }

  close() {
    this.stopped = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private schedule(room: string, due: number) {
    if (this.stopped || this.timers.has(room)) return;
    const timer = setTimeout(
      () => {
        this.timers.delete(room);
        try {
          this.advanceBot(room, due);
        } catch (error) {
          // A failed background write must not bring down other matches.
          // The persisted deadline lets the next room read retry the turn.
          console.error('Card game bot could not finish its move', error);
        }
      },
      Math.max(0, due - Date.now()),
    );
    timer.unref();
    this.timers.set(room, timer);
  }

  private advanceBot(room: string, due: number) {
    const row = this.read(room);
    if (!row) return;
    const { r, t } = row;
    if (
      t.status === 'closed' ||
      t.handoff?.url !== '/classics/' + room ||
      !t.handoff.seated
    )
      return;
    if (
      r.botAt !== due ||
      r.game.roundOver ||
      r.game.turn < t.handoff.seated.length
    )
      return;
    r.game = play(r.game, bot(r.game));
    r.revision++;
    this.save(room, t.token, r, t.handoff.seated.length);
  }

  private read(room: string) {
    const row = this.db
      .prepare('SELECT table_token,state FROM classic_rooms WHERE token=?')
      .get(room) as { table_token: string; state: string } | undefined;
    if (!row) return;
    return {
      r: JSON.parse(row.state) as Room,
      t: this.tables.get(row.table_token),
    };
  }

  private save(room: string, table: string, r: Room, humans: number) {
    // Bots only play their cards. Next is always a human decision.
    r.botAt =
      !r.game.roundOver && r.game.winner === null && r.game.turn >= humans
        ? Date.now() + this.botMs
        : undefined;
    this.db
      .prepare('INSERT OR REPLACE INTO classic_rooms VALUES (?,?,?)')
      .run(room, table, JSON.stringify(r));
    if (r.botAt !== undefined) this.schedule(room, r.botAt);
  }

  launch(
    t: StoredTable,
    kind: Kind,
    seats: unknown = Math.max(2, t.members.length),
  ) {
    const humans = t.members.length;
    check(
      humans >= 1 &&
        typeof seats === 'number' &&
        Number.isInteger(seats) &&
        seats >= Math.max(2, humans) &&
        seats <= MAX_SEATS,
      409,
      `Choose 2 to ${MAX_SEATS} seats with room for everyone.`,
    );
    const room = token();
    const state: Room = {
      leader: t.members.findIndex((m) => m.id === nextHostOf(t)),
      // Names and seat identities stay in the table, including on account deletion.
      game: create(
        kind,
        Array.from({ length: seats }, (_, i) =>
          i < humans ? '' : 'Bot ' + (i - humans + 1),
        ),
      ),
      revision: 0,
    };
    this.save(room, t.token, state, humans);
    return room;
  }

  access(
    room: string,
    who: Identity | null,
    input?: Record<string, unknown>,
  ): ClassicRoomView {
    check(who, 401, 'Enter your name to join.');
    const row = this.read(room);
    check(row, 404, 'This match could not be found.');
    const { r, t } = row;
    const seats = t.handoff?.seated ?? [];
    const seat = seats.indexOf(who.id);
    check(
      t.status !== 'closed' && t.handoff?.url === '/classics/' + room,
      410,
      'This match has ended.',
    );
    check(
      seat >= 0 && t.members.some((m) => m.id === who.id),
      403,
      'Only the players can open this match.',
    );
    if (r.botAt !== undefined) this.schedule(room, r.botAt);
    const leader = seats[r.leader] ?? t.owner;
    const host =
      leader === who.id ||
      !seats.includes(leader) ||
      !this.tables.connected(t.token, leader);
    function projection() {
      const game = view(r.game, seat);
      game.names = game.names.map((name, i) =>
        i >= seats.length
          ? name
          : (t.members.find((m) => m.id === seats[i])?.name ?? 'Away'),
      );
      if (game.roundOver && game.winner === null) {
        game.turn = host ? seat : seats.indexOf(leader);
        game.moves = host ? [{ type: 'next' }] : [];
      }
      return {
        game,
        seat,
        host,
        seats: game.names.map((_, i) => seats[i] ?? null),
        revision: r.revision,
      };
    }
    if (input) {
      check(input.revision === r.revision, 409, 'That turn has ended.');
      check(
        r.game.roundOver ? host : seat === r.game.turn,
        403,
        'Wait for your turn.',
      );
      const move = projection().game.moves.find((m) =>
        isDeepStrictEqual(m, input.move),
      );
      check(move, 409, 'That move no longer fits.');
      r.game = play(r.game, move);
      r.revision++;
      this.save(room, t.token, r, seats.length);
    }
    return projection();
  }
}
