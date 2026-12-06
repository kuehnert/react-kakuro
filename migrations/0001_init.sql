-- Benutzer
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,
  created_at    INTEGER NOT NULL
);

-- Sitzungen (im Cookie steht nur das Token, hier sein SHA-256)
CREATE TABLE sessions (
  token_hash TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Rätsel, eindeutig über den SHA-256 von "<cols>x<rows>:<cells>"
CREATE TABLE puzzles (
  hash        TEXT    PRIMARY KEY,
  cols        INTEGER NOT NULL,
  rows        INTEGER NOT NULL,
  cells       TEXT    NOT NULL,
  difficulty  INTEGER NOT NULL DEFAULT 0,
  source      TEXT    NOT NULL DEFAULT 'generated',
  source_ref  TEXT,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX puzzles_size ON puzzles(cols, rows, created_at);

-- Spielstände pro Benutzer und Rätsel
CREATE TABLE games (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_hash TEXT    NOT NULL REFERENCES puzzles(hash) ON DELETE CASCADE,
  state       TEXT    NOT NULL,
  elapsed_ms  INTEGER NOT NULL DEFAULT 0,
  started_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  solved_at   INTEGER,
  PRIMARY KEY (user_id, puzzle_hash)
);
CREATE INDEX games_user ON games(user_id, updated_at);
