// Pure scheduling logic: is a subscription due at `nowMs`?
export function localParts(nowMs, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit' });
  const o = {}; for (const p of f.formatToParts(new Date(nowMs))) o[p.type] = p.value;
  return { day: `${o.year}-${o.month}-${o.day}`, min: (+o.hour % 24) * 60 + +o.minute, y: +o.year, mo: +o.month, d: +o.day };
}
const toMin = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
// s: {tz, interval (min, >=1), from:'HH:MM', to:'HH:MM', morning:'HH:MM'|null, evening:'HH:MM'|null,
//     done_m:'YYYY-MM-DD'|'', done_e:'YYYY-MM-DD'|'', last_sent_ms}
// Morning/evening fire once a day at their minute, and not at all once that period's adhkar is done today.
export function isDue(s, nowMs) {
  const { day, min } = localParts(nowMs, s.tz || 'Africa/Cairo');
  if (s.morning && min === toMin(s.morning) && s.done_m !== day) return { due: true, kind: 'fixed', period: 'm', day };
  if (s.evening && min === toMin(s.evening) && s.done_e !== day) return { due: true, kind: 'fixed', period: 'e', day };
  // Fasting-day reminders: sahoor before Fajr, iftar before Maghrib, and the last ten nights.
  if (s.sahoor && min === toMin(s.sahoor) && s.done_s !== day) return { due: true, kind: 'fast', period: 's', day };
  if (s.iftar && min === toMin(s.iftar) && s.done_i !== day) return { due: true, kind: 'fast', period: 'i', day };
  if (s.ashr && min === toMin(s.ashr) && s.done_a !== day) return { due: true, kind: 'fast', period: 'a', day };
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
  for (const it of items) if (it && it.t && toMin(it.t) === min && it.done_day !== day) return { item: it, day };
  return null;
}
