// Version: 2026-12-05
const log = (req, res, next) => {
  console.log(req.method, req.path);
  next();
};

module.exports = log;
