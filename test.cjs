const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const base = fs.existsSync(__dirname + '/dist/index.html') ? __dirname + '/dist/' : __dirname + '/';
const run =
  fs.readFileSync(base + 'logic.js', 'utf8') + '\n' + fs.readFileSync(base + 'art.js', 'utf8');
let seed = 12497742;
const math = Object.create(Math);
math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
vm.runInNewContext(run + '\n(' + test.toString() + ')()', { console, assert, Math: math });
function test() {
  assert.equal(SHAPES.length, 37);
  let aims = 0;
  for (const s of SHAPES)
    for (const m of s.moves)
      for (const [width, height] of [
        [284, 284],
        [371.5, 371.5],
        [588, 588],
        [411, 435],
      ])
        for (const gap of [0, 14, 24, 36]) {
          const rect = { left: 35.3, top: 92.8, width, height },
            cw = width / 8,
            ch = height / 8;
          for (const off of [-0.49, 0, 0.49]) {
            const px = rect.left + (m.x + s.w / 2 + off) * cw,
              py = rect.top + (m.y + (gap ? s.h : s.h / 2) - off) * ch + gap;
            const pos = aim(px, py, rect, s, gap);
            assert.equal(landing(pos, s, 0n), m);
            assert(Math.abs(pos.left + pos.width / 2 - px) < 1e-8);
            assert(Math.abs(pos.top + (gap ? pos.height + gap : pos.height / 2) - py) < 1e-8);
            aims++;
          }
        }
  // Reproduce the bottom edge of the iPad screenshot at half image resolution.
  const screen = { left: 552, top: 166, width: 411, height: 435 },
    bar = byId['bar-4-h'];
  const elbow = maskOf([48, 56, 57, 58]),
    target = bar.moves.find((m) => m.x === 3 && m.y === 7);
  for (const gap of [0, 14, 24, 36]) {
    const pos = aim(803, 584 + (gap ? 435 / 16 + gap : 0), screen, bar, gap);
    assert.equal(landing(pos, bar, elbow), target);
  }
  assert.equal(landing({ fx: 3, fy: 7.72 }, bar, elbow), target);
  assert.equal(landing({ fx: 3, fy: 7.95 }, bar, elbow), null);
  assert.equal(landing({ fx: 2.39, fy: 7 }, bar, elbow), target);
  assert.equal(landing({ fx: 2.04, fy: 7 }, bar, elbow).x, 2);
  assert.equal(landing({ fx: 3.54, fy: 7 }, bar, elbow, { x: 3, y: 7, valid: true }), target);
  assert.equal(landing({ fx: 3.6, fy: 7 }, bar, elbow, { x: 3, y: 7, valid: true }).x, 4);
  console.log(aims, 'pointer positions passed, plus bottom edge, collision and jitter checks.');
  let g = fresh(true);
  const snapshot = JSON.stringify(g);
  assert(!play(g, 1, 1, 1));
  assert(!play(g, 0, -1, 1));
  assert(!play(g, 2, 7, 7));
  assert.equal(JSON.stringify(g), snapshot);
  let out = play(g, 1, 3, 5);
  assert.equal(g.score, 130);
  assert.equal(g.power, 1);
  assert.equal(out.born.length, 3);
  assert.deepEqual(
    g.pieces.filter((p) => out.born.includes(p.uid)).map((p) => p.cells),
    [
      [24, 32],
      [38, 39],
      [54, 55],
    ],
  );
  assert.deepEqual(groups([7, 8, 9]), [[7], [8, 9]]);
  const testBoard = (cells) => ({
    ...fresh(true),
    pieces: cells.map((i, k) => ({ uid: k + 20, cells: [i], skin: 2 })),
    tray: [{ id: 'single', skin: 1 }, null, { id: 'square-3', skin: 0 }],
  });
  g = testBoard([...range(7).map((i) => i + 1), ...range(7).map((i) => (i + 1) * 8)]);
  g.power = 4;
  out = play(g, 0, 0, 0);
  assert.equal(out.count, 2);
  assert.equal(out.points, 2410);
  assert.equal(out.all, true);
  assert.equal(g.boost, 3);
  assert.equal(play(g, 2, 0, 0).points, 180);
  g = testBoard(range(64).filter((i) => (i + (i >> 3)) % 2));
  play(g, 0, 0, 0);
  assert(g.over);
  assert(revive(g));
  assert(!g.over);
  g.over = true;
  assert(!revive(g));
  for (let n = 1; n <= 4; n++) {
    const game = testBoard(
      range(n * 8)
        .filter((i) => i % 8 !== 0)
        .concat([63]),
    );
    game.tray[0].id = n === 1 ? 'single' : 'bar-' + n + '-v';
    const result = play(game, 0, 0, 0);
    assert.equal(result.count, n);
    assert.equal(result.points, 10 * n + 100 * n * n);
  }
  // A full first row over a checkerboard leaves no room for a large
  // square. Test both a blocked leftover and a completely exhausted tray.
  for (const rotate of [false, true]) {
    const cells = range(64)
      .filter((i) => i > 0 && (i < 8 || (i + (i >> 3)) % 2 === 1))
      .map((i) => (rotate ? (i % 8) * 8 + (i >> 3) : i));
    for (const exhausted of [true, false]) {
      for (const colors of [[4], [9, 10], [3, 4, 8]]) {
        const run = testBoard(cells);
        if (exhausted) run.tray[2] = null;
        run.used = true;
        const result = play(run, 0, 0, 0, colors);
        assert.equal(result.count, 1);
        assert(result.refill && !run.over && hasMove(run) && run.used);
        assert(run.tray.every((p) => p && colors.includes(p.skin)));
      }
    }
    const playable = testBoard(cells);
    playable.tray[2].id = 'single';
    assert(!play(playable, 0, 0, 0).refill);
    assert(!playable.used && !playable.over);
    assert.equal(playable.tray[2].id, 'single');
  }
  console.log('PASS last-piece and blocked-leftover clears, playable leftovers, short palettes.');
  let fragments = 0;
  for (const s of SHAPES) {
    const cells = at(s.id, 0, 0);
    for (const skin of range(skins.length)) {
      const art = sprite(cells, skin);
      assert(!/NaN|undefined|Infinity/.test(art));
      assert.equal(groups(cells).length, 1);
      for (let cut = 1; cut < 1 << (s.w + s.h); cut++) {
        const rest = cells.filter((i) => !(cut & (1 << i % 8)) && !(cut & (1 << (s.w + (i >> 3)))));
        const parts = groups(rest);
        assert.equal(parts.flat().length, rest.length);
        for (const part of parts) {
          fragments++;
          assert(!/NaN|undefined/.test(sprite(part, skin)));
        }
      }
    }
  }
  let count = 0;
  for (let j = 0; j < 20; j++) {
    g = fresh();
    for (let n = 0; n < 50; n++) {
      const route = deal(g);
      for (const step of route) {
        const mask = boardMask(g),
          m = byId[g.tray[step.index].id].moves.find((m) => m.x === step.x && m.y === step.y);
        assert(!(mask & m.mask));
        const full = m.mask | mask;
        const complete = lines.filter((line) => line.every((i) => bits[i] & full));
        const out = play(g, step.index, step.x, step.y);
        assert(out);
        assert(!g.over);
        assert.equal(out.count, complete.length);
        assert.equal(boardMask(g), full & ~maskOf(complete.flat()));
        assert(g.pieces.every((p) => groups(p.cells).length === 1));
        count++;
      }
    }
  }
  console.log(
    'Passed',
    SHAPES.length,
    'shapes x',
    skins.length,
    'skins,',
    fragments,
    'cut fragments and',
    count,
    'planned moves. Score, simultaneous clears, bounds, boost, game over and revive passed.',
  );
}
