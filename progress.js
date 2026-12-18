'use strict';
// Claim a local run only from the successful create-user callback. A single
// guest-slot write retires its device ID and binds the snapshot to one UID.
// Finishing this write can be retried after a reload without a second import.
const Progress = (() => {
  const guest = 'v3-guest';
  function finish(read, write) {
    const row = read(guest);
    if (!row?.claim) return true;
    const { uid, run } = row.claim;
    const dest = 'v3-' + uid;
    const existing = read(dest);
    if (!existing?.imported && !existing?.best && !existing?.game?.score) {
      if (!write(dest, { ...run, imported: true })) return false;
    }
    // Always retain a guest slot so a pre-v3 backup cannot reappear.
    return write(guest, { retired: row.claim.device });
  }
  function claim(read, write, uid, token) {
    const data = read(guest);
    if (
      !uid ||
      uid === 'guest' ||
      !token ||
      data?.ledger?.device !== token ||
      !data.game ||
      (!data.best && !data.game.score && !data.undo && !data.game.pieces.length)
    )
      return false;
    const old = read('v3-' + uid);
    if (old?.imported || old?.game?.score || old?.best) return false;
    // Never import a wallet, purchases, pending receipts or account preferences.
    const { game, undo, best } = data;
    const run = { game, best: Math.max(game.score, best || 0), undo };
    if (!write(guest, { claim: { uid, run, device: token } })) return false;
    finish(read, write);
    return true;
  }
  function save(read, write, key, run) {
    const dest = 'v3-' + key,
      previous = read(dest);
    if (key === 'guest') {
      if (
        previous?.claim ||
        (previous?.retired &&
          (previous.retired === run.ledger.device || run.best || run.game.score || run.undo))
      )
        return false;
      if (previous?.ledger && previous.ledger.device !== run.ledger.device) return false;
    } else {
      if (read(guest)?.claim?.uid === key) return false;
      if (previous?.imported && !run.imported) return false;
    }
    return write(dest, run);
  }
  return { claim, save, finish };
})();
if (typeof module !== 'undefined') module.exports = Progress;
