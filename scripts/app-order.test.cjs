const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { orderApps } = require('../app-order.js');
const root = path.join(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'public-apps.js'), 'utf8'), context);
const registry = JSON.parse(JSON.stringify(context.window.PUBLIC_APPS));
const app = (p, day, extra) => ({ path: p, added: `2026-01-0${day}T10:00:00+07:00`, ...extra });
const seen = list => orderApps(list).map(a => a.number + a.path);

test('newest is first, the first ever is number 1, input order does not matter', () => {
  const list = [app('b', 2), app('c', 3), app('a', 1)];
  assert.deepEqual(seen(list), ['3c', '2b', '1a']);
  assert.deepEqual(seen(list.toReversed()), ['3c', '2b', '1a']);
});
test('dates compare as moments across time zones; ties go by path; no date is newest', () => {
  assert.deepEqual(seen([{ path: 'late', added: '2026-01-01T04:00:00Z' }, app('early', 1)]), ['2late', '1early']);
  assert.deepEqual(seen([app('02', 1), app('01', 1)]), ['202', '101']);
  assert.deepEqual(seen([{ path: 'x' }, app('a', 1)]), ['2x', '1a']);
});
test('order: N gives an app number N and the others close up', () => {
  assert.deepEqual(seen([app('a', 1), app('b', 2), app('c', 3), app('d', 4, { order: 2 })]), ['4c', '3b', '2d', '1a']);
  assert.deepEqual(seen([app('a', 1, { order: 99 }), app('b', 2)]), ['2a', '1b']);
});
test('the real registry: numbers run 1..N once each; first and recovered neighbours hold', () => {
  const apps = orderApps(registry);
  assert.deepEqual(apps.map(a => a.number), apps.map((_, i) => apps.length - i));
  const at = p => apps.find(a => a.path === p).number;
  assert.equal(at('levels/01-smiley-paths/'), 1);
  assert.ok(at('explore/lattice-gardens/') > at('explore/inward-pressure/'));
  assert.equal(new Set(registry.filter(a => a.order).map(a => a.order)).size, registry.filter(a => a.order).length);
});
