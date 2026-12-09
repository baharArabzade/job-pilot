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

-- The Profile: CVs, their versions, and the Target Roles they are assigned to.
-- Until the first CV is saved these tables are empty, and that is what "no Profile" means.
-- seq only keeps "added order": roles list in the order they were created, and a role's
-- CVs in the order they were added to it.

CREATE TABLE IF NOT EXISTS cvs (
  id TEXT PRIMARY KEY,
  seq BIGSERIAL,
  name TEXT NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT false
);

-- One CV Version is one uploaded PDF. It is never changed after it is saved.
-- The PDF itself is not in this table: it lives in the PDF store under this id
-- (a local folder now, S3 on AWS).
CREATE TABLE IF NOT EXISTS cv_versions (
  id TEXT PRIMARY KEY,
  seq BIGSERIAL,
  cv_id TEXT NOT NULL REFERENCES cvs(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  saved_at DATE NOT NULL DEFAULT CURRENT_DATE
);

-- Which version is current. Usually the newest, but an older one can be made current again.
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS current_version_id TEXT REFERENCES cv_versions(id);

CREATE TABLE IF NOT EXISTS target_roles (
  id TEXT PRIMARY KEY,
  seq BIGSERIAL,
  name TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS target_roles_name_unique ON target_roles (lower(name));

-- A CV and a Target Role can be linked many-to-many.
-- is_default marks the Default CV of that role: at most one per role.
CREATE TABLE IF NOT EXISTS cv_target_roles (
  cv_id TEXT NOT NULL REFERENCES cvs(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES target_roles(id) ON DELETE CASCADE,
  seq BIGSERIAL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (cv_id, role_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS cv_target_roles_one_default ON cv_target_roles (role_id) WHERE is_default;

-- "Not on my CV": one shared free-text box for facts the CVs leave out. There is only ever one
-- row (the check keeps it that way). Saving or adding a CV never touches it.
CREATE TABLE IF NOT EXISTS profile_notes (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  not_on_my_cv TEXT NOT NULL DEFAULT ''
);
