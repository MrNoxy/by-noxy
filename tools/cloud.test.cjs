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
async function run() {
  const suffix = Date.now(),
    a = 'first' + suffix + '@example.com',
    b = 'second' + suffix + '@example.com';
  const password = 'local-test-' + suffix;
  const ranking = query(ref(db, base), orderByChild('score'), limitToLast(50));
  const denied = async (promise) => assert.rejects(promise, /permission[ _]denied/i);
  await denied(get(ranking));
  const first = await service.register(a, password, 'Maple');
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
