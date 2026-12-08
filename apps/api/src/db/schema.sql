-- A Job as the main page stores it.
-- id is only this row's key. It does not mean the same posting on another Job Source.
-- posted_at is the calendar day the Job was posted, with no time. Empty when the
-- source did not say. "2d ago" is computed when the page renders.

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  posted_at DATE
);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS posted_at DATE;
ALTER TABLE jobs DROP COLUMN IF EXISTS posted_days_ago;
