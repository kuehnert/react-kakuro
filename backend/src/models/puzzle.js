// Version: 2026-12-05
// Puzzle queries (SQLite). API shape stays compatible with the webapp:
// puzzles carry a string _id.
const db = require('../db/sqlite');

const rowToPuzzle = row => ({
  _id: String(row.id),
  cellString: row.cellString,
  columnCount: row.columnCount,
  rowCount: row.rowCount,
  level: row.level,
  name: row.name,
  creatorID: row.creatorID,
  creatorName: row.creatorName,
  createdAt: row.createdAt,
});

const find = () => {
  const rows = db
    .prepare('SELECT * FROM puzzles ORDER BY createdAt ASC, id ASC')
    .all();
  return rows.map(rowToPuzzle);
};

const create = values => {
  const cellString = values.cellString == null ? '' : String(values.cellString).trim();
  const name = values.name == null ? '' : String(values.name).trim();
  const level = Number(values.level) || 0;
  const columnCount = Number(values.columnCount) || 30;
  const rowCount = Number(values.rowCount) || 30;
  const creatorID = values.creatorID == null ? '' : String(values.creatorID).trim();
  const creatorName = values.creatorName == null ? '' : String(values.creatorName).trim();

  // Same "required" checks the old Mongoose schema had.
  if (!cellString || !name || !creatorID || !creatorName) {
    const fields = ['cellString', 'name', 'creatorID', 'creatorName']
      .filter((key, i) => [cellString, name, creatorID, creatorName][i] === '')
      .join(', ');
    throw new Error(`Puzzle validation failed: ${fields} is/are required`);
  }
  const createdAt = values.createdAt
    ? new Date(values.createdAt).toISOString()
    : new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO puzzles
         (cellString, columnCount, rowCount, level, name, creatorID, creatorName, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(cellString, columnCount, rowCount, level, name, creatorID, creatorName, createdAt);

  const row = db.prepare('SELECT * FROM puzzles WHERE id = ?').get(info.lastInsertRowid);
  return rowToPuzzle(row);
};

module.exports = { find, create };
