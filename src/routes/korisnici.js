const express = require('express');
const { HttpError, tekst, email: emailPolje, idParam } = require('../http');
const { requireAdmin, javniKorisnik } = require('../middleware/auth');
const { zapisi } = require('../log');

const router = express.Router();
const ULOGE = ['kupac', 'administrator'];

const SELECT = `SELECT k.*, (SELECT COUNT(*) FROM narudzbe n WHERE n.korisnik_id = k.id) AS broj_narudzbi FROM korisnici k`;
const prikaz = (k) => ({ ...javniKorisnik(k), brojNarudzbi: k.broj_narudzbi });

router.get('/korisnici', requireAdmin, (req, res) => {
  res.json(req.app.locals.db.prepare(`${SELECT} ORDER BY k.id`).all().map(prikaz));
});

router.put('/korisnici/:id', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const id = idParam(req);
  const stari = db.prepare('SELECT * FROM korisnici WHERE id = ?').get(id);
  if (!stari) throw new HttpError(404, 'Korisnik ne postoji.');
  const b = req.body || {};
  if (!ULOGE.includes(b.uloga)) throw new HttpError(400, `Uloga mora biti jedna od: ${ULOGE.join(', ')}.`);
  const p = {
    ime: tekst(b.ime, 'ime', { max: 80 }),
    prezime: tekst(b.prezime, 'prezime', { max: 80 }),
    email: emailPolje(b.email),
    uloga: b.uloga,
    telefon: b.telefon === undefined ? stari.telefon : tekst(b.telefon, 'telefon', { obavezno: false, max: 40 }),
    adresa: b.adresa === undefined ? stari.adresa : tekst(b.adresa, 'adresa', { obavezno: false, max: 200 }),
    grad: b.grad === undefined ? stari.grad : tekst(b.grad, 'grad', { obavezno: false, max: 100 }),
  };
  if (id === req.korisnik.id && p.uloga !== 'administrator') {
    throw new HttpError(400, 'Ne možete sami sebi oduzeti administratorsku ulogu.');
  }
  if (db.prepare('SELECT 1 FROM korisnici WHERE email = ? AND id != ?').get(p.email, id)) {
    throw new HttpError(409, 'Korisnik s tom e-mail adresom već postoji.');
  }
  db.prepare('UPDATE korisnici SET ime = ?, prezime = ?, email = ?, uloga = ?, telefon = ?, adresa = ?, grad = ? WHERE id = ?')
    .run(p.ime, p.prezime, p.email, p.uloga, p.telefon, p.adresa, p.grad, id);
  const uloga = stari.uloga !== p.uloga ? ` (uloga: ${stari.uloga} → ${p.uloga})` : '';
  zapisi(db, req.korisnik.email, 'Izmjena korisnika', `Uređen korisnik ${p.email}${uloga}`);
  res.json(prikaz(db.prepare(`${SELECT} WHERE k.id = ?`).get(id)));
});

router.delete('/korisnici/:id', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const id = idParam(req);
  if (id === req.korisnik.id) throw new HttpError(400, 'Ne možete obrisati vlastiti račun.');
  const k = db.prepare(`${SELECT} WHERE k.id = ?`).get(id);
  if (!k) throw new HttpError(404, 'Korisnik ne postoji.');
  if (k.broj_narudzbi > 0) throw new HttpError(409, 'Korisnik ima narudžbe pa se ne može obrisati.');
  db.prepare('DELETE FROM korisnici WHERE id = ?').run(id);
  zapisi(db, req.korisnik.email, 'Brisanje korisnika', `Obrisan korisnik ${k.email}`);
  res.status(204).end();
});

module.exports = router;
