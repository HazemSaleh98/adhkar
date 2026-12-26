-- One row per subscribed phone. No name, email, phone number or location.
CREATE TABLE IF NOT EXISTS subs (
  id TEXT PRIMARY KEY,              -- random 128-bit id
  token_hash TEXT NOT NULL,         -- sha-256 of a random secret held only by the phone
  endpoint TEXT NOT NULL UNIQUE,    -- push address (never logged)
  p256dh TEXT NOT NULL, auth TEXT NOT NULL,   -- encryption keys (never logged)
  tz TEXT NOT NULL DEFAULT 'Africa/Cairo',
  interval INTEGER NOT NULL DEFAULT 0,        -- minutes, 0 = off
  win_from TEXT, win_to TEXT,                 -- HH:MM window for the interval reminders
  lat REAL, lon REAL,                         -- the city he picked, for sun-based reminder times
  method TEXT, moff INTEGER DEFAULT 0, eoff INTEGER DEFAULT 0,  -- prayer calc method and offsets (minutes)
  mman INTEGER DEFAULT 0, eman INTEGER DEFAULT 0,              -- 1 = he set that reminder's time by hand
  fixed TEXT NOT NULL DEFAULT '[]',           -- legacy: JSON list of HH:MM daily reminders (unused)
  morning TEXT,                                -- HH:MM of the morning adhkar reminder (null = off)
  evening TEXT,                                -- HH:MM of the evening adhkar reminder (null = off)
  done_m TEXT NOT NULL DEFAULT '',             -- local day (YYYY-MM-DD) the morning adhkar was finished
  done_e TEXT NOT NULL DEFAULT '',             -- local day (YYYY-MM-DD) the evening adhkar was finished
  sahoor TEXT,                                 -- HH:MM reminder before Fajr (Rajab..Ramadan only)
  iftar TEXT,                                  -- HH:MM reminder before Maghrib
  ashr TEXT,                                   -- HH:MM reminder in the last ten nights
  done_s TEXT NOT NULL DEFAULT '',             -- local day the sahoor reminder was sent
  done_i TEXT NOT NULL DEFAULT '',             -- local day the iftar reminder was sent
  done_a TEXT NOT NULL DEFAULT '',             -- local day the last-ten-nights reminder was sent
  sent_m TEXT NOT NULL DEFAULT '',             -- local day the morning reminder was actually pushed
  sent_e TEXT NOT NULL DEFAULT '',             -- local day the evening reminder was actually pushed
  sent_s TEXT NOT NULL DEFAULT '',             -- local day the sahoor reminder was actually pushed
  sent_i TEXT NOT NULL DEFAULT '',             -- local day the iftar reminder was actually pushed
  sent_a TEXT NOT NULL DEFAULT '',             -- local day the last-ten-nights reminder was actually pushed
  fast_night INTEGER NOT NULL DEFAULT 1,    -- 1 = remind him the night before a voluntary fast
  sent_f TEXT NOT NULL DEFAULT '',          -- local day the fasting-night reminder was pushed
  last_sent_ms INTEGER NOT NULL DEFAULT 0,
  last_ok_ms INTEGER NOT NULL,                -- last time the push service accepted a push (or creation)
  fail INTEGER NOT NULL DEFAULT 0,
  created_ms INTEGER NOT NULL
);

-- Custom dhikr reminders the user writes: one row per item, keyed by its id in the app.
-- Only the reminder time and its id; never the dhikr text, a name or a phone number.
CREATE TABLE IF NOT EXISTS custom (
  sub_id TEXT NOT NULL,
  idx TEXT NOT NULL,                 -- the app's item id
  t TEXT NOT NULL,                   -- HH:MM local to subs.tz
  done_day TEXT NOT NULL DEFAULT '', -- local day it was already sent
  PRIMARY KEY (sub_id, idx)
);
