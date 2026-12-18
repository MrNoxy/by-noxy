// Shared between the game, rules generator and tests. IDs are permanent.
const Bakery = (() => {
  const start = Date.parse('2026-12-17T22:00:00Z'),
    end = Date.parse('2027-01-06T22:00:00Z');
  const thresholds = [3, 9, 18, 30],
    prices = [35, 50, 65, 90, 110, 140];
  const season = (now) => now >= start && now < end;
  const empty = () => ({
    lines: 0,
    winter: 0,
    wear: -1,
    ...Object.fromEntries(prices.map((_, i) => ['b' + (10 + i), 0])),
  });
  const coins = (a) =>
    20 + 5 * a.lines - prices.reduce((cost, price, i) => cost + price * a['b' + (i + 10)], 0);
  const owns = (a, id) =>
    Number.isInteger(id) &&
    id >= -1 &&
    (id < 6 || (!!a && (id < 10 ? a.winter >= thresholds[id - 6] : a['b' + id] === 1)));
  // Order-independent string for a fixed subset. Missing mix means all
  // owned skins (including future unlocks), or a single legacy wear ID.
  const available = (a) => Array.from({ length: 16 }, (_, i) => i).filter((i) => owns(a, i));
  function selected(a) {
    const ids = available(a);
    if (ids.includes(a?.wear)) return [a.wear];
    const active = ids.filter((i) => a?.mix?.[i] === '1');
    return active.length ? active : ids;
  }
  function apply(old, action) {
    const a = old || empty(),
      { type, id } = action;
    if (type === 'equip' && owns(a, id)) {
      const next = { ...a, wear: id };
      delete next.mix;
      return next;
    }
    if (type === 'mix') {
      if (
        !Array.isArray(action.ids) ||
        !action.ids.length ||
        !action.ids.every((i) => i >= 0 && owns(a, i))
      )
        return;
      const ids = [...new Set(action.ids)];
      if (ids.length === 1) return apply(a, { type: 'equip', id: ids[0] });
      return {
        ...a,
        wear: -1,
        mix: Array.from({ length: 16 }, (_, i) => (ids.includes(i) ? '1' : '0')).join(''),
      };
    }
    if (
      type === 'buy' &&
      Number.isInteger(id) &&
      id >= 10 &&
      prices[id - 10] &&
      !owns(a, id) &&
      coins(a) >= prices[id - 10]
    )
      return { ...a, ['b' + id]: 1 };
    if (type === 'earn') {
      const { device, to, holiday } = action;
      const n = to - (a.paid?.[device] || 0);
      if (!Number.isInteger(n) || n <= 0 || n > 6) return;
      return {
        ...a,
        lines: a.lines + n,
        winter: a.winter + (holiday ? n : 0),
        device,
        paid: { ...a.paid, [device]: to },
      };
    }
  }
  return { start, end, season, thresholds, prices, coins, owns, empty, apply, available, selected };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Bakery;
