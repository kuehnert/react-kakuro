// Version: 2026-12-05
// SQLite connection: single file in backend/data/kakuro.db (override with DB_PATH).
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH =
  process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'kakuro.db');

// A zero-byte file is not a valid database; better-sqlite3 refuses to open it.
if (
  fs.existsSync(DB_PATH) &&
  fs.statSync(DB_PATH).isFile() &&
  fs.statSync(DB_PATH).size === 0
) {
  fs.unlinkSync(DB_PATH);
}
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL CHECK (length(name) >= 5 AND length(name) <= 24),
    email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password   TEXT NOT NULL,
    tokens     TEXT NOT NULL DEFAULT '[]',
    solved     TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS puzzles (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    cellString   TEXT NOT NULL UNIQUE,
    columnCount  INTEGER NOT NULL DEFAULT 30 CHECK (columnCount >= 4 AND columnCount <= 40),
    rowCount     INTEGER NOT NULL DEFAULT 30 CHECK (rowCount >= 4 AND rowCount <= 40),
    level        INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0 AND level <= 4),
    name         TEXT NOT NULL,
    creatorID    TEXT NOT NULL,
    creatorName  TEXT NOT NULL,
    createdAt    TEXT NOT NULL
  );
`);

module.exports = db;
