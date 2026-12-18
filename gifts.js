'use strict';
// A separate pending counter per signed-in local board survives refreshes and
// retries. Only a confirmed RTDB snapshot grants ownership or spending power.
let bakery = null,
  ledger,
  unsubscribeBag,
  unsubscribeClock,
  serverOffset = 0,
  syncing = false,
  problem = '',
  saving = false,
  tab = '',
  detail = -1,
  notice = '',
  resumeTab = '',
  toastTimer;
const standardImage = document.querySelector('.baker').getAttribute('src');
const festive = () => Bakery.season(Date.now() + serverOffset);
let draft = null;
function palette() {
  const guest = { wear: pref.theme, mix: pref.mix };
  return Bakery.selected(profileKey === 'guest' ? guest : bakery);
}
function dressed(i) {
  const colors = palette();
  return colors.includes(i) ? i : colors[(i || 0) % colors.length];
}
function loadLedger(old) {
  if (old) {
    ledger = old;
    return;
  }
  const device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
  ledger = { device, total: 0, pending: [] };
}
function stopBakery() {
  unsubscribeBag?.();
  unsubscribeClock?.();
  bakery = null;
  serverOffset = 0;
  syncing = false;
  problem = '';
  saving = false;
  clearTimeout(toastTimer);
  $('treat').hidden = true;
}
function startBakery() {
  seasonHeader();
  if (!user) return;
  const uid = user.uid;
  unsubscribeClock = service.clock((offset) => {
    if (profileKey === uid) {
      serverOffset = offset;
      seasonHeader();
    }
  });
  unsubscribeBag = service.watchBakery(
    uid,
    (row) => {
      if (profileKey !== uid) return;
      const before = bakery;
      bakery = row || Bakery.empty();
      problem = '';
      const paid = bakery.paid?.[ledger.device] || 0;
      ledger.total = Math.max(ledger.total, paid);
      ledger.pending = ledger.pending.filter((a) => a.to > paid);
      save();
      if (
        !busy &&
        !drag &&
        (before?.wear !== bakery.wear ||
          before?.mix !== bakery.mix ||
          !before ||
          Bakery.available(before).length !== Bakery.available(bakery).length)
      ) {
        drawCats(game.pieces);
        drawTray();
      }
      if (before && before.winter < bakery.winter) {
        const gift = Bakery.thresholds.findLastIndex(
          (n) => before.winter < n && n <= bakery.winter,
        );
        if (gift >= 0) {
          sound('boost');
          toast(skins[gift + 6] + ' unlocked!', gift + 6);
        } else if (inGame)
          toast(
            '+' +
              5 * (bakery.lines - before.lines) +
              ' Cookies' +
              (bakery.winter < 30 ? ' • ' + bakery.winter + '/30 lights' : ''),
          );
      } else if (before && bakery.lines > before.lines && inGame)
        toast('+' + 5 * (bakery.lines - before.lines) + ' Cookies');
      updateBoutique();
      flushEarned();
    },
    () => {
      if (profileKey !== uid) return;
      problem = 'Rewards unavailable.';
      updateBoutique();
    },
  );
}
function bakeryOnline(active) {
  updateBoutique();
  if (active) flushEarned();
}
function earnCookies(lines) {
  if (profileKey === 'guest' || user?.uid !== profileKey) return;
  ledger.total += lines;
  ledger.pending.push({ to: ledger.total, holiday: festive() });
  save();
  flushEarned();
}
async function flushEarned() {
  if (!connected || !bakery || syncing || !ledger.pending.length || problem) return;
  const uid = profileKey,
    book = ledger;
  syncing = true;
  try {
    while (book === ledger && user?.uid === uid && connected && book.pending.length) {
      const { to, holiday } = book.pending[0];
      const result = await service.transact(uid, (old) =>
        Bakery.apply(old, { type: 'earn', to, device: book.device, holiday: holiday && festive() }),
      );
      if (book !== ledger) return;
      if ((result.snapshot.val()?.paid?.[book.device] || 0) < to) throw Error('Missing receipt');
      book.pending = book.pending.filter((a) => a.to > to);
      save();
    }
  } catch {
    if (book === ledger) problem = 'Rewards pending.';
  } finally {
    if (book === ledger) {
      syncing = false;
      updateBoutique();
    }
  }
}
function toast(message, unlock = 0) {
  const el = $('treat');
  clearTimeout(toastTimer);
  el.innerHTML = (unlock ? sprite([0, 1], unlock, 2) : icon('cookie')) + message;
  el.hidden = false;
  el.classList.toggle('awarded', !!unlock);
  animate(
    el,
    [
      { opacity: 0, translate: '0 -10px' },
      { opacity: 1, translate: '0 0' },
    ],
    200,
  );
  toastTimer = setTimeout(() => (el.hidden = true), unlock ? 2350 : 1340);
}
function seasonHeader() {
  const active = festive(),
    img = document.querySelector('.baker');
  const src = active ? 'santa.png' : standardImage;
  const mascot = document.querySelector('.chef');
  if (mascot.getAttribute('src') !== src) mascot.setAttribute('src', src);
  mascot.alt = active ? 'Santa Pusheen holding a star cookie' : 'Chef Pusheen with pancakes';
  if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  img.alt = active ? 'Santa Pusheen holding a star cookie' : 'Chef Pusheen';
  document.body.classList.toggle('christmas', active);
  const lights = Math.min(bakery?.winter || 0, 30);
  $('seasonInfo').textContent = active
    ? bakery
      ? lights +
        ' / 30 lights • ' +
        Bakery.thresholds.filter((n) => lights >= n).length +
        ' of 4 cats'
      : 'Christmas • 4 exclusive cats'
    : 'Christmas collection';
  $('giftDot').hidden = !(
    bakery && Bakery.thresholds.some((n) => lights >= n && n > (read('seen-' + profileKey) || 0))
  );
  $('shop').innerHTML = icon('cookie') + 'Shop' + (bakery ? ' · ' + fmt(Bakery.coins(bakery)) : '');
}
function setupBoutique() {
  $('snow').innerHTML = range(22)
    .map(
      (i) =>
        `<i style="left:${(i * 47) % 100}%;animation-delay:-${i * 0.91}s;animation-duration:${6 + (i % 6)}s"></i>`,
    )
    .join('');
  seasonHeader();
  setInterval(() => {
    if (document.body.classList.contains('christmas') !== festive()) updateBoutique();
  }, 30000);
  for (const name of ['event', 'shop', 'bag']) $(name).onclick = () => openBoutique(name);
  modal.addEventListener('close', () => {
    if (!modal.open) {
      leaveBoutique();
      resumeTab = '';
    }
  });
}
function resumeBoutique() {
  const next = resumeTab;
  resumeTab = '';
  if (next) openBoutique(next);
}
function leaveBoutique() {
  draft = null;
  tab = '';
  detail = -1;
  notice = '';
  modal.classList.remove('boutique');
}
function openBoutique(page) {
  if (busy) return;
  sound('click');
  box('Purrfect Bakery', '<div id="storeBody"></div>');
  modal.classList.add('boutique');
  tab = page;
  detail = -1;
  notice = '';
  $('storeBody').onclick = shopClick;
  updateBoutique(true);
}
function treeScene(lights) {
  const n = Math.min(30, lights);
  let chains = '',
    bulbs = '',
    index = 0;
  for (const [y, width, total] of [
    [152, 77, 9],
    [124, 62, 8],
    [96, 50, 6],
    [70, 35, 4],
    [47, 20, 3],
  ]) {
    chains += `<path d="M${132 - width} ${y}q${width} 22 ${width * 2} 0" fill="none" stroke="#326760" stroke-width="2.8"/>`;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1),
        x = 132 + (t * 2 - 1) * width,
        b = y + 44 * t * (1 - t),
        on = index < n;
      bulbs += `<g transform="translate(${x} ${b})">${on ? '<circle class="lit" r="10" fill="#ffef98" opacity=".36"/>' : ''}<circle r="5.6" stroke="${on ? '#fff9d6' : '#34675e'}" stroke-width="1.8" fill="${on ? ['#ff8091', '#ffcf4e', '#9cfaff'][index % 3] : '#80b59f'}"/><circle cx="-1" cy="-2" r="1.6" fill="#fff" opacity=".8"/></g>`;
      index++;
    }
  }
  return `<div class="scene"><svg viewBox="0 0 360 202" aria-label="${n} of 30 bulbs lit" role="img">
  <g fill="#fffaf0">${range(39)
    .map(
      (i) =>
        `<circle cx="${(i * 53 + 10) % 360}" cy="${(i * 31 + 12) % 165}" r="${(i % 3) * 0.65 + 1}"/>`,
    )
    .join('')}</g>
  <path d="M0 153Q73 125 202 156T360 127V203H0" fill="#acdeea"/>
  <path d="M0 166Q90 135 245 165Q320 178 360 158V208H0" fill="#fffbf2"/>
  <ellipse cx="145" cy="188" rx="107" ry="9" fill="#d2e7ec"/>
  <g stroke="#613b31" stroke-width="3.3" stroke-linejoin="round"><rect x="114" y="158" width="36" height="33" rx="6" fill="#ac7559"/>
  ${[
    [172, 99, 59],
    [136, 79, 45],
    [100, 60, 30],
    [69, 43, 20],
  ]
    .map(
      ([y, w, top]) =>
        `<path d="M132 ${top}Q${132 - w * 0.6} ${y - 23} ${132 - w} ${y - 7}Q${132 - w - 11} ${y + 15} 132 ${y}Q${143 + w} ${y + 15} ${132 + w} ${y - 7}Q${132 + w * 0.6} ${y - 23} 132 ${top}" fill="#56b893"/>`,
    )
    .join('')}
  <path d="M132 20L156 48Q147 48 141 43Q137 55 124 44Q118 51 108 48Z" fill="#fff9ee" stroke="none"/>
  ${chains}${bulbs}
  <use href="#star" x="112" y="1" width="40" height="40" fill="${n === 30 ? '#ffcd45' : '#fff3c9'}" class="${n === 30 ? 'lit' : ''}"/>
  <use href="#parcel" x="36" y="148" width="46" height="46"/><use href="#parcel" x="72" y="160" width="33" height="33"/></g>
  </svg><img src="santa.png" alt=""><b>${n} / 30 lights</b></div>`;
}
const isOwned = (id) => Bakery.owns(bakery, id);
const exemplar = (id) => sprite([0, 1, 2, 8, 9, 10], id, id === 9 || id === 12 ? 2 : 0);
function skinCard(id) {
  const owned = isOwned(id),
    editing = draft !== null && tab === 'bag';
  const active = (editing ? draft : palette()).includes(id);
  const label =
    editing || tab === 'bag'
      ? ''
      : owned
        ? 'Owned'
        : id < 10
          ? Bakery.thresholds[id - 6] + ' lights'
          : icon('cookie') + Bakery.prices[id - 10];
  return `<button data-cat="${id}" style="--flavor:${flavors[id][0]}" class="skinCard ${active ? 'wearing' : ''}" ${editing ? 'aria-pressed="' + active + '"' : tab === 'bag' && active ? 'aria-label="' + skins[id] + ' equipped"' : ''}>
    ${editing || (tab === 'bag' && active) ? '<i aria-hidden="true">' + (active ? '✓' : '') + '</i>' : ''}${exemplar(id)}<strong>${skins[id]}</strong>${label ? '<span>' + label + '</span>' : ''}</button>`;
}
function treePanel() {
  const n = bakery?.winter || 0,
    next = Bakery.thresholds.findIndex((v) => v > n);
  if (bakery) write('seen-' + profileKey, n);
  return `${treeScene(n)}<div class="treeTalk"><strong>${!festive() ? 'The tree is resting' : next < 0 ? 'All four cats are yours!' : Bakery.thresholds[next] - n + ' more ' + (Bakery.thresholds[next] - n === 1 ? 'light' : 'lights') + ' for ' + skins[next + 6]}</strong><p>${festive() ? 'Clear a line to light a bulb and unlock rewards.' : 'Christmas collection'}</p></div>
  <div class="cats gifts">${[6, 7, 8, 9].map(skinCard).join('')}</div>
  <p class="dates">18 Dec – 6 Jan</p>`;
}
function storePanel() {
  return `<div class="shopLayout"><div class="bakerySign">
    <i class="canopy"></i>${icon('glint')}${icon('glint')}${icon('berry')}
    <div><small>COOKIE SHOP</small><strong>Fresh from<br>the oven</strong><span>${icon('cookie')} +5 per line</span></div>
    <img alt="" src="${standardImage}">
  </div><div class="sweets"><h3>Bakery favourites</h3><div class="cats">${range(6)
    .map((i) => skinCard(i + 10))
    .join('')}</div></div></div>`;
}
function wardrobe() {
  const all = Bakery.available(bakery);
  const edit = draft !== null;
  return `<div class="mix"><span>${edit ? draft.length + ' selected' : all.length + ' / ' + skins.length + ' owned'}</span>
    <div>${edit ? '<button data-do="all">All</button><button data-do="none">Clear</button>' : '<button data-do="edit">Edit mix</button>'}</div></div>
    <div class="cats closet">${all.reverse().map(skinCard).join('')}</div>`;
}
function detailPanel() {
  const id = detail,
    owned = isOwned(id),
    wear = palette().length === 1 ? palette()[0] : -1;
  const cost = Bakery.prices[id - 10],
    short = cost - (bakery ? Bakery.coins(bakery) : 0);
  let cta = '';
  if (owned)
    cta =
      wear === id
        ? '<p>✓ Equipped</p>'
        : '<button class="action" data-do="equip">Equip ' + skins[id] + '</button>';
  else if (id < 10)
    cta =
      '<p>' +
      (festive() ? 'Unlock at ' + Bakery.thresholds[id - 6] + ' lights.' : 'Event ended.') +
      '</p>';
  else if (bakery)
    cta =
      short > 0
        ? '<p>Clear ' + Math.ceil(short / 5) + (short <= 5 ? ' more line.</p>' : ' more lines.</p>')
        : '<button class="action" data-do="buy">Buy for ' + cost + ' Cookies</button>';
  return `<div class="detail"><button class="backLink" data-do="back">‹ Back</button><h3>${skins[id]}</h3>
    <div class="model">${exemplar(id)}</div><div class="shapes">${[[0, 8, 16, 17], [0, 1, 2, 3], [0, 1, 2, 9], [0]].map((c) => sprite(c, id, 1)).join('')}</div>
    <p>${id < 6 ? 'Bakery classic' : id < 10 ? 'Christmas 2026 · Exclusive' : owned ? 'Permanent skin' : icon('cookie') + cost + ' Cookies'}</p>${cta}</div>`;
}
function updateBoutique(reset = false) {
  seasonHeader();
  if (!tab || !modal.open || !$('storeBody')) return;
  const prev = $('storeScroll')?.scrollTop || 0;
  const titles = { event: 'Giving Tree', bag: 'Inventory', shop: 'Cookie Shop' };
  $('content').querySelector('h2').textContent = titles[tab];
  const guest = !user;
  const balance = bakery ? fmt(Bakery.coins(bakery)) : '—';
  const info = guest
    ? !service
      ? '<div class="invite">Offline preview</div>'
      : `<div class="invite"><span>Sign in to earn rewards.</span><button data-do="login">Sign in</button></div>`
    : problem
      ? `<div class="invite"><span>${problem}</span><button data-do="retry">Retry</button></div>`
      : !bakery || !connected
        ? '<p class="tip">Syncing…</p>'
        : '';
  const panel =
    detail >= 0
      ? detailPanel()
      : tab === 'event'
        ? treePanel()
        : tab === 'shop'
          ? storePanel()
          : wardrobe();
  const body = $('storeBody');
  const edit = draft !== null && tab === 'bag';
  body.innerHTML = `<div class="shelf"><div>${['event', 'bag', 'shop'].map((k, i) => `<button data-tab="${k}" aria-pressed="${k === tab}">${icon(['parcel', 'paw', 'cookie'][i])}${['Tree', 'Inventory', 'Shop'][i]}</button>`).join('')}</div><span aria-label="${balance} Cookies">${icon('cookie')}${balance}</span></div>
  <div id="storeScroll"><div class="counter">${info}<div class="notice" role="status">${notice}</div><div class="page-${tab} ${detail >= 0 ? 'inspecting' : ''}">${panel}</div></div></div>
  ${edit ? '<div class="mixFooter"><button data-do="cancel">Cancel</button><button data-do="mix" ' + (!draft.length ? 'disabled' : '') + '>Save mix (' + draft.length + ')</button></div>' : ''}`;
  for (const b of body.querySelectorAll('[data-do="buy"],[data-do="equip"],[data-do="mix"]')) {
    if (saving || (!guest && (!connected || !bakery || problem))) b.disabled = true;
  }
  $('storeScroll').scrollTop = reset ? 0 : prev;
  if (tab === 'event' && detail === -1) $('giftDot').hidden = true;
}
async function shopClick(e) {
  const b = e.target.closest('button');
  if (!b || saving || b.disabled) return;
  const action = b.dataset.do;
  sound('click');
  notice = '';
  if (b.dataset.tab) {
    draft = null;
    tab = b.dataset.tab;
    detail = -1;
  } else if (b.dataset.cat !== undefined) {
    const id = Number(b.dataset.cat);
    if (draft !== null && tab === 'bag') {
      if (!isOwned(id)) return;
      draft = draft.includes(id) ? draft.filter((i) => i !== id) : draft.concat(id);
      updateBoutique();
      $('storeBody')
        .querySelector('[data-cat="' + id + '"]')
        ?.focus({ preventScroll: true });
      return;
    }
    detail = id;
  } else if (['edit', 'all', 'none', 'cancel'].includes(action)) {
    draft =
      action === 'cancel'
        ? null
        : action === 'all'
          ? Bakery.available(bakery)
          : action === 'none'
            ? []
            : palette();
    if (action === 'edit' && draft.length === Bakery.available(bakery).length) draft = [];
    updateBoutique();
    return;
  } else if (action === 'back') {
    detail = -1;
  } else if (action === 'login') {
    resumeTab = tab;
    account();
    return;
  } else if (action === 'retry') {
    unsubscribeBag?.();
    unsubscribeClock?.();
    problem = '';
    startBakery();
    flushEarned();
  } else if (['equip', 'buy', 'mix'].includes(action)) {
    const id = action === 'mix' ? -1 : detail;
    if (action === 'mix' && !draft?.length) return;
    const type =
      action === 'buy'
        ? 'buy'
        : action === 'mix' && draft.length < Bakery.available(bakery).length
          ? 'mix'
          : 'equip';
    const request = { type, id, ids: draft?.slice() };
    if (!user) {
      const next = Bakery.apply(null, request);
      if (next && type !== 'buy') {
        pref.theme = next.wear;
        pref.mix = next.mix;
        draft = null;
        save();
        drawTray();
        drawCats(game.pieces);
        tab = 'bag';
        detail = -1;
      } else return;
    } else {
      if (!bakery || !connected || problem) return;
      const uid = user.uid,
        screen = $('storeBody');
      saving = true;
      notice = 'Saving…';
      updateBoutique();
      try {
        const result = await service.transact(uid, (old) => Bakery.apply(old, request));
        if (profileKey !== uid || screen !== $('storeBody') || !modal.open) return;
        if (!result.committed) {
          notice = 'Collection changed. Try again.';
        } else {
          if (type === 'buy') {
            notice = skins[id] + ' joined your inventory!';
            sound('boost');
          } else {
            draft = null;
            notice = id < 0 ? 'Mix saved!' : skins[id] + ' equipped!';
            tab = 'bag';
            detail = -1;
            sound('deal');
          }
        }
      } catch {
        if (profileKey === uid && screen === $('storeBody')) notice = 'Couldn’t save. Try again.';
      } finally {
        if (profileKey === uid) {
          saving = false;
          updateBoutique();
        }
      }
    }
  }
  updateBoutique(true);
}
