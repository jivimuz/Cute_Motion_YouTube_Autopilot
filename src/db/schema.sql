-- Cute Motion YouTube Autopilot - persistent schema
-- SQLite. Dates are stored as TEXT (YYYY-MM-DD), times as TEXT (HH:MM, 24h, channel-local).

CREATE TABLE IF NOT EXISTS channels (
  channel_id          TEXT PRIMARY KEY,
  channel_name        TEXT NOT NULL,
  niche                TEXT NOT NULL,
  target_audience      TEXT,
  language             TEXT NOT NULL,
  country              TEXT,
  timezone             TEXT NOT NULL,
  brand_identity       TEXT,
  visual_identity      TEXT,
  storytelling_style   TEXT,
  animation_style      TEXT,
  voice_identity       TEXT,
  is_made_for_kids     INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS characters (
  character_id         TEXT PRIMARY KEY,
  channel_id           TEXT NOT NULL REFERENCES channels(channel_id),
  character_name       TEXT NOT NULL,
  character_reference  TEXT, -- JSON: body shape, silhouette, eyes, mouth, proportions
  color_palette        TEXT, -- JSON: { primary, secondary }
  personality          TEXT,
  voice_profile        TEXT, -- JSON: { edgeTtsVoice, pitch, rate }
  habits               TEXT, -- unique quirks / signature expressions
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel_id, character_name)
);

CREATE TABLE IF NOT EXISTS content (
  content_id           TEXT PRIMARY KEY,
  channel_id           TEXT NOT NULL REFERENCES channels(channel_id),
  title                TEXT,
  topic                TEXT,
  content_type         TEXT NOT NULL CHECK (content_type IN ('landscape', 'short')),
  script               TEXT, -- JSON: scenes[] with dialogue/direction
  duration_seconds     INTEGER,
  character_ids        TEXT, -- JSON array of character_id
  production_status    TEXT NOT NULL DEFAULT 'draft',
    -- draft -> scripted -> rendered -> voiced -> edited -> ready -> uploaded | failed
  compliance_status    TEXT NOT NULL DEFAULT 'pending', -- pending | pass | needs_revision | blocked
  compliance_notes     TEXT,
  youtube_video_id     TEXT,
  youtube_url          TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS schedules (
  schedule_id          TEXT PRIMARY KEY,
  content_id           TEXT NOT NULL UNIQUE REFERENCES content(content_id),
  content_type         TEXT NOT NULL CHECK (content_type IN ('landscape', 'short')),
  scheduled_date        TEXT NOT NULL, -- YYYY-MM-DD, channel-local
  scheduled_time        TEXT NOT NULL, -- HH:MM, channel-local
  timezone              TEXT NOT NULL,
  publication_status    TEXT NOT NULL DEFAULT 'scheduled', -- scheduled | published | failed | cancelled
  created_at             TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_schedules_date_type
  ON schedules (scheduled_date, content_type, publication_status);

CREATE TABLE IF NOT EXISTS production_history (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id    TEXT NOT NULL,
  content_id    TEXT,
  topic         TEXT,
  character_ids TEXT, -- JSON array
  visual_style  TEXT,
  event         TEXT NOT NULL, -- e.g. topic_selected | script_saved | rendered | uploaded | schedule_conflict
  detail        TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
