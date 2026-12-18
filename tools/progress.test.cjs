const assert = require('node:assert/strict');
const fs = require('node:fs');
const progress = require(
  fs.existsSync(__dirname + '/../dist/progress.js') ? '../dist/progress.js' : '../progress.js',
);
const run = {
  game: {
    score: 3210,
    lines: 8,
    credited: 8,
    pieces: [{ uid: 1, cells: [0, 1] }],
    tray: [null, null, { id: 'single' }],
  },
  undo: '{"score":3000,"credited":8}',
  best: 4000,
  ledger: { device: 'abc', total: 11, pending: [{ to: 11 }] },
};
for (const fail of [0, 1, 2, 3]) {
  const store = new Map();
  const read = (k) => structuredClone(store.get(k));
  let n = 0;
  const write = (k, v) => {
    if (++n === fail) return false;
    store.set(k, structuredClone(v));
    return true;
  };
  store.set('v3-guest', run);
  assert(!progress.claim(read, write, 'wrong', 'stale'));
  if (!progress.claim(read, write, 'first', 'abc')) {
    assert.equal(fail, 1);
    assert.deepEqual(read('v3-guest'), run);
    assert(progress.claim(read, write, 'first', 'abc'));
  }
  assert(!progress.claim(read, write, 'second', 'abc'));
  assert(progress.finish(read, write));
  const owned = read('v3-first');
  assert.deepEqual(owned.game, run.game);
  assert.equal(owned.undo, run.undo);
  assert.equal(owned.best, 4000);
  assert(!owned.ledger);
  assert(!progress.save(read, write, 'guest', run));
  const empty = { game: { score: 0, pieces: [] }, best: 0, ledger: { device: 'next' } };
  assert(progress.save(read, write, 'guest', empty));
  assert(!progress.save(read, write, 'guest', run));
  assert(!progress.claim(read, write, 'second', 'next'));
  assert(!read('v3-second'));
  const next = { ...empty, best: 120, game: { ...empty.game, score: 120 } };
  assert(progress.save(read, write, 'guest', next));
  assert(!progress.claim(read, write, 'first', 'next'));
  assert(progress.claim(read, write, 'second', 'next'));
  assert.equal(read('v3-second').best, 120);
  assert.deepEqual(read('v3-first'), owned);
}
console.log(
  'PASS interrupted handoffs, stale saves, guest reset, second signup and receipt isolation.',
);
