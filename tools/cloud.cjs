// Bundle this adapter for the browser. The optional emulator connections are test-only.
const { initializeApp } = require('firebase/app');
const {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} = require('firebase/auth');
const {
  getDatabase,
  ref,
  get,
  runTransaction,
  onValue,
  query,
  orderByChild,
  limitToLast,
} = require('firebase/database');
function connect(config, configure) {
  const app = initializeApp(config),
    auth = getAuth(app),
    db = getDatabase(app);
  if (configure) configure(auth, db);
  const table = 'purrfectV2/scores',
    listing = ref(db, table);
  const profile = (uid) => ref(db, table + '/' + uid);
  return {
    observe: (fn) => onAuthStateChanged(auth, fn),
    current: () => auth.currentUser,
    async register(email, password, name, created) {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await created?.(cred.user.uid);
      await updateProfile(cred.user, { displayName: name });
      return cred.user;
    },
    login: async (email, password) =>
      (await signInWithEmailAndPassword(auth, email, password)).user,
    logout: () => signOut(auth),
    reset: (email) => sendPasswordResetEmail(auth, email),
    rename: async (name) => updateProfile(auth.currentUser, { displayName: name }),
    online: (fn) => onValue(ref(db, '.info/connected'), (s) => fn(s.val() === true)),
    watch: (uid, fn, err) => onValue(profile(uid), (s) => fn(s.val()), err),
    watchBakery: (uid, fn, err) =>
      onValue(ref(db, 'purrfectV2/bakeries/' + uid), (s) => fn(s.val()), err),
    clock: (fn) => onValue(ref(db, '.info/serverTimeOffset'), (s) => fn(s.val() || 0)),
    async transact(uid, update) {
      if (auth.currentUser?.uid !== uid) throw Error('Account changed');
      return runTransaction(
        ref(db, 'purrfectV2/bakeries/' + uid),
        (old) => (auth.currentUser?.uid === uid ? update(old) : undefined),
        { applyLocally: false },
      );
    },
    async record(uid, name, score) {
      if (uid !== auth.currentUser?.uid) throw new Error('Account changed');
      if (!score) score = (await get(profile(uid))).val()?.score || 0;
      return runTransaction(
        profile(uid),
        (old) => {
          const highest = Math.max(old?.score || 0, score);
          if (!highest || (old?.score === highest && old.name === name)) return;
          return { name, score: highest };
        },
        { applyLocally: false },
      );
    },
    leaderboard(fn, err) {
      return onValue(
        query(listing, orderByChild('score'), limitToLast(50)),
        (snap) => {
          const list = [];
          snap.forEach((child) => {
            const { score, name } = child.val() || {};
            if (Number.isSafeInteger(score) && typeof name === 'string')
              list.push({ uid: child.key, name, score });
          });
          fn(list.reverse());
        },
        err,
      );
    },
  };
}
module.exports = { connect };
