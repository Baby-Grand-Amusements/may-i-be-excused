const test = require('node:test');
const assert = require('node:assert/strict');
const { table } = require('./bots.js');

test('a careful diner gets through every course', () => {
  for (const r of table({ react: 0.45 }, 120)) assert.ok(r.won > 0.97, JSON.stringify(r));
});
test('a slow diner is in real trouble', () => {
  const rows = table({ react: 1.8 }, 120);
  assert.ok(rows.every(r => r.won < 0.35), JSON.stringify(rows));
});
test('each course is a short sitting, not a slog', () => {
  for (const r of table({ react: 0.8, push: 0.85 }, 120)) assert.ok(r.secs >= 30 && r.secs <= 130, JSON.stringify(r));
});
