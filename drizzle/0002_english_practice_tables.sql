DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  daily_count INTEGER NOT NULL DEFAULT 10,
  theme TEXT NOT NULL DEFAULT 'all',
  rate_pct INTEGER NOT NULL DEFAULT 90
);
--> statement-breakpoint
CREATE TABLE word_progress (
  word_key TEXT PRIMARY KEY,
  learned_on TEXT NOT NULL,
  last_reviewed_on TEXT,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  stage INTEGER NOT NULL DEFAULT 0,
  due_on TEXT,
  mastered INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE daily_sessions (
  date TEXT PRIMARY KEY,
  word_keys TEXT NOT NULL,
  studied INTEGER NOT NULL DEFAULT 0,
  quiz_done INTEGER NOT NULL DEFAULT 0,
  quiz_score INTEGER,
  quiz_total INTEGER,
  shadowing_done INTEGER NOT NULL DEFAULT 0,
  speaking_done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE quiz_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  word_key TEXT NOT NULL,
  qtype TEXT NOT NULL,
  correct INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE custom_words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL,
  zh TEXT NOT NULL,
  pos TEXT NOT NULL DEFAULT '',
  example TEXT NOT NULL DEFAULT '',
  example_zh TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
