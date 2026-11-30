const express = require('express');
const bcrypt = require('bcryptjs');
const { HttpError, tekst, email: emailPolje } = require('../http');
const { javniKorisnik, requireLogin } = require('../middleware/auth');
const { zapisi } = require('../log');

const router = express.Router();
const MIN_LOZINKA = 8;
// compared against when the e-mail doesn't exist, so both cases take the same time
const LAZNI_HASH = bcrypt.hashSync('lazna-lozinka', 10);

function lozinka(v) {
  if (typeof v !== 'string' || v.length < MIN_LOZINKA) {
    throw new HttpError(400, `Lozinka mora imati najmanje ${MIN_LOZINKA} znakova.`);
  }
  if (v.length > 200) throw new HttpError(400, 'Lozinka je predugačka.');
  return v;
}

const ZAPAMTI_MS = 30 * 24 * 60 * 60 * 1000;

/** Starts a fresh session for the user, keeping the guest cart. */
function prijavi(req, korisnikId, zapamti = false) {
  const kosarica = req.session.kosarica;
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.korisnikId = korisnikId;
      if (kosarica) req.session.kosarica = kosarica;
      if (zapamti) req.session.cookie.maxAge = ZAPAMTI_MS;
      req.session.save((e) => (e ? reject(e) : resolve()));
    });
  });
}

router.post('/auth/registracija', async (req, res) => {
  const db = req.app.locals.db;
  const b = req.body || {};
  const podaci = {
    ime: tekst(b.ime, 'ime', { max: 80 }),
    prezime: tekst(b.prezime, 'prezime', { max: 80 }),
    email: emailPolje(b.email),
    lozinka: lozinka(b.lozinka),
    telefon: tekst(b.telefon, 'telefon', { obavezno: false, max: 40 }),
    adresa: tekst(b.adresa, 'adresa', { obavezno: false, max: 200 }),
    grad: tekst(b.grad, 'grad', { obavezno: false, max: 100 }),
    newsletter: b.newsletter === true || b.newsletter === 1 || b.newsletter === '1' ? 1 : 0,
  };
  if (db.prepare('SELECT 1 FROM korisnici WHERE email = ?').get(podaci.email)) {
    throw new HttpError(409, 'Korisnik s tom e-mail adresom već postoji.');
  }
  const hash = await bcrypt.hash(podaci.lozinka, 10);
  const id = db.prepare(`INSERT INTO korisnici (ime, prezime, email, lozinka_hash, telefon, adresa, grad, newsletter)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(podaci.ime, podaci.prezime, podaci.email, hash, podaci.telefon, podaci.adresa, podaci.grad, podaci.newsletter)
    .lastInsertRowid;
  zapisi(db, podaci.email, 'Registracija', 'Novi korisnički račun');
  await prijavi(req, Number(id));
  res.status(201).json(javniKorisnik(db.prepare('SELECT * FROM korisnici WHERE id = ?').get(id)));
});

router.post('/auth/prijava', async (req, res) => {
  const db = req.app.locals.db;
  const b = req.body || {};
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const loz = typeof b.lozinka === 'string' ? b.lozinka : '';
  if (!email || !loz) throw new HttpError(400, 'Unesite e-mail adresu i lozinku.');

  const k = db.prepare('SELECT * FROM korisnici WHERE email = ?').get(email);
  const ok = await bcrypt.compare(loz, k ? k.lozinka_hash : LAZNI_HASH);
  if (!k || !ok) {
    zapisi(db, email, 'Neuspješna prijava', 'Pogrešan e-mail ili lozinka');
    throw new HttpError(401, 'Pogrešan e-mail ili lozinka.');
  }
  await prijavi(req, k.id, b.zapamti === true || b.zapamti === '1' || b.zapamti === 1);
  zapisi(db, k.email, 'Prijava', k.uloga === 'administrator' ? 'Uspješna prijava administratora' : 'Uspješna prijava');
  res.json(javniKorisnik(k));
});

router.post('/auth/odjava', (req, res, next) => {
  if (req.korisnik) zapisi(req.app.locals.db, req.korisnik.email, 'Odjava', '');
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('gigagear.sid');
    res.status(204).end();
  });
});

router.get('/auth/ja', requireLogin, (req, res) => {
  res.json(javniKorisnik(req.korisnik));
});

module.exports = router;
