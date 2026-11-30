const express = require('express');
const { cijeliBroj } = require('../http');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/dnevnik', requireAdmin, (req, res) => {
  const limit = req.query.limit === undefined ? 50 : cijeliBroj(req.query.limit, 'limit', { min: 1, max: 500 });
  res.json(req.app.locals.db
    .prepare('SELECT id, vrijeme, korisnik_email, radnja, detalji FROM dnevnik ORDER BY id DESC LIMIT ?')
    .all(limit));
});

module.exports = router;
