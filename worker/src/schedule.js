// Pure scheduling logic: is a subscription due at `nowMs`?
import { hijriFromGregorian, nextDay, weekday } from './hijri.js';
export function localParts(nowMs, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit' });
  const o = {}; for (const p of f.formatToParts(new Date(nowMs))) o[p.type] = p.value;
  return { day: `${o.year}-${o.month}-${o.day}`, min: (+o.hour % 24) * 60 + +o.minute, y: +o.year, mo: +o.month, d: +o.day };
}
const toMin = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
// A reminder tied to a clock time may go out this many minutes after its time. The cron run can be
// a few seconds late, or one minute can be skipped entirely; without a window that costs the whole
// day's reminder, which is what happened to the evening adhkar. `sent_*` stops a second copy.
export const GRACE = 15;
// s: {tz, interval (min, >=1), from:'HH:MM', to:'HH:MM', morning:'HH:MM'|null, evening:'HH:MM'|null,
//     done_m/done_e: local day the adhkar was finished, sent_m/sent_e: local day it was already pushed,
//     done_s/done_i/done_a + sent_s/sent_i/sent_a for the fasting reminders, last_sent_ms}
export function isDue(s, nowMs) {
  const { day, min } = localParts(nowMs, s.tz || 'Africa/Cairo');
  const hit = (t) => { const a = toMin(t); return min >= a && min <= a + GRACE; };
  if (s.morning && s.sent_m !== day && s.done_m !== day && hit(s.morning)) return { due: true, kind: 'fixed', period: 'm', day };
  if (s.evening && s.sent_e !== day && s.done_e !== day && hit(s.evening)) return { due: true, kind: 'fixed', period: 'e', day };
  if (s.sahoor && s.sent_s !== day && s.done_s !== day && hit(s.sahoor)) return { due: true, kind: 'fast', period: 's', day };
  if (s.iftar && s.sent_i !== day && s.done_i !== day && hit(s.iftar)) return { due: true, kind: 'fast', period: 'i', day };
  if (s.ashr && s.sent_a !== day && s.done_a !== day && hit(s.ashr)) return { due: true, kind: 'fast', period: 'a', day };
  if (s.interval > 0) {
    const a = toMin(s.from || '00:00'), b = toMin(s.to || '23:59');
    const inWin = a <= b ? min >= a && min <= b : min >= a || min <= b;
    if (inWin && (!s.last_sent_ms || nowMs - s.last_sent_ms >= (s.interval * 60000 - 20000))) return { due: true, kind: 'interval' };
  }
  return { due: false };
}

// Custom reminders the user wrote: one item per id, each with its own local time.
// items: [{idx, t:'HH:MM', body, done_day:'YYYY-MM-DD'|''}]
export function dueCustom(items, nowMs, tz) {
  if (!items || !items.length) return null;
  const { day, min } = localParts(nowMs, tz || 'Africa/Cairo');
  for (const it of items) if (it && it.t) { const a = toMin(it.t); if (min >= a && min <= a + GRACE && it.done_day !== day) return { item: it, day }; }
  return null;
}

// The voluntary fasts: Monday, Thursday, and the three white days (13, 14, 15 of the month).
// Nothing on Ramadan (he fasts anyway), and nothing on a day fasting is not allowed:
// Eid al-Fitr, Eid al-Adha, and the days of Tashreeq (11-13 Dhul-Hijjah).
export function fastDay(gy, gm, gd) {
  const h = hijriFromGregorian(gy, gm, gd);
  if (!h || h.m === 9) return null;
  if (h.m === 10 && h.d === 1) return null;
  if (h.m === 12 && h.d >= 10 && h.d <= 13) return null;
  const w = weekday(gy, gm, gd);
  const white = h.d >= 13 && h.d <= 15;
  const monThu = w === 1 || w === 4;
  if (!white && !monThu) return null;
  return { h, w, white, monThu, y: gy, m: gm, d: gd };
}
// How long after Maghrib the night-before reminder goes out: the evening adhkar reminder already
// lands at Maghrib itself, and two notifications a minute apart for the same thing is noise.
export const FAST_AFTER = 60;
// Is tonight the night before a fast day, at the minute this reminder goes out?
export function fastNight(s, nowMs) {
  if (!s.fast || s.maghrib == null) return null;
  const { day, min, y, mo, d } = localParts(nowMs, s.tz || 'Africa/Cairo');
  const at = s.maghrib + FAST_AFTER;
  if (!(min >= at && min <= at + GRACE)) return null;
  if (s.sent_f === day) return null;
  const t = nextDay(y, mo, d);
  const f = fastDay(t.y, t.m, t.d);
  return f ? { day, ...f } : null;
}
