// The one place that decides the order and the numbers of apps on the home page.
// Input: the entries of public-apps.js. Output: new entries, newest first, each with `number`.
// 1. Apps line up by `added`; the first ever is 1. Same moment: by path. No valid date: newest.
// 2. An app with `order: N` is then moved to number N and the rest close up around it.
// Nothing here reads edit times, so changing an app never moves it.
(root => {
  function orderApps(apps) {
    const time = a => { const t = Date.parse(a.added); return Number.isNaN(t) ? Infinity : t; };
    const placed = a => Number.isInteger(a.order) && a.order > 0;
    const line = apps.filter(a => !placed(a)).sort((a, b) => {
      const x = time(a), y = time(b);
      return x === y ? (a.path < b.path ? -1 : 1) : x < y ? -1 : 1;
    });
    apps.filter(placed).sort((a, b) => a.order - b.order).forEach(a => line.splice(a.order - 1, 0, a));
    return line.map((a, i) => ({ ...a, number: i + 1 })).reverse();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { orderApps };
  else root.orderApps = orderApps;
})(globalThis);
