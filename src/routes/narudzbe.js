const express = require('express');
const { HttpError, tekst, idParam, eur } = require('../http');
const { requireLogin, requireAdmin } = require('../middleware/auth');
const { zapisi } = require('../log');
const { izracunajKosaricu } = require('../kosarica');

const router = express.Router();
const STATUSI = ['U obradi', 'Poslano', 'Isporučeno', 'Otkazano'];
const PLACANJA = ['kartica', 'virman', 'pouzece'];

const SELECT = `
  SELECT n.*, k.ime AS k_ime, k.prezime AS k_prezime, k.email AS k_email
  FROM narudzbe n JOIN korisnici k ON k.id = n.korisnik_id`;

function javnaNarudzba(db, n) {
  const stavke = db.prepare('SELECT proizvod_id, naziv, cijena_centi, kolicina FROM stavke_narudzbe WHERE narudzba_id = ? ORDER BY id')
    .all(n.id)
    .map((s) => ({ proizvod_id: s.proizvod_id, naziv: s.naziv, cijena: eur(s.cijena_centi), kolicina: s.kolicina }));
  return {
    id: n.id,
    datum: n.datum,
    status: n.status,
    nacin_placanja: n.nacin_placanja,
    adresa_dostave: n.adresa_dostave,
    medjuzbroj: eur(n.medjuzbroj_centi),
    dostava: eur(n.dostava_centi),
    ukupno: eur(n.ukupno_centi),
    stavke,
    kupac: { id: n.korisnik_id, ime: n.k_ime, prezime: n.k_prezime, email: n.k_email },
  };
}

function dohvati(db, id) {
  return db.prepare(`${SELECT} WHERE n.id = ?`).get(id);
}

router.post('/narudzbe', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const b = req.body || {};
  if (!PLACANJA.includes(b.nacin_placanja)) {
    throw new HttpError(400, `Način plaćanja mora biti jedan od: ${PLACANJA.join(', ')}.`);
  }
  const zadana = [req.korisnik.adresa, req.korisnik.grad].filter(Boolean).join(', ');
  const adresa = tekst(b.adresa_dostave, 'adresa_dostave', { obavezno: false, max: 300 }) || zadana;
  if (!adresa) throw new HttpError(400, 'Unesite adresu dostave.');

  const sesijske = req.session.kosarica || [];
  if (!sesijske.length) throw new HttpError(400, 'Košarica je prazna.');

  const id = db.transaction(() => {
    const k = izracunajKosaricu(db, sesijske);
    if (k.kosarica.napomene.length) {
      req.session.kosarica = k.stavke;
      throw new HttpError(409, `Košarica je promijenjena jer se zaliha u međuvremenu promijenila: ${k.kosarica.napomene.join(' ')} Provjerite košaricu i pokušajte ponovno.`);
    }
    if (!k.stavke.length) throw new HttpError(400, 'Košarica je prazna.');

    const novi = Number(db.prepare(`INSERT INTO narudzbe
      (korisnik_id, nacin_placanja, adresa_dostave, medjuzbroj_centi, dostava_centi, ukupno_centi)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(req.korisnik.id, b.nacin_placanja, adresa, k.centi.medjuzbroj, k.centi.dostava, k.centi.ukupno)
      .lastInsertRowid);
    const insSt = db.prepare('INSERT INTO stavke_narudzbe (narudzba_id, proizvod_id, naziv, cijena_centi, kolicina) VALUES (?, ?, ?, ?, ?)');
    const smanji = db.prepare('UPDATE proizvodi SET zaliha = zaliha - ? WHERE id = ? AND zaliha >= ?');
    for (const r of k.redovi) {
      insSt.run(novi, r.proizvod.id, r.proizvod.naziv, r.cijenaCenti, r.kolicina);
      if (smanji.run(r.kolicina, r.proizvod.id, r.kolicina).changes !== 1) {
        throw new HttpError(409, `"${r.proizvod.naziv}" više nema dovoljno na zalihi.`);
      }
    }
    zapisi(db, req.korisnik.email, 'Narudžba', `Kreirana narudžba #${novi} (${eur(k.centi.ukupno).toFixed(2).replace('.', ',')} €)`);
    return novi;
  })();

  req.session.kosarica = [];
  res.status(201).json(javnaNarudzba(db, dohvati(db, id)));
});

router.get('/narudzbe', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const rows = req.korisnik.uloga === 'administrator'
    ? db.prepare(`${SELECT} ORDER BY n.datum DESC, n.id DESC`).all()
    : db.prepare(`${SELECT} WHERE n.korisnik_id = ? ORDER BY n.datum DESC, n.id DESC`).all(req.korisnik.id);
  res.json(rows.map((n) => javnaNarudzba(db, n)));
});

router.get('/narudzbe/:id', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const n = dohvati(db, idParam(req));
  if (!n || (req.korisnik.uloga !== 'administrator' && n.korisnik_id !== req.korisnik.id)) {
    throw new HttpError(404, 'Narudžba ne postoji.');
  }
  res.json(javnaNarudzba(db, n));
});

router.patch('/narudzbe/:id/status', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const id = idParam(req);
  const status = (req.body || {}).status;
  if (!STATUSI.includes(status)) throw new HttpError(400, `Status mora biti jedan od: ${STATUSI.join(', ')}.`);
  const n = dohvati(db, id);
  if (!n) throw new HttpError(404, 'Narudžba ne postoji.');

  if (n.status !== status) {
    if (n.status === 'Otkazano') throw new HttpError(409, 'Otkazana narudžba ne može se ponovno otvoriti.');
    db.transaction(() => {
      db.prepare('UPDATE narudzbe SET status = ? WHERE id = ?').run(status, id);
      if (status === 'Otkazano') {
        // return the goods to stock (products deleted since have proizvod_id NULL)
        db.prepare(`UPDATE proizvodi SET zaliha = zaliha + (
            SELECT SUM(kolicina) FROM stavke_narudzbe s WHERE s.narudzba_id = ? AND s.proizvod_id = proizvodi.id)
          WHERE id IN (SELECT proizvod_id FROM stavke_narudzbe WHERE narudzba_id = ?)`).run(id, id);
      }
      zapisi(db, req.korisnik.email, 'Status narudžbe', `Narudžba #${id}: ${n.status} → ${status}`);
    })();
  }
  res.json(javnaNarudzba(db, dohvati(db, id)));
});

module.exports = router;
