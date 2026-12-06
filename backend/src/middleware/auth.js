// Version: 2026-12-05
const jwt = require('../utils/token');
const User = require('../models/user');

const auth = (req, res, next) => {
  try {
    const token = req.header('Authorization').replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.TOKEN_SECRET);
    const user = User.findById(decoded._id);

    if (!user || !user.tokens.includes(token)) {
      throw new Error();
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).send({ error: 'Please authenticate.' });
  }
};

module.exports = auth;
