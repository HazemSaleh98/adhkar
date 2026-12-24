import assert from 'node:assert';
import { dueCustom } from '../src/schedule.js';
import { validate, runCron } from '../src/index.js';

// --- dueCustom: one reminder per item, at its own local minute, once a day ---
const t = Date.UTC(2026, 11, 23, 6, 0); // 08:00 Cairo (UTC+2 in December)
const items = [{ idx: 'm1', t: '08:00', done_day: '' }];
assert.equal(dueCustom(items, t, 'Africa/Cairo').item.idx, 'm1');
assert.equal(dueCustom(items, Date.UTC(2026, 11, 23, 6, 1), 'Africa/Cairo').item.idx, 'm1'); // 08:01, a late cron run still sends
assert.equal(dueCustom(items, Date.UTC(2026, 11, 23, 6, 15), 'Africa/Cairo').item.idx, 'm1'); // 08:15, last minute of the window
assert.equal(dueCustom(items, Date.UTC(2026, 11, 23, 6, 16), 'Africa/Cairo'), null); // 08:16, window closed
assert.equal(dueCustom([{ ...items[0], done_day: '2026-12-23' }], t, 'Africa/Cairo'), null); // already sent today
assert.equal(dueCustom([{ ...items[0], done_day: '2026-12-22' }], t, 'Africa/Cairo').item.idx, 'm1'); // sent yesterday
assert.equal(dueCustom([], t, 'Africa/Cairo'), null);
assert.equal(dueCustom([{ idx: 'm2', t: '08:00', done_day: '' }, { idx: 'm3', t: '20:30', done_day: '' }], Date.UTC(2026, 11, 23, 18, 30), 'Africa/Cairo').item.idx, 'm3');
console.log('PASS dueCustom: own minute, once a day, several items');

// --- validate(): the app may only send an id and a time, never the dhikr text ---
const base = { subscription: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'B'.repeat(88), auth: 'A'.repeat(22) } }, settings: { tz: 'Africa/Cairo' } };
assert.equal(validate(base), null);
assert.equal(validate({ ...base, settings: { ...base.settings, custom: [{ i: 'm1', t: '08:00' }] } }), null);
assert.equal(validate({ ...base, settings: { ...base.settings, custom: [{ i: 'm1', t: '08:00', b: 'سبحان الله' }] } }), null); // extra text is simply ignored
assert.equal(validate({ ...base, settings: { ...base.settings, custom: [{ i: 'm1', t: '8:00' }] } }), 'bad custom time');
assert.equal(validate({ ...base, settings: { ...base.settings, custom: [{ i: 'a b', t: '08:00' }] } }), 'bad custom id');
assert.equal(validate({ ...base, settings: { ...base.settings, custom: new Array(21).fill({ i: 'm', t: '08:00' }) } }), 'bad custom');
console.log('PASS validate: custom list carries an id and a time only');

// --- runCron: a nudge goes out at the item minute, changes day to day, and stores no text ---
function mockDb(subs, customs) {
  const calls = [];
  const exec = (sql, args) => {
    calls.push({ sql, args });
    if (sql.startsWith('SELECT * FROM subs')) return { results: subs };
    if (sql.startsWith('SELECT * FROM custom')) return { results: customs };
    if (sql.startsWith('SELECT idx FROM custom')) return { results: customs.map((c) => ({ idx: c.idx })) };
    if (sql.startsWith('UPDATE custom')) { const it = customs.find((c) => c.idx === args[2]); if (it) it.done_day = args[0]; }
    return { results: [], meta: { changes: 1 } };
  };
  const mk = (sql, args) => ({ all: async () => exec(sql, args), run: async () => exec(sql, args), first: async () => (exec(sql, args).results || [])[0] });
  return { calls, prepare: (sql) => ({ ...mk(sql, []), bind: (...args) => mk(sql, args) }) };
}
const mkSubs = () => [{ id: 's1', token_hash: 'h', endpoint: 'https://web.push.apple.com/abc', p256dh: 'k', auth: 'a', tz: 'Africa/Cairo', interval: 0, win_from: null, win_to: null, fixed: '[]', morning: null, evening: null, done_m: '', done_e: '', sahoor: null, iftar: null, ashr: null, done_s: '', done_i: '', done_a: '', last_sent_ms: 0, last_ok_ms: t, fail: 0 }];
const mkCustoms = () => [{ sub_id: 's1', idx: 'm1', t: '08:00', done_day: '' }];

const customs = mkCustoms();
const sent = [];
const db = mockDb(mkSubs(), customs);
const n = await runCron({ DB: db }, t, async (sub, payload) => { sent.push(payload); return 201; });
assert.equal(n, 1);
assert.equal(sent.length, 1);
assert.ok(sent[0].body && !sent[0].body.includes('سبحان'), 'the push carries no dhikr text');
assert.equal(sent[0].tag, 'adhkar-c-m1-2026-12-23');
assert.equal(customs[0].done_day, '2026-12-23');
assert.equal(customs[0].body, undefined, 'the row keeps no text');
// nothing in the SQL the worker runs carries a text column any more
assert.ok(!db.calls.some((c) => /INSERT INTO custom[^)]*body/.test(c.sql)), 'no text column written');
console.log('PASS runCron: a generic nudge at the item minute, no dhikr text on the server');

// the same minute again: nothing to send
const sent2 = [];
assert.equal(await runCron({ DB: mockDb(mkSubs(), customs) }, t, async (s, p) => { sent2.push(p); return 201; }), 0);
assert.equal(sent2.length, 0);

// the wording changes from one day to the next
const dayA = [], dayB = [];
await runCron({ DB: mockDb(mkSubs(), mkCustoms()) }, t, async (s, p) => { dayA.push(p.body); return 201; });
await runCron({ DB: mockDb(mkSubs(), mkCustoms()) }, Date.UTC(2026, 11, 24, 6, 0), async (s, p) => { dayB.push(p.body); return 201; });
assert.notEqual(dayA[0], dayB[0]);
assert.ok(dayA[0].length > 10 && dayB[0].length > 10);
console.log('PASS copy: the nudge reads differently the next day');
