// Version: 2026-12-05
const express = require('express');
const router = new express.Router();
const _ = require('lodash');
const Puzzle = require('../models/puzzle');
const auth = require('../middleware/auth');
const import_menneske = require('../utils/import_menneske');

// FETCH ALL
router.get('/puzzles', (req, res) => {
  try {
    const puzzles = Puzzle.find();
    res.send(puzzles);
  } catch (error) {
    console.log('error', error);
    res.sendStatus(500);
  }
});

// CREATE
router.post('/puzzles', auth, (req, res) => {
  const values = _.omit(req.body, ['state', 'hintCount']);
  const ALLOWED = ['name', 'level', 'columnCount', 'rowCount', 'cellString'];
  const keys = Object.keys(values);
  const isValid = keys.every(a => ALLOWED.includes(a));

  if (!isValid) {
    console.log('invalid', values);
    return res.status(400).send({
      error: `Invalid values. Allowed values are: ${ALLOWED.join(', ')}`,
    });
  }

  try {
    const puzzle = Puzzle.create({
      ...values,
      creatorID: req.user._id,
      creatorName: req.user.name,
      createdAt: new Date(),
    });

    res.status(202).send(puzzle);
  } catch (error) {
    console.log('error', error);

    // UNIQUE constraint on cellString (better-sqlite3).
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res
        .status(500)
        .send({ code: 11000, message: 'Puzzle already in database' });
    } else {
      res.status(500).send({ error: error.message || error });
    }
  }
});

router.post('/puzzles/steal', async (req, res) => {
  try {
    const size = req.body.size;
    console.log('size', size);
    const values = await import_menneske(size);
    console.log('values', values);
    if (values.error) {
      console.error(values.error);
      return res.status(500).send(values);
    }

    const puzzle = Puzzle.create({
      ...values,
      creatorID: 'mrrobot',
      creatorName: 'Menneske',
      createdAt: new Date(),
    });
    res.status(202).send(puzzle);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error });
  }
});

module.exports = router;
