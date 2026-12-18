'use strict';
const $ = (id) => document.getElementById(id);
const board = $('board'),
  tray = $('tray'),
  modal = $('modal'),
  float = $('floating');
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('pb2-' + key));
  } catch {
    return null;
  }
}
function write(key, v) {
  try {
    localStorage.setItem('pb2-' + key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let pref = {
  sound: true,
  music: true,
  muted: false,
  volume: 0.55,
  vibrate: true,
  motion: true,
  theme: -1,
  lift: 24,
  ...read('settings'),
};
// Versions through 2.1 wrote music:false even without visiting Settings.
// Adopt the new default once on upgrades, respecting fully silent profiles.
if (!pref.musicV22) {
  pref.music = pref.music || pref.sound;
  pref.musicV22 = true;
}
let profileKey = 'guest',
  imported = false,
  inGame = false,
  game,
  best,
  undo;
function restore(key) {
  profileKey = key;
  Progress.finish(read, write);
  let data = read('v3-' + key);
  const pending = read('v3-guest')?.claim;
  if (!data?.imported && key !== 'guest' && pending?.uid === key)
    data = { ...pending.run, imported: true };
  imported = !!data?.imported;
  // Only convert a pre-v3 save if this browser never created a v3 guest slot.
  if (!data && key === 'guest' && read('board')) {
    const old = read('board');
    old.score *= 10;
    let before = null;
    try {
      before = JSON.parse(read('undo'));
      if (before) before.score *= 10;
    } catch {}
    data = {
      game: old,
      best: Math.max((read('best') || 0) * 10, old.score),
      undo: before ? JSON.stringify(before) : null,
    };
  }
  loadLedger(data?.ledger);
  game = data?.game || fresh(false);
  best = data?.best || 0;
  undo = data?.undo || null;
}
restore('guest');
let sel = -1,
  drag = null,
  ghost = null,
  busy = false,
  cursor = { x: 0, y: 0 },
  audio,
  beat = 0,
  loop;
const icon = (name, cls = '') =>
  '<svg class="' + cls + '" aria-hidden="true"><use href="#' + name + '"/></svg>';
const save = () => {
  Progress.save(read, write, profileKey, { game, best, undo, ledger, imported });
  write('settings', pref);
};
const moving = () => pref.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = (s) => ($('guide').textContent = s);
const normal = 'Drag a piece or tap to place';
const fmt = (n) => n.toLocaleString('en-US');
const pause = (t) => new Promise((r) => setTimeout(r, t));
function animate(el, frames, duration = 260, delay = 0) {
  if (moving() && el?.animate)
    return el.animate(frames, {
      duration,
      delay,
      easing: 'cubic-bezier(.22,.74,.36,1)',
      fill: 'backwards',
    });
}
function initAudio() {
  if (pref.muted || (!pref.sound && !pref.music)) {
    audio?.suspend().catch(() => {});
    return;
  }
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (['suspended', 'interrupted'].includes(audio.state)) audio.resume().catch(() => {});
    if (pref.music && !loop) {
      const tune = [
        72, 76, 79, 0, 81, 79, 76, 0, 74, 77, 81, 0, 79, 0, 76, 0, 72, 76, 79, 84, 83, 79, 76, 0,
        74, 72, 69, 67, 72, 0, 0, 0,
      ];
      loop = setInterval(() => {
        if (
          pref.muted ||
          !pref.music ||
          audio.state !== 'running' ||
          document.hidden ||
          (inGame && game.over)
        )
          return;
        const i = beat++ % 32;
        if (i % 4 === 0) tone([48, 45, 50, 43, 48, 45, 41, 43][i / 4], 0, 1.3, 0.085, 'triangle');
        if (tune[i]) tone(tune[i], 0, 0.56, 0.052, 'sine');
      }, 310);
    }
  } catch {}
}
function tone(note, delay, length, gain, wave = 'sine', bend = 0) {
  if (!audio || pref.muted || !pref.volume) return;
  const t = audio.currentTime + delay,
    f = 440 * 2 ** ((note - 69) / 12),
    osc = audio.createOscillator(),
    v = audio.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(f, t);
  osc.frequency.exponentialRampToValueAtTime(f * 2 ** (bend / 12), t + length * 0.62);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(gain * pref.volume, t + 0.009);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(v).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}
function sound(kind, level = 0) {
  if (!pref.sound) return;
  initAudio();
  if (kind === 'pick') {
    tone(65, 0, 0.115, 0.18, 'sine', 9);
    return;
  }
  if (kind === 'land') {
    tone(58, 0, 0.16, 0.28, 'sine', -14);
    tone(77, 0.04, 0.17, 0.1, 'triangle', -4);
    return;
  }
  if (kind === 'bad') {
    tone(49, 0, 0.2, 0.14, 'triangle', -4);
    return;
  }
  const seq = {
    deal: [72, 76, 79],
    undo: [76, 72],
    clear: [72, 76, 79, 84],
    boost: [72, 76, 79, 84, 88, 91],
    end: [76, 74, 71, 67, 60],
    click: [79],
  }[kind];
  seq.forEach((v, i) => {
    const n = v + Math.min(7, level);
    tone(n, 0.077 * i, 0.48, 0.15);
    tone(n + 12, 0.077 * i, 0.2, 0.035, 'triangle');
  });
}
function decorate() {
  $('grid').innerHTML = '<i></i>'.repeat(64);
  for (const [x, y, size, rot, name] of [
    [6, 17, 3, -23, 'paw'],
    [17, 10, 2, 12, 'glint'],
    [1, 52, 4, -21, 'berry'],
    [11, 76, 2, 11, 'glint'],
    [31, 77, 2.4, 18, 'paw'],
    [36, 13, 2.4, 22, 'berry'],
    [46, 63, 2, 0, 'glint'],
    [93, 30, 3.8, 24, 'paw'],
    [95, 76, 3, -22, 'berry'],
    [83, 13, 2, 13, 'glint'],
    [56, 30, 4, 0, 'paw'],
    [74, 66, 2.4, 0, 'glint'],
    [89, 53, 2, 0, 'glint'],
  ]) {
    const t = document.createElement('div');
    t.innerHTML = icon(name);
    t.firstChild.style.cssText =
      'left:' +
      x +
      '%;top:' +
      y +
      '%;width:' +
      size +
      'vw;transform:rotate(' +
      rot +
      'deg);aspect-ratio:1';
    $('pattern').append(t.firstChild);
  }
}
function drawCats(pieces) {
  $('pieces').innerHTML = pieces
    .map((p) => {
      const { x, y, w, h } = bounds(p.cells);
      return (
        '<div class="cat" id="p' +
        p.uid +
        '" style="left:' +
        x * 12.5 +
        '%;top:' +
        y * 12.5 +
        '%;width:' +
        w * 12.5 +
        '%;height:' +
        h * 12.5 +
        '%">' +
        sprite(p.cells, dressed(p.skin), p.uid % 3) +
        '</div>'
      );
    })
    .join('');
}
function drawTray() {
  const moves = options(game);
  tray.innerHTML = game.tray
    .map((p, i) => {
      if (!p)
        return '<button disabled class="slot" aria-label="Empty slot">' + icon('paw') + '</button>';
      const s = byId[p.id],
        u = Math.min(9.7 / s.h, 14 / s.w, 4.7);
      const art = sprite(at(p.id, 0, 0), dressed(p.skin), 0).replace(
        '<svg ',
        '<svg style="width:calc(' +
          s.w * u +
          ' * var(--u));height:calc(' +
          s.h * u +
          ' * var(--u))" ',
      );
      return (
        '<button class="slot' +
        (!moves[i].length ? ' blocked' : '') +
        '" aria-label="' +
        skins[dressed(p.skin)] +
        ' ' +
        s.name +
        '" data-i="' +
        i +
        '">' +
        art +
        '</button>'
      );
    })
    .join('');
  mark();
}
function mark() {
  [...tray.children].forEach((el, i) => {
    el.classList.toggle('chosen', sel === i);
    el.classList.toggle('moving', i === sel && !!drag?.moved);
    el.setAttribute('aria-pressed', String(i === sel));
  });
}
function stats() {
  document.body.classList.toggle('anim', pref.motion);
  $('best').textContent = fmt(best);
  $('homeBest').textContent = fmt(best);
  $('playText').textContent = game.over ? 'View run' : game.score > 0 ? 'Continue' : 'Play';
  $('score').textContent = fmt(game.score);
  for (const id of ['score', 'best'])
    $(id).style.setProperty('--digits', Math.min(3.8, 19 / $(id).textContent.length));
  $('powerLabel').textContent = game.boost
    ? '2× • ' + game.boost + (game.boost === 1 ? ' move' : ' moves')
    : 'Purr Power';
  $('hearts').innerHTML = range(5)
    .map((i) => icon('heart', game.boost || i < game.power ? 'charged' : ''))
    .join('');
  $('hearts').setAttribute('aria-label', game.power + ' of 5');
  $('combo').hidden = game.combo < 2;
  $('combo').textContent = 'Combo ×' + game.combo;
  const audible = !pref.muted && (pref.sound || pref.music);
  $('audio').innerHTML = icon(audible ? 'sound' : 'mute');
  $('audio').setAttribute('aria-pressed', String(audible));
  $('audio').title = audible ? 'Mute audio' : 'Enable audio';
  $('back').disabled = !undo || busy;
}
function resetPointer() {
  sel = -1;
  clearTimeout(drag?.timer);
  drag = null;
  ghost = null;
  float.hidden = true;
  $('preview').replaceChildren();
  mark();
}
function render() {
  resetPointer();
  drawCats(game.pieces);
  drawTray();
  stats();
  save();
}
function tile(i, cls) {
  const el = document.createElement('i');
  el.className = 'tile ' + cls;
  el.style.left = (i % 8) * 12.5 + '%';
  el.style.top = (i >> 3) * 12.5 + '%';
  return el;
}
function preview(x, y) {
  if (sel < 0 || !game.tray[sel]) return;
  if (ghost && ghost.x === x && ghost.y === y) return;
  const s = byId[game.tray[sel].id],
    mask = boardMask(game);
  const m = s.moves.find((m) => m.x === x && m.y === y);
  const valid = m && !(m.mask & mask);
  const node = $('preview');
  node.replaceChildren();
  ghost = m ? { x, y, valid } : null;
  if (!m) return;
  if (valid) {
    const cut = resolve(mask, m).cut;
    bits.forEach((b, i) => {
      if (b & cut) node.append(tile(i, 'line'));
    });
  }
  m.cells.forEach((i) => node.append(tile(i, valid ? 'spot' : 'bad')));
}
// Sweeps travel along the actual cleared lines. Celebrations never block play.
function burst(out) {
  if (!moving()) return;
  const layer = $('fx'),
    tier = out.all ? 4 : Math.min(4, out.count);
  layer.replaceChildren();
  const colors = ['', '#ffc65b', '#ff80a3', '#ac81ff', '#56dbae'];
  function show(el, frames, duration, delay = 0) {
    layer.append(el);
    const a = animate(el, frames, duration, delay);
    if (a) {
      a.onfinish = a.oncancel = () => el.remove();
    } else el.remove();
  }
  lineMasks.forEach((mask, k) => {
    if ((out.cut & mask) !== mask) return;
    const vertical = k >= 8,
      band = document.createElement('i');
    band.className = 'sweep';
    band.style.cssText =
      (vertical ? 'top:0;height:100%;width:12.5%;left:' : 'left:0;width:100%;height:12.5%;top:') +
      (k % 8) * 12.5 +
      '%;--shine:' +
      colors[tier];
    const axis = vertical ? 'scaleY' : 'scaleX';
    show(
      band,
      [
        { opacity: 0.15, transform: axis + '(.03)' },
        { opacity: 0.95, transform: axis + '(1)', offset: 0.47 },
        { opacity: 0 },
      ],
      320 + tier * 28,
    );
  });
  const cut = range(64).filter((i) => out.cut & bits[i]);
  const num = Math.min(14 + tier * 8, cut.length * (tier === 1 ? 1 : 2));
  for (let n = 0; n < num; n++) {
    const i = cut[n % cut.length],
      wrap = document.createElement('div');
    wrap.innerHTML = icon(['star', 'heart', 'star', 'paw'][n % 4], 'spark');
    const star = wrap.firstChild;
    star.style.left = (i % 8) * 12.5 + 3 + '%';
    star.style.top = (i >> 3) * 12.5 + 3 + '%';
    star.style.fill = ['#ffd05b', '#ff96af', '#ffe7ad', '#a4ebd0'][n % 4];
    const dx = Math.round((Math.random() - 0.5) * (140 + tier * 65)),
      dy = 100 + Math.random() * (80 + 40 * tier);
    show(
      star,
      [
        { opacity: 0, transform: 'scale(.25)' },
        { opacity: 1, offset: 0.21 },
        {
          opacity: 0,
          transform: 'translate(' + dx + '%,-' + dy + '%) rotate(' + dx * 2 + 'deg) scale(.5)',
        },
      ],
      460 + 60 * tier,
      35 + 15 * (n % 8),
    );
  }
  const label = document.createElement('b');
  label.className = 'points';
  label.textContent =
    (out.all ? 'Clean sweep! ' : ['', '', 'Double! ', 'Triple! ', 'Purrfect! '][tier]) +
    '+' +
    fmt(out.points);
  if (tier === 1) {
    label.style.fontSize = 'calc(2.9 * var(--u))';
    label.style.top =
      (cut[0] >> 3 === cut[1] >> 3
        ? Math.min(87, Math.max(14, ((cut[0] >> 3) + 0.5) * 12.5))
        : 47) + '%';
  }
  if (tier >= 3) label.style.color = '#ffe2f2';
  show(
    label,
    [
      { opacity: 0, transform: 'translate(-50%,0) scale(.6)' },
      { opacity: 1, transform: 'translate(-50%,-55%) scale(1.09)', offset: 0.26 },
      { opacity: 1, transform: 'translate(-50%,-66%)', offset: 0.65 },
      { opacity: 0, transform: 'translate(-50%,-130%)' },
    ],
    550 + tier * 90,
  );
  if (tier > 1) {
    const cat = document.createElement('div');
    cat.className = 'cheer';
    cat.innerHTML = sprite([0, 1], tier === 2 ? 0 : tier === 3 ? 1 : 4, 2);
    if (tier >= 3) cat.insertAdjacentHTML('beforeend', icon('crown', 'tinyCrown'));
    show(
      cat,
      [
        { transform: 'translate(-50%,45%) scale(.25) rotate(-12deg)', opacity: 0 },
        { transform: 'translate(-50%,-32%) scale(1.1) rotate(6deg)', opacity: 1, offset: 0.36 },
        { transform: 'translate(-50%,-17%) scale(.97) rotate(-5deg)', opacity: 1, offset: 0.62 },
        { transform: 'translate(-50%,-77%) scale(.8) rotate(8deg)', opacity: 0 },
      ],
      530 + tier * 95,
    );
  }
  if (tier >= 3) {
    const frame = document.querySelector('.frame');
    animate(
      frame,
      [
        { filter: 'brightness(1)' },
        { filter: 'drop-shadow(0 0 12px ' + colors[tier] + ')', offset: 0.35 },
        { filter: 'brightness(1)' },
      ],
      670,
    );
    if (tier === 4)
      for (let side of [-1, 1]) {
        const buddy = document.createElement('div');
        buddy.className = 'buddy';
        buddy.innerHTML = sprite([0], side < 0 ? 1 : 3, 2);
        buddy.style.left = side < 0 ? '7%' : '79%';
        show(
          buddy,
          [
            { opacity: 0, transform: 'translateY(12%)' },
            { opacity: 1, transform: 'translateY(-28%) rotate(' + side * 17 + 'deg)', offset: 0.4 },
            { opacity: 0, transform: 'translateY(-65%)' },
          ],
          720,
          65,
        );
      }
  }
  animate(
    document.querySelector('.chef'),
    [
      { transform: 'none' },
      { transform: 'translateY(-' + (2 + tier * 2) + '%) rotate(-' + tier * 2 + 'deg)' },
      { transform: 'rotate(2deg)' },
      { transform: 'none' },
    ],
    340 + tier * 48,
  );
}

const pop = [
  { transform: 'scale(.68)', opacity: 0 },
  { transform: 'scale(1.07)', opacity: 1, offset: 0.63 },
  { transform: 'none' },
];
async function place(i, x, y) {
  if (busy || game.over || modal.open) return;
  const old = JSON.stringify(game),
    wasBest = best,
    previousScore = game.score,
    out = play(game, i, x, y, palette());
  if (!out) {
    sound('bad');
    say('Try an open spot');
    return;
  }
  busy = true;
  const credited = Math.max(0, game.lines - (game.credited ?? game.lines - out.count));
  game.credited = Math.max(game.credited || 0, game.lines);
  undo = JSON.stringify({ ...JSON.parse(old), credited: game.credited });
  if (credited) earnCookies(credited);
  best = Math.max(best, game.score);
  if (best > wasBest) queueScore();
  save();
  resetPointer();
  $('back').disabled = true;
  tray.children[i].style.opacity = '0';
  drawCats(out.before);
  sound('land');
  if (pref.vibrate && navigator.vibrate)
    try {
      navigator.vibrate(out.count ? [14, 30, 12] : 8);
    } catch {}
  const born = $('p' + out.piece.uid);
  animate(
    born,
    [{ transform: 'scale(.9)' }, { transform: 'scale(1.035)' }, { transform: 'none' }],
    180,
  );
  if (out.count) {
    if (moving()) await pause(110);
    burst(out);
    sound(
      game.boost === 3 || out.all || out.count >= 3 ? 'boost' : 'clear',
      game.combo - 1 + out.count - 1,
    );
    if (moving()) {
      for (const id of out.changed) {
        const node = $('p' + id);
        node.animate(
          [
            { filter: 'brightness(1)' },
            { filter: 'brightness(1.6)', opacity: 0.95, offset: 0.38 },
            { opacity: 0, transform: 'scale(.82)' },
          ],
          { duration: 205, fill: 'forwards' },
        );
      }
      await pause(203);
    }
    drawCats(game.pieces);
    out.born.forEach((id) => animate($('p' + id), pop, 300));
  }
  busy = false;
  if (deferredProfile) {
    deferredProfile();
    if (!inGame) return;
  }
  drawTray();
  stats();
  animate($('score'), [{ transform: 'scale(1.13)' }, { transform: 'none' }]);
  if (out.refill) {
    [...tray.children].forEach((el, i) => animate(el, pop, 240, i * 50));
    if (!out.count) sound('deal');
  }
  say(
    out.all
      ? 'Clean sweep! +' + out.points
      : game.boost === 3
        ? 'Double points for the next 3 moves!'
        : out.count
          ? (out.count === 1 ? '1 line' : out.count + ' lines') + ' cleared  •  +' + out.points
          : wasBest > 0 && previousScore <= wasBest && game.score > wasBest && !recorded
            ? record()
            : normal,
  );
  if (game.over) {
    sound('end');
    endScreen();
  }
}
let recorded = false;
function record() {
  recorded = true;
  return 'New best!';
}
function choose(i) {
  if (busy || game.over || !game.tray[i]) return;
  resetPointer();
  sel = i;
  mark();
  sound('pick');
  say(options(game)[i].length ? 'Tap a spot on the board' : 'No room yet. Try another piece');
}
tray.onpointerdown = (e) => {
  const b = e.target.closest('[data-i]');
  if (!b || busy || drag || game.over || e.button > 0) return;
  e.preventDefault();
  const i = +b.dataset.i,
    repeat = sel === i;
  choose(i);
  const held = (drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    gap: e.pointerType === 'touch' ? pref.lift : 0,
    moved: false,
    repeat,
  });
  tray.setPointerCapture(e.pointerId);
  // A deliberate hold can inspect a piece without committing a move.
  if (held.gap)
    held.timer = setTimeout(() => {
      if (drag === held && !held.moved) showHeld(held.x, held.y);
    }, 140);
};
function nearest(px, py, held = null) {
  const s = byId[game.tray[sel].id];
  const pos = aim(px, py, board.getBoundingClientRect(), s, held?.gap || 0);
  const m = landing(pos, s, boardMask(game), held ? ghost : null);
  if (m) preview(m.x, m.y);
  else if (ghost) {
    ghost = null;
    $('preview').replaceChildren();
  }
  return pos;
}
function showHeld(px, py) {
  const p = game.tray[sel];
  if (float.hidden) {
    float.innerHTML = sprite(at(p.id, 0, 0), dressed(p.skin));
    float.hidden = false;
  }
  const pos = nearest(px, py, drag);
  float.style.width = pos.width + 'px';
  float.style.height = pos.height + 'px';
  float.style.transform = 'translate3d(' + pos.left + 'px,' + pos.top + 'px,0)';
  float.style.opacity = ghost?.valid ? '.78' : ghost ? '.52' : '.93';
  const hint = ghost?.valid
    ? 'Release to place'
    : ghost
      ? 'Find an open spot'
      : 'Drag onto the board';
  if ($('guide').textContent !== hint) say(hint);
}
tray.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    clearTimeout(drag.timer);
    drag.moved = true;
    mark();
  }
  showHeld(e.clientX, e.clientY);
};
tray.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag,
    i = sel,
    shown = ghost;
  clearTimeout(d.timer);
  drag = null;
  float.hidden = true;
  if (d.moved) {
    // Use exactly the visible preview, including its boundary tolerance.
    // Pointer-up coordinates can shift when a finger rolls off the screen.
    resetPointer();
    if (shown?.valid) place(i, shown.x, shown.y);
    else {
      say(normal);
      sound('bad');
    }
  } else if (d.repeat) {
    resetPointer();
    say(normal);
  } else {
    ghost = null;
    $('preview').replaceChildren();
    say(options(game)[i].length ? 'Tap a spot on the board' : 'No room yet. Try another piece');
  }
};
tray.onlostpointercapture = tray.onpointercancel = (e) => {
  if (drag && drag.id === e.pointerId) {
    resetPointer();
    say(normal);
  }
};
window.addEventListener('blur', () => {
  if (drag) {
    resetPointer();
    say(normal);
  }
});
board.onpointermove = (e) => {
  if (sel >= 0 && !drag && e.pointerType === 'mouse') nearest(e.clientX, e.clientY);
};
board.onpointerleave = () => {
  if (!drag) {
    ghost = null;
    $('preview').replaceChildren();
  }
};
board.onclick = (e) => {
  if (sel < 0 || drag || busy) return;
  nearest(e.clientX, e.clientY);
  if (ghost?.valid) {
    place(sel, ghost.x, ghost.y);
    return;
  }
  say('Try an open spot');
  sound('bad');
};
function keyboardSelect(i) {
  if (!game.tray[i] || busy || game.over || drag) return;
  choose(i);
  board.focus({ preventScroll: true });
  const m = options(game)[i][0];
  cursor = m ? { x: m.x, y: m.y } : { x: 0, y: 0 };
  preview(cursor.x, cursor.y);
}
tray.onclick = (e) => {
  const b = e.target.closest('[data-i]');
  if (b && e.detail === 0) keyboardSelect(+b.dataset.i);
};
document.addEventListener('keydown', (e) => {
  if (!inGame || modal.open || busy || drag || game.over) return;
  if (['1', '2', '3'].includes(e.key)) keyboardSelect(+e.key - 1);
  if (e.key === 'Escape') {
    resetPointer();
    say(normal);
  }
  if (sel < 0) return;
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    const s = byId[game.tray[sel].id];
    cursor.x = Math.max(
      0,
      Math.min(8 - s.w, cursor.x + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
    );
    cursor.y = Math.max(
      0,
      Math.min(8 - s.h, cursor.y + (e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
    );
    preview(cursor.x, cursor.y);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    place(sel, cursor.x, cursor.y);
  }
});
function box(title, html, close = true) {
  stopRanking();
  leaveBoutique();
  resetPointer();
  $('content').innerHTML = '<h2>' + title + '</h2>' + html;
  modal.scrollTop = 0;
  $('close').hidden = !close;
  $('close').style.display = close ? 'grid' : 'none';
  if (!modal.open) modal.showModal();
}
const btn = (id, label, secondary = false) =>
  '<button class="action ' +
  (secondary ? 'secondary' : '') +
  '" id="' +
  id +
  '">' +
  label +
  '</button>';
function dismiss() {
  modal.close();
  say(normal);
}
modal.oncancel = (e) => {
  if (inGame && game.over) e.preventDefault();
  else say(normal);
};
$('close').onclick = dismiss;
function again(intro = false) {
  enterGame();
  undo = null;
  recorded = false;
  game = fresh(intro, palette());
  $('fx').replaceChildren();
  dismiss();
  render();
  sound('deal');
}
function goBack() {
  if (!undo || busy) return;
  game = JSON.parse(undo);
  undo = null;
  dismiss();
  $('fx').replaceChildren();
  render();
  sound('undo');
  say('Last move undone');
}
$('back').onclick = goBack;
$('audio').onclick = () => {
  if (!pref.sound && !pref.music) {
    pref.sound = pref.music = true;
    pref.muted = false;
  } else pref.muted = !pref.muted;
  stats();
  save();
  initAudio();
  if (!pref.muted) sound('click');
  say(pref.muted ? 'Audio muted' : 'Audio on');
};
$('help').onclick = () => {
  if (busy) return;
  sound('click');
  box(
    'How to play',
    '<div class="example">' +
      sprite([0, 8, 16, 17, 18], 4) +
      '<span>clears to</span>' +
      sprite([0, 8], 5) +
      '</div><p>Drag or tap to place a cat. Fill rows or columns to clear them.</p><p>Clear again within three moves to keep your combo. Five hearts double your next three scores.</p><p>Keyboard · 1–3 to select, arrows to move, Enter to place.</p>' +
      btn('ok', 'Got it'),
  );
  $('ok').onclick = dismiss;
};
function settings() {
  if (busy) return;
  sound('click');
  const opts = ['sound', 'music', 'motion', 'vibrate'];
  box(
    'Settings',
    opts
      .map(
        (k, i) =>
          '<label>' +
          ['Sound effects', 'Bakery music', 'Animations', 'Vibration'][i] +
          '<input id="opt' +
          k +
          '" type="checkbox" ' +
          (pref[k] ? 'checked' : '') +
          '></label>',
      )
      .join('') +
      '<label>Volume <input type="range" min="0" max="1" step=".05" id="vol" value="' +
      pref.volume +
      '"></label><label>Touch lift<select id="lift">' +
      [
        [14, 'Low'],
        [24, 'Medium'],
        [36, 'High'],
      ]
        .map(
          ([value, name]) =>
            '<option value="' +
            value +
            '" ' +
            (pref.lift === value ? 'selected' : '') +
            '>' +
            name +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      (document.fullscreenEnabled && document.documentElement.requestFullscreen
        ? btn('fullView', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen', true)
        : '') +
      btn('closet', 'Inventory & shop', true) +
      btn('gallery', 'Preview all shapes', true) +
      btn('new', 'New game'),
  );
  for (const k of opts)
    $('opt' + k).onchange = (e) => {
      pref[k] = e.target.checked;
      if ((k === 'music' || k === 'sound') && pref[k]) pref.muted = false;
      save();
      stats();
      initAudio();
      sound('click');
    };
  $('vol').oninput = (e) => {
    pref.volume = +e.target.value;
    save();
  };
  $('vol').onchange = () => sound('pick');
  $('lift').onchange = (e) => {
    pref.lift = +e.target.value;
    save();
  };
  if ($('fullView'))
    $('fullView').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        dismiss();
      } catch {
        if ($('fullView')) $('fullView').textContent = 'Fullscreen unavailable here';
      }
    };
  $('closet').onclick = () => openBoutique('bag');
  $('gallery').onclick = gallery;
  $('new').onclick = () => {
    box(
      'New game?',
      '<p>Replace this run and keep your best score.</p>' +
        btn('empty', 'Start with an empty board') +
        btn('intro', 'Replay the starter puzzle', true) +
        btn('cancel', 'Keep playing', true),
    );
    $('empty').onclick = () => again();
    $('intro').onclick = () => again(true);
    $('cancel').onclick = dismiss;
  };
}
$('settings').onclick = settings;
function gallery() {
  box(
    'Cat collection',
    '<label>Flavor<select id="flavor">' +
      skins.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') +
      '</select></label><div id="catalog"></div>' +
      btn('return', 'Back to settings'),
  );
  const display = () => {
    $('catalog').innerHTML = SHAPES.map(
      (s) => '<div title="' + s.name + '">' + sprite(at(s.id, 0, 0), +$('flavor').value) + '</div>',
    ).join('');
  };
  $('flavor').onchange = display;
  display();
  $('return').onclick = settings;
}
function endScreen() {
  box(
    'Out of room!',
    '<p>No moves left.</p><strong>' +
      fmt(game.score) +
      ' points</strong><p>' +
      game.lines +
      ' lines cleared • Best ' +
      fmt(best) +
      '</p>' +
      (!game.used ? btn('revive', 'Free refill') : '') +
      (undo ? btn('retry', 'Undo last move', true) : '') +
      btn('restart', 'Play again', true) +
      btn('exitRun', 'Main menu', true),
    false,
  );
  if ($('revive'))
    $('revive').onclick = () => {
      if (revive(game, palette())) {
        undo = null;
        dismiss();
        render();
        sound('boost');
        say('Fresh cats, same score!');
      }
    };
  if ($('retry')) $('retry').onclick = goBack;
  $('restart').onclick = () => again();
  $('exitRun').onclick = home;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio?.suspend().catch(() => {});
    resetPointer();
  } else if (audio) initAudio();
});
// A real activation is required by some mobile browsers. Retry on return
// from an interruption and support a music-only profile on touch devices.
for (const event of ['pointerdown', 'touchend', 'click', 'keydown'])
  window.addEventListener(
    event,
    () => {
      if (!audio || audio.state !== 'running') initAudio();
    },
    { capture: true, passive: true },
  );
decorate();
render();
