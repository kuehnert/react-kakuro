// Version: 2026-12-05
// User queries (SQLite) with JWT auth tokens and the solved-puzzle list.
const db = require('../db/sqlite');
const bcrypt = require('bcryptjs');
const jwt = require('../utils/token');
const validator = require('validator');

const rowToUser = row => {
  const user = {
    _id: String(row.id),
    name: row.name,
    email: row.email,
    tokens: JSON.parse(row.tokens),
    solved: JSON.parse(row.solved),
  };
  return user;
};

const save = (id, fields) => {
  const assignments = Object.keys(fields)
    .map(key => `${key} = @${key}`)
    .join(', ');
  db.prepare(`UPDATE users SET ${assignments} WHERE id = @id`).run({
    id,
    ...fields,
  });
};

const findByCredentials = (email, password) => {
  const row = db
    .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
    .get(String(email).trim().toLowerCase());

  if (!row) {
    throw new Error('Unable to login');
  }

  const isMatch = bcrypt.compareSync(password, row.password);
  if (!isMatch) {
    throw new Error('Unable to login');
  }

  return rowToUser(row);
};

const findById = id => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
  return row ? rowToUser(row) : null;
};

const create = ({ name, email, password }) => {
  name = String(name).trim();
  email = String(email).trim().toLowerCase();

  if (name.length < 5 || name.length > 24) {
    throw new Error('Name must be 5-24 characters');
  }
  if (!validator.isEmail(email)) {
    throw new Error('E-Mail is invalid');
  }
  if (password.toLowerCase().includes('password')) {
    throw new Error('Password too simple!');
  }

  const hash = bcrypt.hashSync(password, 8);
  const info = db
    .prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
    .run(name, email, hash);

  return findById(info.lastInsertRowid);
};

const generateAuthToken = user => {
  const token = jwt.sign({ _id: user._id }, process.env.TOKEN_SECRET);
  user.tokens.push(token);
  save(Number(user._id), { tokens: JSON.stringify(user.tokens) });
  return token;
};

const removeToken = (user, token) => {
  if (!user.tokens.includes(token)) {
    throw new Error('Token not found');
  }
  user.tokens = user.tokens.filter(t => t !== token);
  save(Number(user._id), { tokens: JSON.stringify(user.tokens) });
};

const getSolved = user => user.solved;

const addSolved = (user, id) => {
  if (!user.solved.includes(id)) {
    user.solved.push(id);
    save(Number(user._id), { solved: JSON.stringify(user.solved) });
  }
  return user.solved;
};

module.exports = {
  findByCredentials,
  findById,
  create,
  generateAuthToken,
  removeToken,
  getSolved,
  addSolved,
};
