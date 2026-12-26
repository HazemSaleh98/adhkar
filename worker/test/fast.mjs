import assert from 'node:assert';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runCron } from '../src/index.js';
import { hijriFromGregorian } from '../src/hijri.js';

const sq = new DatabaseSync(':memory:');
sq.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const DB = { prepare(sql) { const st = sq.prepare(sql); return { a: [], bind(...a) { this.a = a; return this; },
  async run() { const r = st.run(...this.a); return { meta: { changes: r.changes } }; },
  async first() { return st.get(...this.a) || null; }, async all() { return { results: st.all(...this.a) }; } }; } };
const env = { DB, ALLOW_ORIGIN: 'https://hazemsaleh98.github.io' };

const CAIRO = { tz: 'Africa/Cairo', lat: 30.0444, lon: 31.2357, method: 'egypt' };
function seed(extra = {}) {
  sq.exec('DELETE FROM subs; DELETE FROM custom;');
  const row = { id: 'IDIDIDIDIDIDIDIDIDID', token_hash: 'h', endpoint: 'https://web.push.apple.com/x', p256dh: 'p', auth: 'a',
    tz: CAIRO.tz, interval: 0, win_from: '08:00', win_to: '22:00', lat: CAIRO.lat, lon: CAIRO.lon, method: CAIRO.method,
    moff: 0, eoff: 0, mman: 0, eman: 0, fixed: '[]', morning: '05:31', evening: '17:02',
    sahoor: null, iftar: null, ashr: null, done_m: '', done_e: '', sent_m: '', sent_e: '',
    fast_night: 1, sent_f: '', last_sent_ms: 0, last_ok_ms: Date.now(), fail: 0, created_ms: Date.now(), ...extra };
  const cols = Object.keys(row);
  sq.prepare(`INSERT INTO subs (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((k) => row[k]));
}
const cairo = (y, m, d, hh, mm) => Date.UTC(y, m - 1, d, hh - 2, mm); // Cairo = UTC+2 in winter
async function run(y, m, d, hh, mm) {
  const sent = [];
  const n = await runCron(env, cairo(y, m, d, hh, mm), async (s, payload) => { sent.push(payload); return 201; });
  return { sent, n };
}
let bad = 0;
const check = async (label, y, m, d, hh, mm, expect) => {
  seed();
  const { sent } = await run(y, m, d, hh, mm);
  const ok = expect === null ? sent.length === 0 : (sent.length === 1 && expect(sent[0]));
  if (!ok) { bad++; console.log('FAIL', label, '->', JSON.stringify(sent)); }
  else console.log('ok  ', label, '->', sent.length ? sent[0].title + ' | ' + sent[0].body.slice(0, 40) + '…' : '(nothing)');
};

// Sunday night before Monday 28 Dec 2026 (18:03 Cairo)
await check('Sun 27 Dec 18:03 -> Monday fast', 2026, 12, 27, 18, 3, (p) => p.title === 'بكرة الاثنين — يوم صيام');
// One minute too early
await check('Sun 27 Dec 18:02 -> too early', 2026, 12, 27, 18, 2, null);
// Saturday night -> Sunday is not a fast day
await check('Sat 26 Dec 18:03 -> nothing', 2026, 12, 26, 18, 3, null);
// Wednesday night before Thursday 31 Dec
await check('Wed 30 Dec 18:05 -> Thursday fast', 2026, 12, 30, 18, 5, (p) => p.title === 'بكرة الخميس — يوم صيام');
// Wednesday 20 Jan 2027 night: tomorrow is Thursday 13 Sha'ban -> both reasons, one notification
await check('Wed 20 Jan 18:21 -> Thu 13 (both)', 2027, 1, 20, 18, 21, (p) => p.title === 'بكرة الخميس ١٣ — يوم صيام وأيام بيض' && p.body.startsWith('أمرنا رسول الله'));
// Thursday 21 Jan night: tomorrow Friday 14 Sha'ban -> white day only
await check('Thu 21 Jan 18:22 -> 14 white', 2027, 1, 21, 18, 22, (p) => p.title === 'بكرة ١٤ — من الأيام البيض');
// Already sent tonight
seed({ sent_f: '2026-12-27' });
{
  const { sent } = await run(2026, 12, 27, 18, 3);
  if (sent.length) { bad++; console.log('FAIL already-sent fired again'); } else console.log('ok   already sent tonight -> no duplicate');
}
// Toggle off
seed({ fast_night: 0 });
{
  const { sent } = await run(2026, 12, 27, 18, 3);
  if (sent.length) { bad++; console.log('FAIL toggle off still fired'); } else console.log('ok   toggle off -> nothing');
}
// Ramadan: 1 Ramadan 1448 = 8 Feb 2027, so the night of 7 Feb must be silent
assert.deepStrictEqual(hijriFromGregorian(2027, 2, 8), { y: 1448, m: 9, d: 1 });
await check('Mon 7 Feb night -> Ramadan starts, nothing', 2027, 2, 7, 18, 37, null);
// Eid al-Fitr: 1 Shawwal 1448 = 9 Mar 2027, night of 8 Mar must be silent
assert.deepStrictEqual(hijriFromGregorian(2027, 3, 9), { y: 1448, m: 10, d: 1 });
await check('Mon 8 Mar night -> Eid al-Fitr, nothing', 2027, 3, 8, 18, 7, null);
// Eid al-Adha and Tashreeq: find 10 Dhul-Hijjah 1448 and check the night before it
let adha = null;
for (let t = Date.UTC(2027, 3, 1); t < Date.UTC(2027, 7, 1); t += 864e5) {
  const g = new Date(t), h = hijriFromGregorian(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate());
  if (h && h.m === 12 && h.d === 10) { adha = { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() }; break; }
}
console.log('      (10 Dhul-Hijjah 1448 =', adha.y + '-' + adha.m + '-' + adha.d + ')');
await check('night before Eid al-Adha -> nothing', adha.y, adha.m, adha.d - 1, 19, 30, null);

// A five-minute cadence on the same row must not also fire beside the fasting reminder.
{
  seed({ interval: 5 });
  const { sent } = await run(2026, 12, 27, 18, 3);
  if (sent.length === 1 && sent[0].title === 'بكرة الاثنين — يوم صيام') console.log('ok   cadence 5 min: only the fasting reminder at that minute');
  else { bad++; console.log('FAIL cadence clash ->', JSON.stringify(sent.map((p) => p.title))); }
}
console.log(bad ? `\n${bad} FAILED` : '\nALL PASS');
process.exit(bad ? 1 : 0);
