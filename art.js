// Vector sprites in 100-unit cells. Each connected cat has a single silhouette.
const flavors = [
  ['#bcaea4', '#88776d', '#a39389', '#f6e8d8'],
  ['#ffabc1', '#e96c88', '#ed829b', '#fff1e0'],
  ['#ffda8d', '#db8743', '#f2a35d', '#fff3c3'],
  ['#a4dec0', '#5ba98c', '#74be9f', '#e8ffca'],
  ['#c5b0ee', '#9075c5', '#a58ad6', '#f3e9ff'],
  ['#ffcf97', '#be7239', '#ee9e61', '#fffbec'],
];
const ink = '#563323';
let serial = 0;
function bounds(cells) {
  const xs = cells.map((i) => i % 8),
    ys = cells.map((i) => i >> 3),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return {
    x,
    y,
    w: Math.max(...xs) - x + 1,
    h: Math.max(...ys) - y + 1,
    xy: cells.map((i) => [(i % 8) - x, (i >> 3) - y]).sort((a, b) => a[1] - b[1] || a[0] - b[0]),
  };
}
// Follow exposed edges clockwise, collapse collinear segments and round the corners.
function shell(cells, head, ears) {
  const set = new Set(cells.map((p) => p.join())),
    edges = new Map();
  for (const [x, y] of cells) {
    const poly = [
      [x, y],
      [x + 1, y],
      [x + 1, y + 1],
      [x, y + 1],
    ];
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].forEach(([dx, dy], i) => {
      if (!set.has([x + dx, y + dy].join())) edges.set(poly[i].join(), poly[(i + 1) % 4]);
    });
  }
  let cursor = cells[0],
    pts = [];
  for (let i = 0; i < edges.size; i++) {
    pts.push(cursor);
    cursor = edges.get(cursor.join());
  }
  pts = pts.filter(([x, y], i) => {
    const a = pts[(i + pts.length - 1) % pts.length],
      b = pts[(i + 1) % pts.length];
    return a[0] !== b[0] && a[1] !== b[1];
  });
  const n = pts.length;
  const corners = pts.map(([x, y], i) => {
    const a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n],
      dx = Math.sign(x - a[0]),
      dy = Math.sign(y - a[1]),
      ex = Math.sign(b[0] - x),
      ey = Math.sign(b[1] - y);
    const r = dx * ey - dy * ex > 0 ? 29 : 12;
    const X = x * 100 - (dy + ey) * 6,
      Y = y * 100 + (dx + ex) * (y === 0 && ears ? 18 : 7);
    return { x: X, y: Y, enter: [X - r * dx, Y - r * dy], exit: [X + r * ex, Y + r * ey] };
  });
  let d = 'M' + corners[0].exit;
  for (let k = 1; k <= n; k++) {
    const c = corners[k % n],
      prev = corners[k - 1];
    if (ears && prev.y === 18 && c.y === 18 && prev.x < head && c.x > head) {
      d += ' L' + (head - 22) + ' 18 L' + (head + 22) + ' 18';
    }
    d += ' L' + c.enter + ' Q' + [c.x, c.y] + ' ' + c.exit;
  }
  return d + ' Z';
}
function face(mood, food) {
  let eyes = '';
  for (const side of [-1, 1]) {
    eyes +=
      '<g transform="scale(' +
      side +
      ' 1)"><ellipse fill="#ff817e" opacity=".65" cx="23" cy="8" rx="7" ry="3.9"/>' +
      (mood === 1
        ? '<path d="M12 0q5 6 10 0" fill="none" stroke="' + ink + '" stroke-width="4"/>'
        : '<circle class="eye" cx="16.5" r="4.3"/>') +
      '<path d="M31 -2l13 -3M31 4l13 2" fill="none" stroke="' +
      ink +
      '" stroke-width="3.8"/>' +
      (food
        ? '<path d="M11 -14q8 -21 16 -1" stroke="' + ink + '" stroke-width="4" fill="none"/>'
        : '') +
      '</g>';
  }
  return (
    '<g fill="' +
    ink +
    '">' +
    eyes +
    (mood === 2
      ? '<path d="M-5 5Q0 21 5 5" fill="#ff8995" stroke="' + ink + '" stroke-width="3"/>'
      : '') +
    '<path d="M0 -1V3M-6 2Q-4 8 0 3Q4 8 6 2" fill="none" stroke="' +
    ink +
    '" stroke-width="3.9"/></g>'
  );
}
function sprite(cells, skin, mood = 0) {
  const { w, h, xy } = bounds(cells),
    W = w * 100,
    H = h * 100,
    id = 'cat' + ++serial;
  const [base, dark, shade, light] = flavors[skin];
  const solid = w * h === cells.length,
    food = skin === 2 || skin === 5;
  const first = xy[0][0],
    wide = xy.filter((a) => a[1] === 0).length > 1;
  const big = solid && h >= 2 && w >= 2;
  const cx = big ? W / 2 : first * 100 + (wide ? 66 : 50),
    cy = big ? (food ? (h === 2 ? H * 0.685 : H * 0.51) : H * 0.42) : food ? 63 : 53;
  const d = shell(xy, cx, !food),
    stroke = 'stroke="' + ink + '" stroke-width="5.6"';
  let garnish = '',
    top = '',
    feet = '';
  if (food) {
    if (big) {
      garnish += '<g transform="scale(' + W / 200 + ' 1)">';
      if (skin === 2) {
        garnish +=
          '<path d="M0 0H200V46Q100 71 0 46Z" fill="#ed995f"/><path d="M37 33C30 18 57 25 61 19Q72 10 92 18T127 18Q145 16 145 22Q146 26 162 25Q181 32 156 37Q147 39 146 56Q138 68 133 49Q133 40 112 43T76 41Q67 37 63 48Q57 54 54 43Q53 37 37 33Z" fill="#884324"/><rect x="81" y="21" width="38" height="15" rx="6" fill="#ffea91" transform="rotate(-7 100 29)"/>';
      } else {
        garnish +=
          '<path d="M0 0H200V46Q177 37 173 59Q167 74 157 52Q148 42 138 47T111 50Q101 48 94 61Q86 75 78 54Q76 48 54 51Q36 55 31 48Q25 39 0 50Z" fill="#fffdf3"/><path d="M26 21Q54 44 117 39C201 35 159 14 92 17Q48 21 82 28Q119 33 130 25" stroke="#dc9854" stroke-width="6"/>';
      }
      garnish += '</g>';
    }
    for (let i = 1; i < h; i++) {
      const y = i * 100 - (big && h === 2 ? 6 : 0);
      garnish +=
        '<path d="M0 ' +
        (y - 12) +
        'Q' +
        W / 2 +
        ' ' +
        (y + 12) +
        ' ' +
        W +
        ' ' +
        (y - 12) +
        'v17Q' +
        W / 2 +
        ' ' +
        (y + 42) +
        ' 0 ' +
        (y + 5) +
        '" fill="' +
        shade +
        '"/><path d="M0 ' +
        (y - 12) +
        ' Q' +
        W / 2 +
        ' ' +
        (y + 12) +
        ' ' +
        W +
        ' ' +
        (y - 12) +
        '" stroke="' +
        ink +
        '" stroke-width="4" fill="none"/>';
    }
  }
  for (const [x, y] of xy) {
    const X = 100 * x,
      Y = 100 * y,
      head = x === first && y === 0;
    const freeTop = !xy.some(([a, b]) => a === x && b === y - 1),
      freeBottom = !xy.some(([a, b]) => a === x && b === y + 1);
    if (food && freeTop && !big) {
      const frost = skin === 5;
      garnish +=
        '<g transform="translate(' +
        X +
        ' ' +
        Y +
        ')"><path d="M0 -4 H100 V26 Q77 34 71 30 Q61 28 59 38 C58 49 43 48 43 36 Q42 29 32 31 Q20 35 0 26Z" fill="' +
        (frost ? light : '#ef9a52') +
        '"/>';
      if (frost)
        garnish +=
          '<path d="M18 15Q30 29 62 25T78 12Q58 3 35 13Q25 23 58 18" fill="none" stroke="#dc9854" stroke-width="4"/>';
      else
        garnish +=
          '<path d="M27 21Q24 9 44 14Q68 8 76 21T54 27Q28 35 27 21" fill="#a95427"/><rect x="39" y="13" width="21" height="11" rx="4" fill="#fff49c" transform="rotate(-9 50 18)"/>';
      garnish += '</g>';
    }
    if (!food && freeTop && (!head || big) && Math.abs(X + 50 - cx) > 43) {
      garnish +=
        '<path d="M' +
        (X + 24) +
        ' ' +
        (Y + 2) +
        'v29m21 -30v24" fill="none" stroke="' +
        dark +
        '" stroke-width="13"/>';
    }
    if ((!head || big) && !(big && Math.abs(Y + 50 - cy) < 55 && Math.abs(X + 50 - cx) < 70)) {
      if (skin === 1 || skin === 4 || skin === 3) {
        garnish +=
          '<g transform="translate(' +
          (X + 46) +
          ' ' +
          (Y + 55) +
          ')"><path d="M-17 0l6 -5 M4 11l-2 -7 M17 -7l4 4" stroke="' +
          light +
          '" stroke-width="6"/><path d="M0 -6l-4 -5" stroke="' +
          dark +
          '" stroke-width="5"/></g>';
      } else if (food) {
        garnish +=
          '<circle cx="' +
          (X + 24) +
          '" cy="' +
          (Y + 58) +
          '" r="4.5" fill="' +
          shade +
          '"/><circle cx="' +
          (X + 36) +
          '" cy="' +
          (Y + 70) +
          '" r="3" fill="' +
          shade +
          '"/>';
      } else if (!freeTop) {
        garnish +=
          '<path d="M' +
          (X + 99) +
          ' ' +
          (Y + 23) +
          'l-25 7 m25 14l-21 6" stroke="' +
          dark +
          '" stroke-width="12"/>';
      }
    }
    if (freeBottom && !food && (x === first || x === w - 1 || cells.length === 1)) {
      feet +=
        '<path d="M' +
        (X + 30) +
        ' ' +
        (Y + 87) +
        'q-2 12 6 10q5 0 5 -10 m15 0q-1 12 6 10q6 0 5 -10" fill="' +
        base +
        '" stroke="' +
        ink +
        '" stroke-width="4.6"/>';
    }
  }
  if (!food) {
    for (const s of [-1, 1])
      top +=
        '<path transform="translate(' +
        cx +
        ' 0) scale(' +
        s +
        ' 1)" d="M13 21 L23 6 Q27 0 31 8 L38 28" fill="' +
        base +
        '" ' +
        stroke +
        '/>';
    top +=
      '<path d="M' +
      (cx - 8) +
      ' 21l-1 7m9 -7l-1 8m9 -8l-1 7" stroke="' +
      dark +
      '" stroke-width="5.7"/>';
    if (cells.length >= 2) {
      const [tx, ty] = xy
        .filter(([x, y]) => y === h - 1)
        .sort((a, b) => Math.abs(b[0] - first) - Math.abs(a[0] - first))[0];
      const bend = 'M' + (tx * 100 + 85) + ' ' + (ty * 100 + 65) + 'q-2 20 -20 20h-22';
      garnish +=
        '<path d="' +
        bend +
        '" stroke="' +
        ink +
        '" stroke-width="19" fill="none"/><path d="' +
        bend +
        '" stroke="' +
        dark +
        '" stroke-width="11" fill="none"/><path d="' +
        bend +
        '" stroke="' +
        base +
        '" stroke-dasharray="0.1 15" stroke-width="8" fill="none"/>';
      feet = feet.replace(
        new RegExp('<path d="M' + (tx * 100 + 30) + ' ' + (ty * 100 + 87) + 'q[^>]+>'),
        '',
      );
    }
  }
  const scale = big ? Math.min(w, h) * (food ? 0.76 : 0.84) : wide ? 1.09 : 0.93;
  const faceArt =
    '<g class="expression" transform="translate(' +
    cx +
    ' ' +
    cy +
    ') scale(' +
    scale +
    ')">' +
    face(mood % 3, food) +
    '</g>';
  return (
    '<svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><clipPath id="' +
    id +
    '"><path d="' +
    d +
    '"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')"><path d="' +
    d +
    '" fill="' +
    shade +
    '"/><path transform="translate(0 -10)" d="' +
    d +
    '" fill="' +
    base +
    '"/>' +
    garnish +
    '</g><path d="' +
    d +
    '" ' +
    stroke +
    '/>' +
    top +
    feet +
    faceArt +
    '</svg>'
  );
}
