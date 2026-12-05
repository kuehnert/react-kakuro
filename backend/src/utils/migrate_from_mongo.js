// Version: 2026-12-05
// One-shot migration: MongoDB -> SQLite.
//
// Usage (MONGO_URL must point at the old cluster, db name in the URL):
//   node src/utils/migrate_from_mongo.js            # dry run, shows counts
//   node src/utils/migrate_from_mongo.js --run      # writes to the SQLite db
//
// The script is idempotent: puzzles with an existing cellString and users
// with an existing email are skipped. User `solved` lists are rewritten from
// the old Mongo ObjectIds to the new SQLite ids.
require('dotenv').config();
const { MongoClient } = require('mongodb');
const db = require('../db/sqlite');

const MONGO_URL = process.env.MONGO_URL;
const RUN = process.argv.includes('--run');

if (!MONGO_URL) {
  console.error('Missing MONGO_URL (e.g. mongodb+srv://user:pass@cluster/db)');
  process.exit(1);
}

const insertPuzzle = db.prepare(
  `INSERT OR IGNORE INTO puzzles
     (cellString, columnCount, rowCount, level, name, creatorID, creatorName, createdAt)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
);

const insertUser = db.prepare(
  `INSERT OR IGNORE INTO users (name, email, password, tokens, solved)
   VALUES (?, ?, ?, ?, ?)`
);

const getUser = db.prepare('SELECT * FROM users WHERE email = ?');

async function main() {
  const client = await MongoClient.connect(MONGO_URL);
  const mongo = client.db();

  const [puzzles, users] = await Promise.all([
    mongo.collection('puzzles').find({}).toArray(),
    mongo.collection('users').find({}).toArray(),
  ]);

  console.log(`Mongo: ${puzzles.length} puzzles, ${users.length} users`);

  const migrate = () =>
    db.transaction(() => {
      // Map old Mongo ObjectIds to new SQLite ids.
      const idMap = new Map();
      let newPuzzles = 0;
      for (const doc of puzzles) {
        const createdAt = doc.createdAt
          ? new Date(doc.createdAt).toISOString()
          : new Date().toISOString();
        const info = insertPuzzle.run(
          String(doc.cellString).trim(),
          doc.columnCount ?? 30,
          doc.rowCount ?? 30,
          doc.level ?? 0,
          String(doc.name).trim(),
          String(doc.creatorID ?? '').trim(),
          String(doc.creatorName ?? '').trim(),
          createdAt
        );
        if (info.changes > 0) {
          newPuzzles += 1;
          idMap.set(doc._id.toString(), String(info.lastInsertRowid));
        } else {
          // Already in SQLite: map to the existing id so `solved` rewrites work.
          const existing = db
            .prepare('SELECT id FROM puzzles WHERE cellString = ?')
            .get(String(doc.cellString).trim());
          if (existing) idMap.set(doc._id.toString(), String(existing.id));
        }
      }
      console.log(`Puzzles: ${newPuzzles} new, ${puzzles.length - newPuzzles} already present`);

      let newUsers = 0;
      for (const doc of users) {
        const email = String(doc.email).trim().toLowerCase();
        const solved = (doc.solved || []).map(id => idMap.get(String(id)) || String(id));
        const tokens = (doc.tokens || []).map(t => (t.token ? t.token : String(t))).filter(Boolean);
        const info = insertUser.run(
          String(doc.name).trim(),
          email,
          doc.password, // already a bcrypt hash in Mongo
          JSON.stringify(tokens),
          JSON.stringify(solved)
        );
        if (info.changes > 0) {
          newUsers += 1;
        } else {
          // Keep the existing user's solved list in sync.
          const user = getUser.get(email);
          if (user) {
            const solvedSet = new Set([...JSON.parse(user.solved), ...solved]);
            db.prepare('UPDATE users SET solved = ? WHERE id = ?').run(
              JSON.stringify([...solvedSet]),
              user.id
            );
          }
        }
      }
      console.log(`Users: ${newUsers} new, ${users.length - newUsers} already present`);
    })();

  if (RUN) {
    migrate();
    console.log('Migration written to SQLite.');
  } else {
    console.log('Dry run (nothing written). Run again with --run to migrate.');
  }

  await client.close();
}

main().catch(error => {
  console.error(error.message || error);
  process.exit(1);
});
