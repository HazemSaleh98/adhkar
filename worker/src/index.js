import { sendPush, b64u } from './webpush.js';
import { isDue, dueCustom, localParts, fastNight, FAST_AFTER } from './schedule.js';
import { calc } from './prayer.js';
// Generic texts only: the server knows nothing about the user.
const PHRASES = ['سبحان الله وبحمده، سبحان الله العظيم', 'أستغفر الله وأتوب إليه', 'لا حول ولا قوة إلا بالله', 'اللهم صلِّ وسلِّم على نبينا محمد', 'سبحان الله', 'الحمد لله', 'لا إله إلا الله', 'الله أكبر'];
const HOSTS = [/^web\.push\.apple\.com$/, /^[a-z0-9.-]+\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9.-]+\.notify\.windows\.com$/];
// Plain wording about keeping up the remembrance (no hadith quotations).
const TITLES = ['داوم على ذكر الله', 'لا تفتر عن ذكر الله', 'أكثر من ذكر الله', 'اذكر الله كثيرًا'];
const MAX_BODY = 4096;
const CUSTOM_MAX = 20;
const enc = new TextEncoder();
const hdr = (env) => ({ 'Access-Control-Allow-Origin': env.ALLOW_ORIGIN, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST,GET,OPTIONS', Vary: 'Origin', 'Cache-Control': 'no-store' });
const json = (env, o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json', ...hdr(env) } });
const okTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const sha = async (s) => b64u.enc(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rnd = (n) => b64u.enc(crypto.getRandomValues(new Uint8Array(n)));
const idOk = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(s);
export function endpointOk(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && !x.username && u.length <= 600 && HOSTS.some((r) => r.test(x.hostname)); } catch { return false; }
}
export function validate(b) {
  const s = b && b.subscription, k = s && s.keys;
  if (!s || typeof s.endpoint !== 'string' || !endpointOk(s.endpoint)) return 'bad endpoint';
  if (!k || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || !/^[A-Za-z0-9_-]{80,100}$/.test(k.p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(k.auth)) return 'bad keys';
  const st = b.settings || {};
  if (st.tz) { try { new Intl.DateTimeFormat('en', { timeZone: st.tz }); } catch { return 'bad tz'; } }
  if (st.interval != null && !(Number.isInteger(st.interval) && st.interval >= 0 && st.interval <= 1440)) return 'bad interval';
  if (st.lat != null && !(typeof st.lat === 'number' && st.lat >= -90 && st.lat <= 90)) return 'bad lat';
  if (st.lon != null && !(typeof st.lon === 'number' && st.lon >= -180 && st.lon <= 180)) return 'bad lon';
  if (st.method != null && !['egypt', 'makkah', 'mwl', 'isna'].includes(st.method)) return 'bad method';
  for (const o of [st.moff, st.eoff]) if (o != null && !(Number.isInteger(o) && o >= -180 && o <= 180)) return 'bad offset';
  for (const f of [st.mman, st.eman, st.fastnight]) if (f != null && typeof f !== 'boolean') return 'bad flags';
  for (const t of [st.from, st.to, st.morning, st.evening, st.sahoor, st.iftar, st.ashr]) if (t != null && !okTime(t)) return 'bad time';
  if (st.done != null && (typeof st.done !== 'object' || typeof st.done.m !== 'boolean' || typeof st.done.e !== 'boolean')) return 'bad done';
  if (st.custom != null) {
    if (!Array.isArray(st.custom) || st.custom.length > CUSTOM_MAX) return 'bad custom';
    for (const c of st.custom) {
      if (!c || typeof c.i !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(c.i)) return 'bad custom id';
      if (!okTime(c.t)) return 'bad custom time';
    }
  }
  return null;
}
// Keep the phone's custom reminders in step with the app: upsert what it sent, drop what it removed.
// Only the id and the time are stored: the dhikr text never leaves the phone.
// done_day is left alone so a reminder that already went out today is not sent twice.
async function putCustom(env, subId, items) {
  const keep = (items || []).map((c) => c.i.slice(0, 32));
  const { results } = await env.DB.prepare('SELECT idx FROM custom WHERE sub_id=?').bind(subId).all();
  for (const row of results || []) if (!keep.includes(row.idx)) await env.DB.prepare('DELETE FROM custom WHERE sub_id=? AND idx=?').bind(subId, row.idx).run();
  for (const c of items || []) await env.DB.prepare("INSERT INTO custom (sub_id,idx,t,done_day) VALUES (?,?,?,'') ON CONFLICT(sub_id,idx) DO UPDATE SET t=excluded.t").bind(subId, c.i.slice(0, 32), c.t).run();
}
async function readJson(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}
export async function handle(req, env, now = Date.now()) {
  const u = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: hdr(env) });
  if (u.pathname === '/vapid-public' && req.method === 'GET') return json(env, { key: env.VAPID_PUBLIC });
  if (req.method !== 'POST' || (u.pathname !== '/subscribe' && u.pathname !== '/unsubscribe' && u.pathname !== '/test')) return json(env, { error: 'not found' }, 404);
  // Browsers always send Origin on cross-site POSTs. Anything else is refused.
  if (req.headers.get('Origin') !== env.ALLOW_ORIGIN) return json(env, { error: 'forbidden' }, 403);
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json(env, { error: 'bad type' }, 415);
  const b = await readJson(req);
  if (!b || typeof b !== 'object') return json(env, { error: 'bad json' }, 400);
  // A real push to this phone, right now: the app's "جرّب إشعار" button. Needs the row's secret.
  if (u.pathname === '/test') {
    if (!idOk(b.id) || typeof b.token !== 'string' || b.token.length > 100) return json(env, { error: 'bad' }, 400);
    const row = await env.DB.prepare('SELECT * FROM subs WHERE id=? AND token_hash=?').bind(b.id, await sha(b.token)).first();
    if (!row) return json(env, { error: 'unknown subscription' }, 404);
    let st = 0;
    try { st = await sendPush({ endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth }, { title: '🔔 تجربة إشعار', body: 'لو وصلتك دي، يبقى الإشعارات شغالة على تليفونك', tag: 'adhkar-test-' + now }, env); } catch { st = 0; }
    if (st === 404 || st === 410) { await env.DB.prepare('DELETE FROM subs WHERE id=?').bind(b.id).run(); await env.DB.prepare('DELETE FROM custom WHERE sub_id=?').bind(b.id).run(); return json(env, { ok: false, status: st, gone: true }); }
    if (st >= 200 && st < 300) { await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0 WHERE id=?').bind(now, now, b.id).run(); return json(env, { ok: true, status: st }); }
    await env.DB.prepare('UPDATE subs SET fail=fail+1,last_sent_ms=? WHERE id=?').bind(now, b.id).run();
    return json(env, { ok: false, status: st });
  }
  if (u.pathname === '/unsubscribe') {
    if (!idOk(b.id) || typeof b.token !== 'string' || b.token.length > 100) return json(env, { error: 'bad' }, 400);
    const r = await env.DB.prepare('DELETE FROM subs WHERE id=? AND token_hash=?').bind(b.id, await sha(b.token)).run();
    const gone = !!(r && r.meta && r.meta.changes);
    if (gone) await env.DB.prepare('DELETE FROM custom WHERE sub_id=?').bind(b.id).run();
    return json(env, { ok: true, deleted: gone });
  }
  const err = validate(b); if (err) return json(env, { error: err }, 400);
  const s = b.subscription, st = b.settings || {}, tz = st.tz || 'Africa/Cairo';
  // done.m / done.e mean "this period's adhkar is finished today", so the reminder can be skipped.
  const day = localParts(now, tz).day, doneM = st.done && st.done.m ? day : '', doneE = st.done && st.done.e ? day : '';
  const vals = [tz, st.interval || 0, st.from || null, st.to || null, st.morning || null, st.evening || null, st.sahoor || null, st.iftar || null, st.ashr || null, doneM, doneE,
    st.lat == null ? null : st.lat, st.lon == null ? null : st.lon, st.method || null, st.moff || 0, st.eoff || 0, st.mman ? 1 : 0, st.eman ? 1 : 0];
  if (b.id != null) { // update an existing subscription (needs its secret)
    if (!idOk(b.id) || typeof b.token !== 'string') return json(env, { error: 'bad' }, 400);
    const r = await env.DB.prepare('UPDATE subs SET endpoint=?,p256dh=?,auth=?,tz=?,interval=?,win_from=?,win_to=?,morning=?,evening=?,sahoor=?,iftar=?,ashr=?,done_m=?,done_e=?,lat=?,lon=?,method=?,moff=?,eoff=?,mman=?,eman=?,fast_night=COALESCE(?,fast_night),fail=0 WHERE id=? AND token_hash=?')
      .bind(s.endpoint, s.keys.p256dh, s.keys.auth, ...vals, st.fastnight == null ? null : (st.fastnight ? 1 : 0), b.id, await sha(b.token)).run();
    if (!(r && r.meta && r.meta.changes)) return json(env, { error: 'unknown subscription' }, 404);
    await putCustom(env, b.id, st.custom || []);
    return json(env, { ok: true });
  }
  const dup = await env.DB.prepare('SELECT id FROM subs WHERE endpoint=?').bind(s.endpoint).first();
  if (dup) return json(env, { error: 'already subscribed' }, 409);
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM subs').first();
  if (cnt && cnt.n >= (+env.MAX_SUBS || 100)) return json(env, { error: 'full' }, 503);
  const id = rnd(16), token = rnd(32);
  await env.DB.prepare('INSERT INTO subs (id,token_hash,endpoint,p256dh,auth,tz,interval,win_from,win_to,morning,evening,sahoor,iftar,ashr,done_m,done_e,lat,lon,method,moff,eoff,mman,eman,fast_night,last_ok_ms,created_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, await sha(token), s.endpoint, s.keys.p256dh, s.keys.auth, ...vals, st.fastnight === false ? 0 : 1, now, now).run();
  await putCustom(env, id, st.custom || []);
  return json(env, { ok: true, id, token });
}
// The two daily reminders Hazem asked for: one at morning adhkar time, one at evening adhkar time.
const DAILY = { m: { title: '🌤️ أذكار الصباح', body: 'طمأنينة القلب وتحصينًا من الشيطان والشرور' }, e: { title: '🌙 أذكار المساء', body: 'أرح قلبك وعقلك من ضجيج الحياة' },
  s: { title: '🌙 تذكير السحور', body: 'قوم قبل الفجر — السحور بركة' }, i: { title: '🌙 قرب الإفطار', body: 'لا تنسَ دعاء الإفطار: ذهب الظمأ وابتلت العروق' },
  a: { title: '🌙 العشر الأواخر', body: 'اجتهد في هذه الليالي، لعلها ليلة القدر' } };
// Where each reminder lands when it is tapped: the app reads this from the push payload and opens
// that screen, on a cold start too. Fixed reminders all point at their own adhkar or at Ramadan.
const GO = { m: 'morning', e: 'evening', s: 'season', i: 'season', a: 'season' };
// The night before a voluntary fast. Wording agreed with him, each line a hadith he approved:
// Tirmidhi 747 (hasan), Bukhari 1904 / Muslim 1151, Bukhari 1178 / Muslim 721.
const FAST_TEXTS = [
  'تُعرض الأعمال يوم الاثنين والخميس، فأحبُّ أن يُعرض عملي وأنا صائم.',
  'كل عمل ابن آدم له إلا الصيام؛ فإنه لي وأنا أجزي به.',
  'أوصاني خليلي ﷺ بصيام ثلاثة أيام من كل شهر، وركعتي الضحى، وأن أوتر قبل أن أنام.',
];
const WHITE_TEXT = 'أمرنا رسول الله ﷺ أن نصوم ثلاثة أيام البيض: ١٣ و١٤ و١٥ من الشهر.';
const DAY_NAME = { 1: 'الاثنين', 4: 'الخميس' };
const arNum = (n) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);
function fastPayload(f) {
  const name = DAY_NAME[f.w] || '';
  const title = f.white && f.monThu ? `بكرة ${name} ${arNum(f.h.d)} — يوم صيام وأيام بيض`
    : f.white ? `بكرة ${arNum(f.h.d)} — من الأيام البيض`
    : `بكرة ${name} — يوم صيام`;
  // The rotation is picked from the date itself, so the same night always reads the same, and
  // counted in fast nights (two a week) so two consecutive fasts never repeat a line.
  const ord = Math.floor(Date.UTC(f.y, f.m - 1, f.d) / 864e5);
  const night = Math.floor((ord + 3) / 7) * 2 + (f.w === 1 ? 0 : 1);
  const body = f.white ? WHITE_TEXT : FAST_TEXTS[night % FAST_TEXTS.length];
  return { title, body, tag: 'adhkar-fast-' + f.day };
}
// Custom dhikr reminders carry no text of the user's: they get a short nudge instead, and the line
// changes from day to day (picked from the local date, so the same day always reads the same).
const CUSTOM_BODIES = [
  '🌿 من ذكرني في نفسه ذكرته في نفسي',
  '💚 كلمتان خفيفتان على اللسان، ثقيلتان في الميزان',
  '✨ سبق المفردون: الذاكرون الله كثيرًا والذاكرات',
  '🌸 من قال سبحان الله وبحمده مائة مرة حُطّت خطاياه',
  '🤍 لا يزال لسانك رطبًا بذكر الله',
  '🕌 الجنة تُبنى بالذكر… ابدأ حجرك النهاردة',
];
const dayIndex = (day) => { const [y, m, d] = String(day).split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
const MAX_FAIL = 10, STALE_MS = 30 * 864e5;
// Free plan allows 10 ms CPU per run (~3 ms per push): cap pushes per run, the rest stay due and go next minute.
const MAX_PER_RUN = 2;
// A failed push retries in a few minutes instead of after the whole interval: one bad moment must
// not cost half an hour of reminders.
const retryAt = (r, now) => (r.interval > 0 ? now - r.interval * 60000 + Math.min(r.interval, 5) * 60000 : now);
// Everything this row is due for, from the row plus the sun for its own day.
function subState(r, now) {
  let morning = r.morning, evening = r.evening, sahoor = r.sahoor, iftar = r.iftar, ashr = r.ashr, maghribMin = null;
  // Rows created before morning/evening existed keep their two daily times from the legacy `fixed` list.
  if (!morning && !evening) { try { const f = JSON.parse(r.fixed || '[]'); if (Array.isArray(f)) { morning = f[0] || null; evening = f[1] || null; } } catch { /* ignore */ } }
  // With a place on file, the reminder times come from the sun for this very day: Fajr+15 for the
  // morning adhkar, Maghrib for the evening one. The fasting reminders are only moved when the app
  // asked for them (it sends them in Rajab..Ramadan and null the rest of the year), so no stray
  // sahoor/iftar/last-ten-nights pushes in June.
  if (r.lat != null && r.lon != null) {
    try {
      const lp = localParts(now, r.tz || 'Africa/Cairo');
      const t = calc(lp.y, lp.mo, lp.d, r.lat, r.lon, r.tz || 'Africa/Cairo', r.method || 'egypt').t;
      maghribMin = t.maghrib;
      const hm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
      // Only move a reminder that is switched on: a null time means he turned it off, and a
      // location on file must never switch it back on for him.
      if (morning && !r.mman) morning = hm(t.fajr + 15 + (r.moff || 0));
      if (evening && !r.eman) evening = hm(t.maghrib + (r.eoff || 0));
      if (r.sahoor) sahoor = hm(t.fajr - 30);
      if (r.iftar) iftar = hm(t.maghrib - 10);
      if (r.ashr) ashr = hm(t.isha);
    } catch { /* keep the stored times */ }
  }
  return { tz: r.tz, interval: r.interval, from: r.win_from, to: r.win_to, morning, evening, sahoor, iftar, ashr,
    maghrib: maghribMin, fast: !!r.fast_night, sent_f: r.sent_f || '',
    done_m: r.done_m || '', done_e: r.done_e || '', done_s: r.done_s || '', done_i: r.done_i || '', done_a: r.done_a || '',
    sent_m: r.sent_m || '', sent_e: r.sent_e || '', sent_s: r.sent_s || '', sent_i: r.sent_i || '', sent_a: r.sent_a || '',
    last_sent_ms: r.last_sent_ms };
}
export async function runCron(env, now = Date.now(), send = sendPush) {
  const { results } = await env.DB.prepare('SELECT * FROM subs').all();
  const { results: crows } = await env.DB.prepare('SELECT * FROM custom').all();
  const bySub = new Map();
  for (const c of crows || []) { if (!bySub.has(c.sub_id)) bySub.set(c.sub_id, []); bySub.get(c.sub_id).push(c); }
  const live = [];
  for (const r of results || []) {
    if (r.fail >= MAX_FAIL || now - r.last_ok_ms > STALE_MS) { await env.DB.prepare('DELETE FROM subs WHERE id=?').bind(r.id).run(); await env.DB.prepare('DELETE FROM custom WHERE sub_id=?').bind(r.id).run(); continue; }
    live.push({ r, s: subState(r, now) });
  }
  let sent = 0, attempts = 0;
  // Two passes: the reminders tied to a clock time today go first, because they have a deadline and
  // a full run must never spend its whole budget on the every-N-minutes dhikr while one waits.
  for (const pass of ['fixed', 'interval']) {
    for (const item of live) {
      if (attempts >= MAX_PER_RUN) return sent;
      const r = item.r, s = item.s;
      if (pass === 'fixed') {
        // The dhikr the user wrote for this minute wins over the generic reminders.
        const dc = dueCustom(bySub.get(r.id), now, r.tz);
        if (dc) {
          attempts++;
          let cst = 0;
          const di = dayIndex(dc.day);
          try { cst = await send({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth }, { title: '📿 ذكرك اليومي', body: CUSTOM_BODIES[di % CUSTOM_BODIES.length], tag: 'adhkar-c-' + dc.item.idx + '-' + dc.day, go: 'mine' }, env); } catch { cst = 0; }
          if (cst === 404 || cst === 410) { await env.DB.prepare('DELETE FROM subs WHERE id=?').bind(r.id).run(); await env.DB.prepare('DELETE FROM custom WHERE sub_id=?').bind(r.id).run(); }
          else if (cst >= 200 && cst < 300) { sent++; s.last_sent_ms = now; await env.DB.prepare('UPDATE custom SET done_day=? WHERE sub_id=? AND idx=?').bind(dc.day, r.id, dc.item.idx).run(); await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0 WHERE id=?').bind(now, now, r.id).run(); }
          else await env.DB.prepare('UPDATE subs SET fail=fail+1,last_sent_ms=? WHERE id=?').bind(retryAt(r, now), r.id).run();
          continue;
        }
      }
      // The night before a voluntary fast: Monday, Thursday, or one of the white days.
      const fn = pass === 'fixed' ? fastNight(s, now) : null;
      if (fn) {
        attempts++;
        let fst = 0;
        try { fst = await send({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth }, fastPayload(fn), env); } catch { fst = 0; }
        if (fst === 404 || fst === 410) await env.DB.prepare('DELETE FROM subs WHERE id=?').bind(r.id).run();
        else if (fst >= 200 && fst < 300) { sent++; s.sent_f = fn.day; await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0,sent_f=? WHERE id=?').bind(now, now, fn.day, r.id).run(); }
        else await env.DB.prepare('UPDATE subs SET fail=fail+1,last_sent_ms=? WHERE id=?').bind(retryAt(r, now), r.id).run();
        continue;
      }
      const d = isDue(s, now); if (!d.due) continue;
      if ((pass === 'fixed') !== (d.kind !== 'interval')) continue;
      // Never let the every-N-minutes dhikr land right before a fixed reminder: he would get two
      // notifications for the same thing a minute apart.
      if (d.kind === 'interval') {
        const lp = localParts(now, r.tz || 'Africa/Cairo');
        const clash = [s.morning, s.evening, s.sahoor, s.iftar, s.ashr].some((t) => {
          if (!t) return false;
          const [h, mi] = String(t).split(':').map(Number);
          const diff = h * 60 + mi - lp.min;
          return diff >= 0 && diff <= 5;
        });
        // The fasting-night reminder is a fixed one too, so the cadence must not land beside it.
        const fastAt = s.fast && s.maghrib != null ? s.maghrib + FAST_AFTER : null;
        if (clash || (fastAt != null && fastAt - lp.min >= 0 && fastAt - lp.min <= 5)) continue;
      }
      attempts++;
      const payload = (d.kind === 'fixed' || d.kind === 'fast')
        ? { title: DAILY[d.period].title, body: DAILY[d.period].body, tag: 'adhkar-' + d.period + '-' + d.day, go: GO[d.period] || '' }
        : { title: TITLES[(Math.floor(now / 60000) * 7 + Math.floor(now / 3600000)) % TITLES.length], body: PHRASES[Math.floor(now / 60000) % PHRASES.length], tag: 'adhkar-i-' + Math.floor(now / 60000), go: 'tas' };
      let st = 0;
      try { st = await send({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth }, payload, env); } catch { st = 0; }
      if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM subs WHERE id=?').bind(r.id).run();
      else if (st >= 200 && st < 300) {
        sent++;
        if (d.kind === 'fixed' || d.kind === 'fast') {
          const col = 'sent_' + d.period;
          const doneCol = d.kind === 'fast' ? (d.period === 's' ? 'done_s' : d.period === 'i' ? 'done_i' : 'done_a') : null;
          s[col] = d.day; s.last_sent_ms = now;
          if (doneCol) await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0,' + col + '=?,' + doneCol + '=? WHERE id=?').bind(now, now, d.day, d.day, r.id).run();
          else await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0,' + col + '=? WHERE id=?').bind(now, now, d.day, r.id).run();
        } else { s.last_sent_ms = now; await env.DB.prepare('UPDATE subs SET last_sent_ms=?,last_ok_ms=?,fail=0 WHERE id=?').bind(now, now, r.id).run(); }
      } else await env.DB.prepare('UPDATE subs SET fail=fail+1,last_sent_ms=? WHERE id=?').bind(retryAt(r, now), r.id).run();
    }
  }
  return sent;
}

export default { fetch: (req, env) => handle(req, env), scheduled: (e, env, ctx) => ctx.waitUntil(runCron(env)) };
