// Version: 2026-12-05
const express = require('express');
const router = new express.Router();
const User = require('../models/user');
const auth = require('../middleware/auth');

// LOGIN
router.post('/users/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const user = User.findByCredentials(email, password);
    const token = User.generateAuthToken(user);

    res.send({ user, token });
  } catch (error) {
    res.status(400).send({ error: 'Unable to login' });
  }
});

// LOGOUT
router.post('/users/logout', auth, (req, res) => {
  try {
    const { user } = req;
    const token = req.header('Authorization').replace('Bearer ', '');

    User.removeToken(user, token);
    res.sendStatus(201);
  } catch (error) {
    console.log('error', error);
    res.status(400).send({ error: 'Unable to logout' });
  }
});

// CREATE
router.post('/users', (req, res) => {
  try {
    const user = User.create(req.body);
    const token = User.generateAuthToken(user);

    res.status(201).send({ user, token });
  } catch (error) {
    console.log('error', error);
    res.status(400).send({ error: 'Unable to create user' });
  }
});

// Get solved puzzle ids
router.get('/users/solved', auth, (req, res) => {
  try {
    const user = req.user;
    res.status(201).send(User.getSolved(user));
  } catch (error) {
    res.status(500).send({ error: 'Unable to update user' });
  }
});

// Add Solved puzzle id
router.post('/users/solved', auth, (req, res) => {
  try {
    const { id } = req.body;
    const user = req.user;

    User.addSolved(user, id);
    res.sendStatus(201);
  } catch (error) {
    res.status(500).send({ error: 'Unable to update user' });
  }
});

module.exports = router;
