import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { ClassicRooms } from '../server/classics.ts';
import { openDatabase } from '../server/database.ts';
import { Tables } from '../server/tables.ts';
import { makeServer } from '../server/index.ts';

async function table(t) {
  const origin = 'http://localhost:3017';
  const app = await makeServer({ database: ':memory:', bots: false, origin });
  const controller = new AbortController();
  t.after(async () => {
    controller.abort();
    await app.close();
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + app.server.address().port;
  function client() {
    let cookie = '';
    return async (path, input, status = 200) => {
      const stream = path.endsWith('/events');
      const res = await fetch(base + path, {
        method: input ? 'POST' : 'GET',
        headers: {
          Origin: origin,
          Cookie: cookie,
          ...(input && { 'Content-Type': 'application/json' }),
        },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      if (stream) {
        assert.equal(res.status, 200);
        return res.body.getReader().read();
      }
      const data = await res.json();
      assert.equal(res.status, status, JSON.stringify(data));
      return data;
    };
  }
  const host = client(),
    guest = client(),
    stranger = client();
  await host('/api/auth/signup', {
    name: 'Host',
    email: 'host@example.com',
    password: 'test-password-123',
  });
  const path = '/api/tables/' + (await host('/api/tables', {}, 201)).token;
  const duel = await host(path + '/launch', { kind: 'durak' });
  assert.deepEqual((await host('/api' + duel.url)).game.names, [
    'Host',
    'Bot 1',
  ]);
  const guestId = (await guest(path + '/join', { name: 'Guest' })).viewerId;
  await Promise.all([host(path + '/events'), guest(path + '/events')]);
  const command = async (send, action) => {
    const { revision, matchId } = await send(path);
    return send(path + '/commands', {
      revision,
      matchId,
      action,
      requestId: randomUUID(),
    });
  };
  return { host, guest, guestId, path, command, stranger, db: app.db, client };
}

for (const kind of ['durak', 'rummy500', 'yaniv']) {
  await test(
    kind + ': table handoff, private hands, atomic and turn-checked moves',
    async (t) => {
      const { host, guest, guestId, path, command, stranger } = await table(t);
      const voted = await command(guest, { type: 'vote', gameId: kind });
      assert.deepEqual(voted.votes[kind], [guestId]);
      await guest(path + '/launch', { kind }, 403);
      const { url } = await host(path + '/launch', { kind });
      assert.match(url, /^\/classics\/[A-Za-z0-9_-]{32}$/);
      assert.equal((await guest(path)).handoff.kind, kind);
      const room = '/api' + url;
      const people = [host, guest];
      const views = await Promise.all(people.map((send) => send(room)));
      for (const [seat, v] of views.entries()) {
        assert.equal(v.seat, seat);
        assert.equal(v.host, seat === 0);
        assert.equal(v.game.kind, kind);
        assert.deepEqual(v.game.names, ['Host', 'Guest']);
        assert.equal(typeof v.game.stock, 'number');
        assert.ok(v.game.hands[seat].every((c) => c >= 0));
        assert.ok(v.game.hands[1 - seat].every((c) => c === -1));
        assert.equal(v.game.moves.length > 0, seat === v.game.turn);
      }
      await stranger(room, undefined, 401);
      assert.equal(
        (await stranger(path + '/join', { name: 'Late' })).handoff,
        null,
      );
      await stranger(room, undefined, 403);
      await host(path + '/launch', { kind, seats: 2 }, 409);
      const turn = views[0].game.turn;
      const action = room + '/commands';
      const current = people[turn];
      const input = { revision: 0, move: views[turn].game.moves[0] };
      await stranger(action, input, 403);
      await people[1 - turn](action, input, 403);
      await current(action, { revision: 0, move: { type: 'next' } }, 409);
      const after = await current(action, input);
      assert.equal(after.revision, 1);
      await current(action, input, 409);
      assert.deepEqual(await current(room), after);
      await command(host, { type: 'abandon' });
      await guest(room, undefined, 410);
    },
  );
}

await test('the nominated leader advances both players, then hands the lead back', async (t) => {
  const { host, guest, guestId, path, command, db } = await table(t);
  await command(host, { type: 'host', memberId: guestId });
  const { url } = await host(path + '/launch', { kind: 'yaniv' });
  const room = '/api' + url;
  const token = url.split('/').at(-1);
  const saved = JSON.parse(
    db.prepare('SELECT state FROM classic_rooms WHERE token=?').get(token)
      .state,
  );
  Object.assign(saved.game, {
    turn: 0,
    roundOver: true,
    phase: 'end',
    lead: 1,
  });
  db.prepare('UPDATE classic_rooms SET state=? WHERE token=?').run(
    JSON.stringify(saved),
    token,
  );
  const input = { revision: 0, move: { type: 'next' } };
  assert.deepEqual((await host(room)).game.moves, []);
  assert.deepEqual((await guest(room)).game.moves, [input.move]);
  await host(room + '/commands', input, 403);
  const advanced = await guest(room + '/commands', input);
  assert.equal(advanced.game.round, 2);
  assert.equal(advanced.game.turn, 1);
  assert.equal(advanced.game.roundOver, false);
  await command(host, { type: 'abandon' });
  const next = await host(path + '/launch', { kind: 'yaniv' });
  assert.equal((await host('/api' + next.url)).host, true);
  await guest(room, undefined, 404);
  await command(host, { type: 'owner', memberId: guestId });
  assert.equal((await host('/api' + next.url)).host, false);
  assert.equal((await guest('/api' + next.url)).host, true);
});

await test('every human plays and bots fill only empty seats up to six', async (t) => {
  const { host, guest, path, client } = await table(t);
  const third = client();
  await third(path + '/join', { name: 'Third' });
  await third(path + '/events');
  for (const seats of [0, 1, 2, 3.5, 7, '6', null])
    await host(path + '/launch', { kind: 'durak', seats }, 409);
  const three = await host(path + '/launch', { kind: 'yaniv' });
  assert.deepEqual((await third('/api' + three.url)).game.names, [
    'Host',
    'Guest',
    'Third',
  ]);
  for (const kind of ['durak', 'rummy500', 'yaniv']) {
    const { url } = await host(path + '/launch', { kind, seats: 6 });
    for (const [seat, actor] of [host, guest, third].entries()) {
      const v = await actor('/api' + url);
      assert.equal(v.seat, seat);
      assert.deepEqual(v.game.names, [
        'Host',
        'Guest',
        'Third',
        'Bot 1',
        'Bot 2',
        'Bot 3',
      ]);
      assert.equal(v.game.hands.length, 6);
      assert.equal(v.seats.length, 6);
      assert.ok(v.seats.slice(0, 3).every((id) => typeof id === 'string'));
      assert.deepEqual(v.seats.slice(3), [null, null, null]);
      for (const [i, h] of v.game.hands.entries())
        assert.ok(h.every((c) => (i === seat ? c >= 0 : c === -1)));
      if (v.game.turn !== seat) assert.deepEqual(v.game.moves, []);
    }
  }
});

await test('a restarted room completes consecutive bot turns and stops for the human', async (t) => {
  const db = openDatabase(':memory:');
  db.prepare('INSERT INTO users VALUES (?,?,?,?)').run(
    'host',
    'host@example.com',
    'Host',
    'unused',
  );
  const tables = new Tables(db, () => true);
  const host = { id: 'host', name: 'Host', userId: 'host' };
  const table = tables.create(host);
  let rooms = new ClassicRooms(db, tables, 10);
  t.after(() => {
    rooms.close();
    db.close();
  });
  const room = rooms.launch(table, 'yaniv', 6);
  tables.handOff(table.token, { kind: 'yaniv', url: '/classics/' + room });
  const saved = () =>
    JSON.parse(
      db.prepare('SELECT state FROM classic_rooms WHERE token=?').get(room)
        .state,
    );
  const s = saved();
  // Give every player a full starting hand, and have the host move first.
  s.game.turn = 0;
  const deck = Array.from({ length: 52 }, (_, i) => i);
  s.game.hands = s.game.names.map(() => deck.splice(0, 5));
  s.game.discard = [deck.pop()];
  s.game.stock = deck;
  delete s.botAt;
  rooms.close();
  db.prepare('UPDATE classic_rooms SET state=? WHERE token=?').run(
    JSON.stringify(s),
    room,
  );
  rooms = new ClassicRooms(db, tables, 10);
  const drop = rooms
    .access(room, host)
    .game.moves.find((m) => m.type === 'drop');
  rooms.access(room, host, { revision: 0, move: drop });
  rooms.access(room, host, { revision: 1, move: { type: 'draw' } });
  assert.equal(saved().game.turn, 1);
  assert.ok(saved().botAt);
  rooms.close();
  rooms = new ClassicRooms(db, tables, 1);
  assert.throws(() => rooms.access(room, host, { revision: 2, move: drop }), {
    status: 403,
  });
  for (let i = 0; i < 100 && saved().game.turn !== 0; i++) await delay(10);
  const after = rooms.access(room, host);
  assert.equal(after.game.turn, 0);
  assert.equal(after.revision, 12);
  assert.equal(saved().botAt, undefined);
  assert.ok(after.game.moves.some((m) => m.type === 'drop'));
  await delay(15);
  assert.equal(saved().revision, 12);
});
