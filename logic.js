const SHAPES = [];
function add(id, name, rows) {
  const cells = [];
  rows.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (v === '1') cells.push([x, y]);
    }),
  );
  SHAPES.push({ id, name, cells, w: rows[0].length, h: rows.length });
}
function rotations(prefix, name, rows) {
  let a = rows.map((r) => [...r]);
  for (let n = 0; n < 4; n++) {
    add(
      `${prefix}-${n * 90}`,
      `${name} · ${n * 90}°`,
      a.map((r) => r.join('')),
    );
    a = a[0].map((_, i) => a.map((r) => r[i]).reverse());
  }
}
add('single', 'Single', ['1']);
for (let n = 2; n <= 5; n++) {
  add(`bar-${n}-h`, `${n} in a row`, ['1'.repeat(n)]);
  add(`bar-${n}-v`, `${n} upright`, Array(n).fill('1'));
}
add('square-2', 'Little square', ['11', '11']);
add('square-3', 'Big square', ['111', '111', '111']);
add('rectangle-h', 'Wide rectangle', ['111', '111']);
add('rectangle-v', 'Tall rectangle', ['11', '11', '11']);
rotations('corner-3', 'Little corner', ['10', '11']);
rotations('l-4', 'L piece', ['10', '10', '11']);
rotations('j-4', 'J piece', ['01', '01', '11']);
rotations('t-4', 'T piece', ['111', '010']);
add('s-h', 'S horizontal', ['011', '110']);
add('s-v', 'S vertical', ['10', '11', '01']);
add('z-h', 'Z horizontal', ['110', '011']);
add('z-v', 'Z vertical', ['01', '11', '10']);
rotations('corner-5', 'Big corner', ['100', '100', '111']);
const byId = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

// A live piece owns a set of absolute indices. Always split by edge connectivity,
// never by display orientation. Adjacent cats retain independent identities.
const skins = [
  'Tabby',
  'Strawberry',
  'Pancake',
  'Matcha',
  'Blueberry',
  'Cinnamon',
  'Ginger Snap',
  'Holly Berry',
  'Frost Queen',
  'Santa Paws',
  'Peppermint',
  'Hot Cocoa',
  'Moonbeam',
  'Honey Bee',
  'Sakura',
  'Snowberry',
];
function groups(squares) {
  const left = new Set(squares),
    result = [];
  while (left.size) {
    const first = left.values().next().value,
      run = [first];
    left.delete(first);
    for (const i of run)
      for (const n of [i - 8, i + 8, i % 8 ? i - 1 : -1, i % 8 === 7 ? -1 : i + 1]) {
        if (left.delete(n)) run.push(n);
      }
    result.push(run.sort((a, b) => a - b));
  }
  return result;
}
const range = (n) => Array.from({ length: n }, (_, i) => i);
const lines = [
  ...range(8).map((y) => range(8).map((x) => 8 * y + x)),
  ...range(8).map((x) => range(8).map((y) => 8 * y + x)),
];
const maskOf = (indices) => indices.reduce((v, i) => v | (1n << BigInt(i)), 0n);
const lineMasks = lines.map(maskOf);
const bits = range(64).map((i) => 1n << BigInt(i));
function at(id, x, y) {
  return byId[id].cells.map(([a, b]) => (y + b) * 8 + x + a);
}
for (const s of SHAPES) {
  s.moves = [];
  s.perimeter = 2 * (s.w + s.h);
  for (let y = 0; y <= 8 - s.h; y++)
    for (let x = 0; x <= 8 - s.w; x++) {
      const cells = at(s.id, x, y),
        mask = maskOf(cells);
      s.moves.push({ x, y, cells, mask, tests: lineMasks.filter((m) => m & mask) });
    }
}
const boardMask = (g) => maskOf(g.pieces.flatMap((p) => p.cells));
function legal(mask, id) {
  return byId[id].moves.filter((m) => !(m.mask & mask));
}
function resolve(board, move) {
  const full = board | move.mask;
  let cut = 0n,
    count = 0;
  for (const m of move.tests)
    if ((full & m) === m) {
      cut |= m;
      count++;
    }
  return { board: full & ~cut, cut, count };
}
function options(g) {
  const board = boardMask(g);
  return g.tray.map((p) => (p ? legal(board, p.id) : []));
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function hasMove(g) {
  return options(g).some((a) => a.length > 0);
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Sample a shape first, then a fitting position. Otherwise plentiful moves
// make the same small pieces overwhelmingly likely on crowded boards.
function family(id) {
  if (id.startsWith('bar')) return 'bar';
  if (/^[lj]-/.test(id)) return 'elbow';
  if (id.startsWith('corner')) return id.slice(0, 8);
  if (id.startsWith('rectangle')) return 'rectangle';
  if (/^[sz]-/.test(id)) return 'zig';
  if (id.startsWith('t-')) return 'tee';
  return id;
}
const large = (id) => id === 'square-3' || id.startsWith('rectangle');
function countBits(m) {
  let n = 0;
  while (m) {
    m &= m - 1n;
    n++;
  }
  return n;
}
for (const s of SHAPES)
  for (const m of s.moves) {
    const around = new Set();
    for (const c of m.cells)
      for (const v of [c - 8, c + 8, c % 8 ? c - 1 : -1, c % 8 < 7 ? c + 1 : -1]) {
        if (v >= 0 && v < 64 && !(m.mask & bits[v])) around.add(v);
      }
    m.neighbors = maskOf([...around]);
    m.rim = around.size;
  }
function chooseWeight(arr) {
  let r = Math.random() * arr.reduce((sum, c) => sum + c.weight, 0);
  for (const c of arr) if ((r -= c.weight) < 0) return c;
  return arr.at(-1);
}
// Look for visible gaps and several usable first moves. Also simulate an order
// through the whole tray so that a suggested combination has a legal solution.
function inspectFits(mask, s) {
  let best = -1,
    winner,
    count = 0,
    clears = 0,
    options = 0;
  for (const m of s.moves) {
    if (m.mask & mask) continue;
    options++;
    const out = resolve(mask, m);
    if (out.count) clears++;
    count = Math.max(count, out.count);
    // Edges act as neighbors. Favor filling a pocket over jutting into open space.
    const empty = m.rim - countBits(mask & m.neighbors);
    const fit = 1 - empty / s.perimeter;
    const value = 5 * out.count + 3 * fit + Math.random() * 0.58;
    if (value > best) {
      best = value;
      winner = { m, out, fit };
    }
  }
  return winner && { ...winner, count, clears, options };
}
function deal(g, theme = -1) {
  const start = boardMask(g),
    rescue = g.rescue > 0,
    opening = (g.deals || 0) < 5;
  const history = g.recent || [],
    colors = shuffle(Array.isArray(theme) ? theme.slice() : range(6)),
    route = [],
    tray = [];
  const visible = new Map(SHAPES.map((s) => [s.id, inspectFits(start, s)]));
  const openSquares = visible.get('square-2')?.options ?? 0;
  const tight = openSquares <= 3 || countBits(start) >= 34;
  const leanIn = rescue || tight || opening || g.miss >= 2 || (g.combo && g.miss);
  const favorClear = Math.random() < (rescue ? 1 : leanIn ? 0.94 : 0.76);
  let mask = start,
    offered = 0;
  for (let slot = 0; slot < 3; slot++) {
    const candidates = [];
    for (const s of SHAPES) {
      const id = s.id,
        f = family(id),
        now = visible.get(id);
      const plan = mask === start ? now : inspectFits(mask, s);
      if (!plan) continue;
      let weight = large(id)
        ? id === 'square-3'
          ? 3.25
          : 2.45
        : id === 'single'
          ? 0.26
          : id === 'square-2'
            ? 1.7
            : f === 'bar'
              ? 1.18
              : 1;
      if (history.slice(-3).includes(id)) weight *= 0.055;
      else if (history.includes(id)) weight *= 0.46;
      weight /= 1 + 0.21 * history.filter((h) => family(h) === f).length;
      if (tray.some((p) => family(p.id) === f)) weight *= 0.22;
      if (large(id) && tray.some((p) => large(p.id))) weight *= 0.24;
      // Preserve alternate orders. A hard-to-place cat is welcome when
      // it actually clears a line. Otherwise prefer several landing spots.
      if (now) {
        if (now.count) weight *= (offered ? 1.85 : 3.2) + 0.55 * Math.min(now.clears, 4);
        else weight *= [0, 0.16, 0.53, 0.85][now.options] ?? 1;
        weight *= 1 + 1.1 * now.fit;
      }
      weight *= 1 + 1.6 * plan.fit;
      if (plan.count) weight *= 2.7 + 4.5 * (plan.count - 1);
      if (plan.out.board === 0n) weight *= 2.5;
      if ((rescue || tight) && s.cells.length <= 3) weight *= 1.45;
      candidates.push({ id, weight, now, ...plan });
    }
    const prefer = (pool, predicate) => {
      const subset = pool.filter(predicate);
      return subset.length ? subset : pool;
    };
    let pool = prefer(candidates, (c) => !tray.some((p) => p.id === c.id));
    pool = prefer(pool, (c) => c.now);
    if (slot === 2 && family(tray[0].id) === family(tray[1].id))
      pool = prefer(pool, (c) => family(c.id) !== family(tray[0].id));
    // Vary which easy opportunity appears. Avoid repeating a rare exact
    // answer on consecutive trays when the board is still comfortable.
    if (!slot && favorClear) {
      pool = prefer(pool, (c) => c.count && (rescue || tight || !history.slice(-3).includes(c.id)));
    } else if (!start && slot === 2) {
      pool = prefer(pool, (c) => c.count && !history.slice(-3).includes(c.id));
    } else if (slot && Math.random() < (leanIn ? 0.61 : 0.37)) {
      pool = prefer(pool, (c) => c.count && !history.slice(-3).includes(c.id));
    }
    const choice = chooseWeight(pool);
    if (!choice) throw Error('No empty cell on a resolved board');
    if (choice.now?.count) offered++;
    mask = choice.out.board;
    const piece = {
      id: choice.id,
      skin: typeof theme === 'number' && theme >= 0 ? theme : colors[slot % colors.length],
    };
    tray.push(piece);
    route.push({ piece, x: choice.m.x, y: choice.m.y });
  }
  g.recent = history.concat(tray.map((p) => p.id)).slice(-12);
  g.deals = (g.deals || 0) + 1;
  g.tray = shuffle(tray);
  // Defensive fallback if a future dealer ever returns a blocked tray.
  if (!hasMove(g)) {
    const fit = SHAPES.filter((s) => legal(start, s.id).length);
    if (fit.length) g.tray[0].id = pick(fit).id;
  }
  if (rescue) g.rescue--;
  return route.map((m) => ({ index: g.tray.indexOf(m.piece), x: m.x, y: m.y }));
}
// Keep the artwork continuous. Only a landing target uses grid coordinates.
// A nonzero gap measures from the bottom of the held cat to the finger.
function aim(px, py, r, s, gap = 0) {
  const cw = r.width / 8,
    ch = (r.height ?? r.width) / 8;
  const width = s.w * cw,
    height = s.h * ch;
  const left = px - width / 2,
    top = py - (gap > 0 ? height + gap : height / 2);
  return { left, top, width, height, fx: (left - r.left) / cw, fy: (top - r.top) / ch };
}

function landing(pos, s, occupied, previous = null) {
  const { fx, fy } = pos;
  const lastX = 8 - s.w,
    lastY = 8 - s.h;
  // Accept a slight overhang at the rim, but never pull a distant piece onto the board.
  if (fx < -0.76 || fy < -0.76 || fx > lastX + 0.76 || fy > lastY + 0.76) return null;
  const x = Math.max(0, Math.min(lastX, Math.round(fx)));
  const y = Math.max(0, Math.min(lastY, Math.round(fy)));
  const at = (a, b) => s.moves[b * (lastX + 1) + a];
  const nearest = at(x, y);
  // A small dead band stabilizes the preview at a shared boundary.
  if (previous?.valid && Math.abs(previous.x - fx) <= 0.56 && Math.abs(previous.y - fy) <= 0.56) {
    const pinned = at(previous.x, previous.y);
    if (pinned && !(pinned.mask & occupied)) return pinned;
  }
  if (!(nearest.mask & occupied)) return nearest;
  // At a collision, favor an adjacent valid pocket only within a fraction of a cell.
  let best = nearest,
    distance = 0.74 ** 2;
  for (const m of s.moves) {
    const d = (m.x - fx) ** 2 + (m.y - fy) ** 2;
    if (d < distance && !(m.mask & occupied)) {
      best = m;
      distance = d;
    }
  }
  return best;
}

function fresh(intro = false, theme = -1) {
  const g = {
    pieces: [],
    next: 1,
    score: 0,
    combo: 0,
    miss: 0,
    power: 0,
    boost: 0,
    lines: 0,
    used: false,
    rescue: 0,
    over: false,
  };
  if (intro) {
    for (const [id, x, y, skin] of [
      ['bar-3-h', 1, 1, 0],
      ['corner-3-180', 5, 0, 1],
      ['corner-5-0', 0, 3, 4],
      ['rectangle-v', 6, 4, 2],
      ['bar-2-h', 3, 6, 3],
    ]) {
      g.pieces.push({ uid: g.next++, skin, cells: at(id, x, y) });
    }
    g.tray = [
      { id: 'l-4-0', skin: 3 },
      { id: 'bar-3-h', skin: 1 },
      { id: 'square-2', skin: 5 },
    ];
  } else deal(g, theme);
  return g;
}
function play(g, index, x, y, theme = -1) {
  const p = g.tray[index];
  if (!p || g.over) return;
  const board = boardMask(g),
    m = byId[p.id].moves.find((m) => m.x === x && m.y === y);
  if (!m || board & m.mask) return;
  const { cut, count } = resolve(board, m),
    piece = { uid: g.next++, skin: p.skin, cells: m.cells };
  const before = [...g.pieces, piece],
    born = [],
    changed = [];
  g.pieces = before.flatMap((o) => {
    const kept = o.cells.filter((i) => !(bits[i] & cut));
    if (kept.length === o.cells.length) return [o];
    changed.push(o.uid);
    return groups(kept).map((cells, j) => {
      const uid = g.next++;
      born.push(uid);
      const palette = Array.isArray(theme) ? theme : range(6);
      return {
        uid,
        cells,
        skin:
          typeof theme === 'number' && theme >= 0
            ? theme
            : palette[(palette.indexOf(o.skin) + 1 + j) % palette.length],
      };
    });
  });
  g.tray[index] = null;
  const all = count > 0 && !g.pieces.length,
    mult = g.boost > 0 ? 2 : 1;
  if (g.boost) g.boost--;
  if (count) {
    g.combo++;
    g.miss = 0;
    g.lines += count;
  } else if (++g.miss >= 3) g.combo = 0;
  const points = (10 * m.cells.length + 100 * count * count * g.combo + (all ? 2000 : 0)) * mult;
  g.score += points;
  if (count && mult === 1) {
    g.power += count;
    if (g.power >= 5) {
      g.boost = 3;
      g.power -= 5;
    }
  }
  // Only test against the resolved board. A clear can leave an unusable
  // leftover shape even when a whole row is free. Replace that tray for free.
  const refill = g.tray.every((p) => !p) || (count > 0 && !hasMove(g));
  if (refill) deal(g, theme);
  g.over = !hasMove(g);
  return { m, before, born, changed, count, cut, points, all, refill, piece, mult };
}
function revive(g, theme = -1) {
  if (!g.over || g.used) return false;
  g.over = false;
  g.used = true;
  g.rescue = 3;
  deal(g, theme);
  return true;
}
