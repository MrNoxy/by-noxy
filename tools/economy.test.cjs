const assert = require('node:assert/strict');
const fs = require('node:fs');
const bakery = require(
  fs.existsSync(__dirname + '/../dist/economy.js') ? '../dist/economy.js' : '../economy.js',
);
const { start, end, season, coins, owns, empty, apply, thresholds, prices } = bakery;
assert(!season(start - 1));
assert(season(start));
assert(season(end - 1));
assert(!season(end));
const device = 'a'.repeat(24);
let a = empty();
assert.equal(coins(a), 20);
for (let id = 6; id < 16; id++) {
  assert(!owns(null, id));
  assert(!owns(a, id));
  assert(!apply(a, { type: 'equip', id }));
  assert(!apply(a, { type: 'buy', id }));
}
for (let n = 1; n <= 30; n++) {
  const step = { type: 'earn', device, to: n, holiday: true };
  a = apply(a, step);
  assert.equal(coins(a), 20 + 5 * n);
  assert.equal(a.winter, n);
  assert(!apply(a, step));
  thresholds.forEach((v, i) => assert.equal(owns(a, 6 + i), n >= v));
}
for (let n = 31; n <= 100; n++) a = apply(a, { type: 'earn', device, to: n, holiday: false });
assert.equal(a.winter, 30);
assert.equal(coins(a), 520);
for (const [i, price] of prices.entries()) {
  const before = coins(a);
  const purchase = { type: 'buy', id: 10 + i };
  a = apply(a, purchase);
  assert.equal(coins(a), before - price);
  assert(!apply(a, purchase));
  a = apply(a, { type: 'equip', id: i + 10 });
  assert.equal(a.wear, i + 10);
}
assert.equal(coins(a), 30);
assert(owns(a, 9));
assert(!apply(a, { type: 'earn', device, to: 107, holiday: true }));
console.log('PASS event dates, unlocks, wallet, shop, receipts and post-event ownership.');
assert.deepEqual(bakery.selected(apply(a, { type: 'mix', ids: [9, 10] })), [9, 10]);
assert.deepEqual(bakery.selected(apply(a, { type: 'mix', ids: [2] })), [2]);
assert.deepEqual(bakery.selected(apply(a, { type: 'equip', id: -1 })), bakery.available(a));
for (const ids of [[1, 9], [0, 10], [-1], [], [16], ['1']])
  assert(!apply(null, { type: 'mix', ids }));
assert.deepEqual(bakery.selected({ mix: '0000000000110000' }), [0, 1, 2, 3, 4, 5]);
console.log('PASS mix selection and ownership.');
