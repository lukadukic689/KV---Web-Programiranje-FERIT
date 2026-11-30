const express = require('express');
const { HttpError, tekst, email: emailPolje } = require('../http');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();
const TEME = ['Pitanje o proizvodu', 'Status narudžbe', 'Reklamacija / jamstvo', 'Sastavljanje računala', 'Ostalo'];

router.post('/kontakt', (req, res) => {
  const db = req.app.locals.db;
  const b = req.body || {};
  const tema = b.tema === undefined || b.tema === '' ? 'Ostalo' : b.tema;
  if (!TEME.includes(tema)) throw new HttpError(400, `Tema mora biti jedna od: ${TEME.join(', ')}.`);
  const p = {
    ime: tekst(b.ime, 'ime', { max: 120 }),
    email: emailPolje(b.email),
    tema,
    poruka: tekst(b.poruka, 'poruka', { max: 5000 }),
  };
  const id = db.prepare('INSERT INTO poruke (ime, email, tema, poruka) VALUES (?, ?, ?, ?)')
    .run(p.ime, p.email, p.tema, p.poruka).lastInsertRowid;
  res.status(201).json(db.prepare('SELECT * FROM poruke WHERE id = ?').get(id));
});

router.get('/kontakt', requireAdmin, (req, res) => {
  res.json(req.app.locals.db.prepare('SELECT * FROM poruke ORDER BY id DESC').all());
});

module.exports = router;
