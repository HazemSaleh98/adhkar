import assert from 'node:assert';
import { hijriFromGregorian, ANCHOR, nextDay, weekday } from '../src/hijri.js';
// The app reads the same calendar from Intl (en-u-ca-islamic-umalqura). Every day the table can
// answer for is compared against it here: one mismatch fails the build.
const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
const icu = (t) => { const o = {}; for (const p of fmt.formatToParts(new Date(t))) o[p.type] = +p.value; return { y: o.year, m: o.month, d: o.day }; };
let n = 0, last = null;
for (let t = ANCHOR; ; t += 864e5) {
  const g = new Date(t);
  const mine = hijriFromGregorian(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate());
  if (!mine) break;
  const theirs = icu(t);
  assert.deepStrictEqual(mine, theirs, `mismatch on ${g.toISOString().slice(0, 10)}: table ${JSON.stringify(mine)} vs Intl ${JSON.stringify(theirs)}`);
  last = mine; n++;
}
console.log(`PASS Umm al-Qura table matches Intl on all ${n} days, up to ${last.y}-${last.m}-${last.d} AH`);
// spot checks that matter for the fasting reminders
assert.deepStrictEqual(hijriFromGregorian(2026, 12, 26), { y: 1448, m: 7, d: 17 }, '26 Dec 2026 = 17 Rajab 1448');
assert.deepStrictEqual(hijriFromGregorian(2027, 2, 8), { y: 1448, m: 9, d: 1 }, '8 Feb 2027 = 1 Ramadan 1448');
assert.deepStrictEqual(hijriFromGregorian(2027, 1, 21), { y: 1448, m: 8, d: 13 }, '21 Jan 2027 = 13 Shaban 1448');
assert.equal(weekday(2026, 12, 28), 1, '28 Dec 2026 is a Monday');
assert.deepStrictEqual(nextDay(2026, 12, 31), { y: 2027, m: 1, d: 1 });
console.log('PASS spot checks (Rajab 17, Ramadan 1, Shaban 13, Monday, year rollover)');
