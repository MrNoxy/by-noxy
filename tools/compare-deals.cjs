// Usage: node tools/compare-deals.cjs /path/to/your/v2.1/logic.js
// Run only with trusted game source. Each dealer receives the same board,
// history and combo. Simulated players prefer a clear and otherwise tend
// to pack pieces together, with noise to sample alternative moves.
const fs = require('fs');
const baseline = process.argv[2],
  current = fs.existsSync(__dirname + '/../dist/logic.js')
    ? __dirname + '/../dist/logic.js'
    : __dirname + '/../logic.js';
if (!baseline) throw Error('Provide the path to your v2.1 logic.js');
function load(f, seed) {
  const math = Object.create(Math);
  math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Function(
    'Math',
    fs.readFileSync(f, 'utf8') +
      ';return {deal,legal,resolve,SHAPES,large,boardMask,countBits,family,fresh,play,options}',
  )(math);
}
const old = load(baseline, 38702),
  boards = [];
let seed = 12315;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
while (boards.length < 2000) {
  const g = old.fresh(false);
  for (let i = 0; i < 60 && !g.over; i++) {
    const mask = old.boardMask(g);
    if (i && !(i % 3)) boards.push({ ...g, pieces: g.pieces.slice(), tray: [] });
    let best = -99,
      choice;
    for (const [index, opts] of old.options(g).entries())
      for (const m of opts) {
        const val =
          old.resolve(mask, m).count * 5 +
          (old.countBits(m.neighbors & mask) / m.rim) * 1.6 +
          rand();
        if (val > best) {
          best = val;
          choice = { index, m };
        }
      }
    old.play(g, choice.index, choice.m.x, choice.m.y);
  }
}
for (const f of [baseline, current]) {
  const lib = load(f, 17700);
  let count = 0,
    times = [],
    unique = new Set(),
    big = 0,
    repeat = 0,
    immediate = 0,
    possible = 0,
    multi = 0,
    all = 0,
    doublechoice = 0,
    awkward = 0,
    dup = 0,
    weak = 0,
    singles = 0;
  for (const board of boards.slice(0, 2000)) {
    const g = { ...board },
      mask = lib.boardMask(g);
    const t = performance.now();
    lib.deal(g);
    times.push(performance.now() - t);
    let clears = 0,
      max = 0,
      playable = 0;
    let seen = new Set(),
      families = new Set();
    for (const p of g.tray) {
      unique.add(p.id);
      big += lib.large(p.id);
      repeat += board.recent.slice(-3).includes(p.id);
      singles += p.id === 'single';
      dup += seen.has(p.id);
      seen.add(p.id);
      families.add(lib.family(p.id));
      const moves = lib.legal(mask, p.id),
        lines = Math.max(0, ...moves.map((m) => lib.resolve(mask, m).count));
      max = Math.max(max, lines);
      clears += lines > 0;
      playable += moves.length > 0;
      awkward += !lines && moves.length < 2;
    }
    weak += families.size === 1;
    possible += lib.SHAPES.some((s) =>
      lib.legal(mask, s.id).some((m) => lib.resolve(mask, m).count > 0),
    );
    immediate += max > 0;
    multi += max > 1;
    all += playable === 3;
    doublechoice += clears > 1;
    count++;
  }
  console.log(f, {
    count,
    possible,
    immediate,
    doublechoice,
    multi,
    all,
    awkward,
    big,
    repeat,
    unique: unique.size,
    singles,
    dup,
    weak,
    p95: times.sort((a, b) => a - b)[1900],
  });
}
