// Vector sprites in 100-unit cells. Each connected cat has a single silhouette.
const flavors = [
  ['#bcaea4', '#88776d', '#a39389', '#f6e8d8'],
  ['#ffabc1', '#e96c88', '#ed829b', '#fff1e0'],
  ['#ffda8d', '#db8743', '#f2a35d', '#fff3c3'],
  ['#a4dec0', '#5ba98c', '#74be9f', '#e8ffca'],
  ['#c5b0ee', '#9075c5', '#a58ad6', '#f3e9ff'],
  ['#ffcf97', '#be7239', '#ee9e61', '#fffbec'],
  ['#efad6e', '#bf6a38', '#d78549', '#fff1d2'],
  ['#9ce4ae', '#39946a', '#62b382', '#fffada'],
  ['#9be5fb', '#499cc9', '#6fb8dc', '#fff'],
  ['#c5b5aa', '#836c65', '#a48f81', '#fff0e2'],
  ['#ffb9b9', '#e1425a', '#f48792', '#fff'],
  ['#cf997f', '#82543d', '#ad735c', '#ffe8d9'],
  ['#b2a1ec', '#7158ae', '#9783d6', '#fff6b8'],
  ['#ffdb68', '#925126', '#ebad32', '#fffba0'],
  ['#ffd0e4', '#dc729f', '#f3a5c6', '#ffe9f2'],
  ['#aff2e9', '#51a7a5', '#7fd6d5', '#fff'],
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
// Tiny hand-drawn accessories and repeated motifs are sized in cell units.
// The same paths also work after a cut leaves only one square.
function couture(skin, cx, big, w, h) {
  const holly =
    '<path d="M1 0Q-4 -14 -18 -11L-15 -4L-23 1Q-9 10 1 0M0 0Q4 -14 18 -11L15 -4L23 1Q9 10 0 0" fill="#61bd78"/><g fill="#f3515b"><circle cx="-5" cy="0" r="6"/><circle cx="5" r="6"/><circle cy="7" r="6"/></g>';
  const flake =
    '<path d="M0 -14V14M-12 -7L12 7M-12 7L12 -7M-5 -11L0 -7L5 -11M-5 11L0 7L5 11" fill="none" stroke="#fff" stroke-width="4"/>';
  const star =
    '<path d="M0 -16L5 -6L16 -4L8 4L10 15L0 10L-10 15L-8 4L-16 -4L-5 -6Z" fill="#ffda59"/>';
  const bow =
    '<path d="M0 0Q-24 -22 -23 -1T0 2Q25 23 23 0T0 0" fill="#ed495d"/><circle r="7" fill="#ffb5a2"/>';
  const blossom =
    Array.from(
      { length: 5 },
      (_, i) => `<ellipse rx="7" ry="10" cy="-9" transform="rotate(${i * 72})" fill="#ff91b7"/>`,
    ).join('') + '<circle r="5.5" fill="#ffdf54"/>';
  const candy =
    '<circle r="15" fill="#fffdf3"/><path stroke="#e6475b" fill="none" stroke-width="6" d="M-11 -7Q0 -13 0 0T11 7M7 -11Q13 0 0 0T-7 11"/>';
  const hat = [
    '<path d="M-26 5Q-16 -16 -4 -6Q6 -21 19 -5L26 5" fill="#fff4e1"/><path d="M-15 2L-15 -2M0 1L0 -5M13 1L13 -2" stroke="#dc584e" stroke-width="5"/>',
    holly,
    '<path d="M-22 8L-26 -9L-11 -3L0 -18L11 -3L26 -9L22 8Z" fill="#fff5a2"/><path d="M-6 0L0 -9L6 0L0 7Z" fill="#5ac6f1"/>',
    '<path d="M-22 3Q-3 -32 25 -15L34 -4Q20 -8 19 5" fill="#ed414d"/><circle cx="32" cy="-3" r="7" fill="#fff"/><rect x="-25" y="-2" width="49" height="12" rx="6" fill="#fff6ef"/>',
    bow,
    '<path d="M-20 1Q-20 -11 -6 -10Q0 -25 10 -12Q28 -7 20 5H-17Q-24 4 -20 1" fill="#fff9ea"/><circle cx="3" cy="-12" r="6" fill="#f45361"/>',
    '<path d="M8 -16A18 18 0 1 0 18 8Q-4 9 8 -16" fill="#ffe38a"/><path d="M13 -11V0M8 -6H18" stroke="#fff7cd"/>',
    '<ellipse cx="-11" cy="-5" rx="10" ry="9" fill="#e1fbff"/><ellipse cx="11" cy="-5" rx="10" ry="9" fill="#e1fbff"/><ellipse cy="4" rx="14" ry="9" fill="#ffcf39"/><path d="M-4 -4V12M4 -4V12" stroke-width="5"/>',
    blossom,
    '<path d="M-25 2Q-22 -19 0 -16Q22 -18 25 2" fill="#ff7491"/><circle cy="-16" r="6" fill="#fff"/><rect x="-27" y="-2" width="54" height="12" rx="6" fill="#fff2db"/><path d="M-11 0V7M-2 0V7M7 0V7" stroke="#ed748c"/>',
  ][skin - 6];
  const motif = [
    '<path d="M-22 0Q-15 -14 -8 0T6 0T20 0" stroke="#fff8dc" fill="none" stroke-width="6"/><circle cy="14" r="5" fill="#da4255"/>',
    '<path d="M-21 -10Q0 3 21 -10" fill="none"/><circle cy="7" r="11" fill="#fee778"/><path d="M-5 3L-2 1" stroke="#fff"/>',
    flake,
    star,
    candy,
    '<rect x="-16" y="-7" width="17" height="19" rx="5" fill="#fff5d8" transform="rotate(19)"/><rect x="1" y="-14" width="16" height="19" rx="4" fill="white" transform="rotate(-13)"/>',
    star,
    '<path d="M-18 -9Q0 0 18 -9M-18 6Q0 15 18 6" stroke-width="9"/>',
    blossom,
    flake,
  ][skin - 6];
  const scale = big ? Math.min(1.7, w * 0.66, h * 0.66) : 1;
  return {
    hat: `<g transform="translate(${cx} ${big ? Math.ceil(scale * 25) : skin === 9 || skin === 15 || skin === 11 ? 25 : 21}) scale(${scale})" stroke="${ink}" stroke-width="3.5">${hat}</g>`,
    motif: `<g stroke="${ink}" stroke-width="3.1">${motif}</g>`,
  };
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
  const outfit = skin >= 6 ? couture(skin, cx, big, w, h) : null;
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
      if (outfit) {
        garnish +=
          '<g transform="translate(' +
          (X + 48) +
          ' ' +
          (Y + 54) +
          ') rotate(' +
          ((x + y) % 2 ? 10 : -10) +
          ')">' +
          outfit.motif +
          '</g>';
      } else if (skin === 1 || skin === 4 || skin === 3) {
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
        (outfit && big ? s * 1.72 : s) +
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
  if (outfit) {
    top += outfit.hat;
    const accent = [
      '#fff8df',
      '#dc444f',
      '#75a0ee',
      '#d93144',
      '#fff7ed',
      '#fff0de',
      '#ffe193',
      '#83502c',
      '#f8719c',
      '#fa6786',
    ][skin - 6];
    const scarfY = cy + scale * 21;
    garnish +=
      '<g transform="translate(' +
      cx +
      ' ' +
      scarfY +
      ') scale(' +
      scale +
      ')"><path d="M-25 0Q0 6 25 0" fill="none" stroke="' +
      ink +
      '" stroke-width="12"/><path d="M-25 0Q0 6 25 0" fill="none" stroke="' +
      accent +
      '" stroke-width="7"/><circle cy="4" r="5" fill="#ffdd61" stroke="' +
      ink +
      '" stroke-width="2.4"/></g>';
  }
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
