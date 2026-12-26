// Umm al-Qura dates, on the device that sends the reminder.
//
// The app uses the browser's built-in Umm al-Qura calendar (Intl, en-u-ca-islamic-umalqura).
// A Worker has no such calendar, so the same data is carried here: the length of every month
// from 1440 to 1465 AH, generated from that same calendar and checked against it day by day
// in test/hijri.mjs. Nothing is estimated and nothing is fetched at runtime.
export const ANCHOR = Date.UTC(2018, 8, 11); // 1 Muharram 1440 AH
const HEX = '5d4ada55aaab595749764baa5b52b6a56e4db25b52b6a5ad2ae92f49764b6a56acad655d49da4d';
const YEARS = 26;
const LEN = [];
for (let y = 0; y < YEARS; y++) {
  const v = parseInt(HEX.slice(y * 3, y * 3 + 3), 16);
  for (let m = 0; m < 12; m++) LEN.push((v >> (11 - m)) & 1 ? 30 : 29);
}
const DAY = 864e5;
const since = (gy, gm, gd) => Math.round((Date.UTC(gy, gm - 1, gd) - ANCHOR) / DAY);
// Running total of days at the start of each month, so a lookup is a short binary-free walk.
const AT = [];
{ let t = 0; for (const l of LEN) { AT.push(t); t += l; } }
// Gregorian (as written on the wall in his timezone) -> Hijri, or null outside the table.
export function hijriFromGregorian(gy, gm, gd) {
  const n = since(gy, gm, gd);
  if (n < 0 || n >= AT[AT.length - 1] + LEN[LEN.length - 1]) return null;
  let i = 0;
  while (i + 1 < AT.length && AT[i + 1] <= n) i++;
  return { y: 1440 + Math.floor(i / 12), m: (i % 12) + 1, d: n - AT[i] + 1 };
}
// The local calendar day one day after (y, m, d), without touching the clock or DST.
export function nextDay(gy, gm, gd) {
  const t = new Date(Date.UTC(gy, gm - 1, gd) + DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
// 0 = Sunday … 6 = Saturday, for a calendar day written as y/m/d.
export function weekday(gy, gm, gd) { return new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay(); }
