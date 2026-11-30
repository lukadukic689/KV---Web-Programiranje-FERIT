const express = require('express');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/statistika', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const n = (sql) => db.prepare(sql).get().n;
  res.json({
    proizvoda: n('SELECT COUNT(*) n FROM proizvodi'),
    korisnika: n('SELECT COUNT(*) n FROM korisnici'),
    narudzbiTjedan: n("SELECT COUNT(*) n FROM narudzbe WHERE datum >= datetime('now', '-7 days')"),
    rasprodano: n('SELECT COUNT(*) n FROM proizvodi WHERE zaliha = 0'),
  });
});

module.exports = router;
