'use strict';
let service,
  user = null,
  watchStop,
  onlineStop,
  rankingStop,
  scoreTimer,
  rankingTimer,
  deferredProfile;
let connected = false,
  lastCloud = 0,
  cloudMessage = '',
  signing = false;
const validName = (name) => /^[A-Za-z0-9_]{3,16}$/.test(name || '');
const nickname = () => (validName(user?.displayName) ? user.displayName : 'Baker');
const main = document.querySelector('main');
function enterGame() {
  inGame = true;
  document.body.classList.remove('at-home');
  main.hidden = false;
  $('home').hidden = true;
}
function home() {
  if (busy) return;
  inGame = false;
  dismiss();
  resetPointer();
  save();
  stats();
  $('fx').replaceChildren();
  main.hidden = true;
  $('home').hidden = false;
  document.body.classList.add('at-home');
  sound('click');
  if (user) queueScore(0);
}
$('toMenu').onclick = home;
$('play').onclick = () => {
  if (game.over) {
    enterGame();
    render();
    endScreen();
    return;
  }
  enterGame();
  render();
  sound('deal');
  say(normal);
};
$('menuHelp').onclick = () => $('help').click();
$('menuSettings').onclick = settings;
setupBoutique();
function stopRanking() {
  rankingStop?.();
  rankingStop = null;
  clearTimeout(rankingTimer);
}
modal.addEventListener('close', stopRanking);
const authError = (e) =>
  ({
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'This email is already in use. Try signing in.',
    'auth/weak-password': 'Choose a stronger password with at least six characters.',
    'auth/password-does-not-meet-requirements':
      'Use a stronger password that meets the project policy.',
    'auth/too-many-requests': 'Too many attempts. Please wait a little and try again.',
    'auth/network-request-failed': 'Check your internet connection and try again.',
    'auth/operation-not-allowed': 'Enable Email/Password in Firebase Authentication.',
    'auth/invalid-api-key': 'Check the project key in config.js.',
    'auth/unauthorized-domain': 'This host is not authorized by Firebase.',
    'auth/user-disabled': 'This account is disabled.',
    'auth/invalid-credential': 'Check your email and password.',
    'auth/user-not-found': 'Check your email and password.',
    'auth/wrong-password': 'Check your email and password.',
  })[e.code] || 'Could not finish this request. Please try again.';
const dbError = 'Score sync unavailable. Check your connection and Firebase database rules.';
function cloudStatus() {
  if ($('sync'))
    $('sync').textContent =
      cloudMessage ||
      (!connected
        ? 'Connecting to the leaderboard…'
        : lastCloud < best
          ? 'Saving your best score…'
          : 'Best score synced.');
}
function queueScore(delay = 680) {
  clearTimeout(scoreTimer);
  if (!user || !connected || lastCloud >= best || !validName(user.displayName)) return;
  const uid = user.uid;
  scoreTimer = setTimeout(async () => {
    if (user?.uid !== uid || uid !== profileKey) return;
    try {
      const result = await service.record(uid, nickname(), best);
      if (user?.uid !== uid) return;
      lastCloud = Math.max(lastCloud, result.snapshot.val()?.score || 0);
      cloudMessage = '';
    } catch {
      if (user?.uid === uid) cloudMessage = dbError;
    }
    cloudStatus();
  }, delay);
}
function changeUser(current) {
  if (busy) {
    deferredProfile = () => changeUser(current);
    return;
  }
  deferredProfile = null;
  const key = current?.uid || 'guest';
  const changed = profileKey !== key;
  if (changed) {
    // Moves are saved at commit. Never replay a stale guest tab on auth change.
    stopBakery();
    watchStop?.();
    onlineStop?.();
    stopRanking();
    clearTimeout(scoreTimer);
    connected = false;
    cloudMessage = '';
    lastCloud = 0;
    recorded = false;
    restore(key);
    render();
  }
  user = current;
  if (changed) startBakery();
  $('who').textContent = current ? nickname() : 'Sign in';
  if (changed && inGame) home();
  if (changed && modal.open && !signing) dismiss();
  if (!user) return;
  if (changed) {
    const uid = user.uid;
    onlineStop = service.online((active) => {
      if (user?.uid !== uid) return;
      connected = active;
      bakeryOnline(active);
      cloudStatus();
      if (active) queueScore(50);
    });
    watchStop = service.watch(
      uid,
      (row) => {
        if (user?.uid !== uid) return;
        lastCloud = Number.isSafeInteger(row?.score) ? row.score : 0;
        if (lastCloud > best) {
          best = lastCloud;
          save();
          stats();
        }
        cloudMessage = '';
        cloudStatus();
        queueScore();
      },
      () => {
        if (user?.uid === uid) {
          cloudMessage = dbError;
          cloudStatus();
        }
      },
    );
  }
  queueScore();
}
function account() {
  if (!service) {
    box('Accounts', '<p>Sign in on the hosted game.</p>');
    return;
  }
  if (!user) {
    authForm();
    return;
  }
  box(
    'My account',
    '<p id="emailView"></p><form id="renameForm" class="auth"><label>Leaderboard name<input id="rename" maxlength="16" minlength="3" pattern="[A-Za-z0-9_]{3,16}" required></label><p class="fine">3–16 letters, numbers or underscores.</p>' +
      btn('saveName', 'Save name') +
      '</form><p id="sync" class="fine" role="status"></p><p class="fine">Your board stays on this device.</p>' +
      btn('logout', 'Sign out', true),
  );
  $('emailView').textContent = user.email;
  $('rename').value = nickname();
  cloudStatus();
  $('renameForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('rename').value,
      uid = user.uid,
      button = $('saveName');
    button.disabled = true;
    try {
      await service.rename(name);
      changeUser(service.current());
      if (profileKey !== uid) return;
      await service.record(uid, name, best);
      if ($('sync')) $('sync').textContent = 'Name saved.';
    } catch {
      if ($('sync')) $('sync').textContent = dbError;
    } finally {
      button.disabled = false;
    }
  };
  $('logout').onclick = async () => {
    if (connected && best > lastCloud && validName(user.displayName)) {
      try {
        await Promise.race([service.record(user.uid, nickname(), best), pause(1600)]);
      } catch {}
    }
    try {
      await service.logout();
      changeUser(null);
      dismiss();
    } catch {
      if ($('sync')) $('sync').textContent = 'Sign out failed. Try again.';
    }
  };
}
function authForm(mode = 'login', initial = '') {
  const create = mode === 'create',
    reset = mode === 'reset';
  const title = create ? 'Create account' : reset ? 'Reset password' : 'Sign in';
  box(
    title,
    '<form id="auth" class="auth">' +
      (create
        ? '<label>Leaderboard name<input id="nickname" minlength="3" maxlength="16" autocomplete="nickname" required pattern="[A-Za-z0-9_]{3,16}" placeholder="PeachPaws"></label><p class="fine">3–16 letters, numbers or underscores.</p>'
        : '') +
      '<label>Email<input type="email" required id="email" autocomplete="email" placeholder="you@example.com"></label>' +
      (reset
        ? ''
        : '<label>Password<input type="password" id="password" required minlength="6" autocomplete="' +
          (create ? 'new-password' : 'current-password') +
          '" placeholder="At least 6 characters"></label>') +
      '<p class="fine" id="authNote" role="status">' +
      (reset
        ? 'Enter your email for a password reset link.'
        : create
          ? 'Your guest run and best score will move to this account.'
          : 'Your guest run stays separate.') +
      '</p>' +
      btn('authSubmit', reset ? 'Send reset link' : title) +
      '</form>' +
      btn('otherAuth', create || reset ? 'Back to sign in' : 'Create account', true) +
      (!reset && !create ? '<button class="link" id="forgot">Forgot password?</button>' : ''),
  );
  $('email').value = initial;
  $('otherAuth').onclick = () => authForm(create || reset ? 'login' : 'create', $('email').value);
  if ($('forgot')) $('forgot').onclick = () => authForm('reset', $('email').value);
  const form = $('auth'),
    note = $('authNote');
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (signing) return;
    const email = $('email').value.trim(),
      password = $('password')?.value;
    const guestTicket =
      create && profileKey === 'guest' && (best || game.score || undo || game.pieces.length)
        ? ledger.device
        : null;
    if (
      guestTicket &&
      (read('v3-guest')?.ledger?.device !== guestTicket ||
        !Progress.save(read, write, 'guest', { game, best, undo, ledger, imported: false }))
    ) {
      note.textContent = 'Guest save unavailable. Check storage and reload.';
      return;
    }
    signing = true;
    modal.querySelectorAll('button').forEach((b) => (b.disabled = true));
    note.textContent = 'One moment…';
    try {
      if (reset) {
        await service.reset(email);
        note.textContent = 'If a matching account exists, check your inbox for the reset link.';
        return;
      }
      await (create
        ? service.register(email, password, $('nickname').value, async (uid) => {
            if (!guestTicket) return;
            const take = () => Progress.claim(read, write, uid, guestTicket);
            if (navigator.locks) await navigator.locks.request('pb2-claim', take);
            else take();
          })
        : service.login(email, password));
      changeUser(service.current());
      dismiss();
      sound('deal');
      if (!validName(user?.displayName)) account();
      else resumeBoutique();
    } catch (e) {
      if (service.current() && !reset) {
        changeUser(service.current());
        account();
      } else note.textContent = authError(e);
    } finally {
      signing = false;
      if (service.current()?.uid !== user?.uid) changeUser(service.current());
      if (form.isConnected) modal.querySelectorAll('button').forEach((b) => (b.disabled = false));
      $('close').disabled = false;
    }
  };
}
function leaderboard() {
  sound('click');
  if (!user) {
    box(
      'Leaderboard',
      '<p>Sign in to see the leaderboard.</p>' +
        btn('join', 'Sign in') +
        btn('later', 'Back to menu', true),
    );
    $('join').onclick = account;
    $('later').onclick = dismiss;
    return;
  }
  box(
    'Leaderboard',
    '<div class="myBest">Your best <b id="myPoints"></b></div><p id="rankStatus" class="fine" role="status">Loading the top 50…</p><ol id="standings"></ol>',
  );
  const list = $('standings'),
    status = $('rankStatus'),
    my = $('myPoints');
  my.textContent = fmt(best);
  queueScore(0);
  rankingTimer = setTimeout(() => {
    status.textContent = 'Still connecting. Check your internet connection.';
  }, 8500);
  rankingStop = service.leaderboard(
    (rows) => {
      clearTimeout(rankingTimer);
      list.replaceChildren();
      my.textContent = fmt(best);
      status.textContent = rows.length ? 'All-time top 50' : 'No scores yet.';
      let rank = 0;
      rows.forEach((row, i) => {
        if (!i || row.score !== rows[i - 1].score) rank = i + 1;
        const li = document.createElement('li');
        if (user?.uid === row.uid) li.className = 'mine';
        const place = document.createElement('b'),
          name = document.createElement('span'),
          score = document.createElement('b');
        place.textContent = rank;
        name.textContent = row.name + (li.className ? ' (you)' : '');
        score.textContent = fmt(row.score);
        li.append(place, name, score);
        list.append(li);
      });
    },
    () => {
      clearTimeout(rankingTimer);
      status.textContent = dbError;
    },
  );
}
$('account').onclick = account;
$('ranks').onclick = leaderboard;
modal.addEventListener('cancel', (e) => {
  if (signing) e.preventDefault();
});
if (location.protocol !== 'file:') {
  try {
    service = PBCloud.connect(firebaseConfig);
    service.observe((current) => {
      if (!signing) changeUser(current);
    });
  } catch {
    service = null;
  }
}
