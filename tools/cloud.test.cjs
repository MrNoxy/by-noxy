// Only connects to local emulators. Never uses the production config.
const assert = require('node:assert/strict');
const { connectAuthEmulator } = require('firebase/auth');
const {
  connectDatabaseEmulator,
  set,
  ref,
  get,
  query,
  limitToLast,
  orderByChild,
} = require('firebase/database');
const { connect } = require('./cloud.cjs');
const projectId = 'demo-purrfect';
let db;
const service = connect(
  { projectId, apiKey: 'demo', databaseURL: 'https://demo-purrfect-default-rtdb.firebaseio.com' },
  (auth, database) => {
    db = database;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  },
);
const base = 'purrfectV2/scores',
  path = (uid) => ref(db, base + '/' + uid);
const timeout = setTimeout(() => {
  console.error('Timeout');
  process.exit(1);
}, 30000);
const bakery = require(
  require('node:fs').existsSync(__dirname + '/../dist/economy.js')
    ? '../dist/economy.js'
    : '../economy.js',
);
const shop = (uid) => ref(db, 'purrfectV2/bakeries/' + uid);
async function run() {
  const suffix = Date.now(),
    a = 'first' + suffix + '@example.com',
    b = 'second' + suffix + '@example.com';
  const password = 'local-test-' + suffix;
  const ranking = query(ref(db, base), orderByChild('score'), limitToLast(50));
  const denied = async (promise) => assert.rejects(promise, /permission[ _]denied/i);
  await denied(get(ranking));
  await denied(get(shop('guest')));
  await denied(set(shop('guest'), bakery.empty()));
  const first = await service.register(a, password, 'Maple');
  const u = first.uid;
  let unwatch;
  await new Promise((ok, fail) => {
    unwatch = service.watchBakery(first.uid, ok, fail);
  });
  const act = async (action) => service.transact(u, (old) => bakery.apply(old, action));
  const balance = async () => (await get(shop(u))).val();
  const season = bakery.season(Date.now());
  await denied(set(shop(u), { ...bakery.empty(), lines: 50 }));
  await denied(set(shop(u), { ...bakery.empty(), b10: 1 }));
  await denied(set(shop(u), { ...bakery.empty(), wear: 9 }));
  await denied(set(shop(u), { ...bakery.empty(), wear: 11 }));
  const device = 'a'.repeat(24);
  const earn = (to, source = device) => act({ type: 'earn', device: source, to, holiday: season });
  await earn(3);
  assert.equal(bakery.coins(await balance()), 35);
  assert.equal((await earn(3)).committed, false);
  assert.equal(bakery.owns(await balance(), 6), season);
  await Promise.all([act({ type: 'buy', id: 10 }), act({ type: 'buy', id: 10 })]);
  assert.equal(bakery.coins(await balance()), 0);
  assert.equal((await act({ type: 'buy', id: 11 })).committed, false);
  await act({ type: 'equip', id: 10 });
  const save = await balance();
  assert.equal(save.wear, 10);
  for (const bad of [
    { wear: 9 },
    { wear: 22 },
    { wear: -2 },
    { extra: 1 },
    { b10: 0, wear: -1 },
    { b11: 1 },
    { winter: 30 },
    { lines: 0 },
    { lines: 13, paid: { [device]: 13 } },
  ])
    await denied(set(shop(u), { ...save, ...bad }));
  await denied(set(shop(u), null));
  await Promise.all([earn(6), earn(6, 'b'.repeat(24))]);
  for (let n = 12; n <= 24; n += 6) await earn(n);
  assert.equal((await balance()).lines, 30);
  if (season) {
    await act({ type: 'equip', id: 9 });
    assert.equal((await balance()).wear, 9);
  }
  await denied(set(shop(u), { ...(await balance()), wear: -1, mix: '0000000000010000' }));
  await denied(set(shop(u), { ...(await balance()), wear: -1, mix: '0'.repeat(16) }));
  await denied(set(shop(u), { ...(await balance()), wear: -1, mix: '11' }));
  const mix = [1, 10, ...(season ? [9] : [])];
  assert((await act({ type: 'mix', ids: mix })).committed);
  assert.deepEqual(
    bakery.selected(await balance()),
    mix.sort((a, b) => a - b),
  );
  unwatch();
  await service.record(first.uid, 'Maple', 130);
  await service.record(first.uid, 'Maple', 50);
  assert.equal((await get(path(first.uid))).val().score, 130);
  for (const bad of [
    { name: 'no', score: 200 },
    { name: 'Maple', score: 10 },
    { name: 'Maple', score: 212 },
    { name: 'Maple', score: 200, email: a },
    null,
  ]) {
    await denied(set(path(first.uid), bad));
  }
  await service.logout();
  const second = await service.register(b, password, 'Cookie');
  await service.record(second.uid, 'Cookie', 810);
  await denied(get(shop(first.uid)));
  await denied(set(shop(first.uid), bakery.empty()));
  assert.equal(await get(shop(second.uid)).then((s) => s.val()), null);
  await denied(get(path(first.uid)));
  await denied(set(path(first.uid), { name: 'Maple', score: 900 }));
  await denied(get(ref(db, base)));
  await denied(get(query(ref(db, base), orderByChild('score'), limitToLast(51))));
  const rows = await new Promise((ok, fail) => {
    const off = service.leaderboard((r) => {
      off();
      ok(r);
    }, fail);
  });
  assert(rows.findIndex((r) => r.uid === second.uid) >= 0);
  assert(rows.findIndex((r) => r.uid === second.uid) < rows.findIndex((r) => r.uid === first.uid));
  await service.logout();
  await service.login(a, password);
  assert.equal(service.current().uid, first.uid);
  assert.deepEqual(bakery.selected(await balance()), mix);
  await new Promise((ok, fail) => {
    unwatch = service.watchBakery(u, ok, fail);
  });
  await act({ type: 'equip', id: season ? 9 : 10 });
  assert.equal((await balance()).mix, undefined);
  assert.equal((await balance()).wear, season ? 9 : 10);
  assert.equal(bakery.coins(await balance()), 135);
  unwatch();
  console.log(
    'PASS account rewards, isolated inventory, duplicate protection, spending, equipment, and concurrent counters. Event active:',
    season,
  );
  await service.rename('Mint');
  await service.record(first.uid, 'Mint', 0);
  assert.deepEqual((await get(path(first.uid))).val(), { name: 'Mint', score: 130 });
  await service.reset(a);
  await service.logout();
  console.log(
    'PASS signup, login, reset request, signout, leaderboard order, best-score retention, rename, read/write isolation, filters and schema.',
  );
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
