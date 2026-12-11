const express = require('express');
const { HttpError, tekst, cijeliBroj, iznos, idParam, eur } = require('../http');
const { requireAdmin } = require('../middleware/auth');
const { zapisi } = require('../log');
const { SELECT, javniProizvod, dohvatiProizvod } = require('../proizvodi');

const router = express.Router();
const SORT = ['popularno', 'cijena-asc', 'cijena-desc', 'naziv'];
const PREFIKS = { misevi: 'M', tipkovnice: 'T', slusalice: 'S', monitori: 'N', racunala: 'R', komponente: 'K' };

const normaliziraj = (s) => String(s).toLocaleLowerCase('hr');

function kategorija(db, v) {
  if (v === undefined || v === null || v === '') throw new HttpError(400, 'Polje "kategorija" je obavezno.');
  const k = /^\d+$/.test(String(v))
    ? db.prepare('SELECT * FROM kategorije WHERE id = ?').get(Number(v))
    : db.prepare('SELECT * FROM kategorije WHERE slug = ?').get(String(v));
  if (!k) throw new HttpError(400, 'Odabrana kategorija ne postoji.');
  return k;
}

router.get('/proizvodi', (req, res) => {
  const db = req.app.locals.db;
  const { q, kategorija: kat, cijena_do: cijenaDo, sort = 'popularno', dostupno, limit } = req.query;
  if (!SORT.includes(sort)) throw new HttpError(400, `Parametar "sort" mora biti jedan od: ${SORT.join(', ')}.`);

  const where = [];
  const params = [];
  if (kat) { where.push('k.id = ?'); params.push(kategorija(db, kat).id); }
  if (cijenaDo !== undefined && cijenaDo !== '') { where.push('p.cijena_centi <= ?'); params.push(iznos(cijenaDo, 'cijena_do')); }
  if (dostupno === '1' || dostupno === 'true') where.push('p.zaliha > 0');

  let rows = db.prepare(`${SELECT}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}`).all(...params);

  if (q && String(q).trim()) {
    const rijeci = normaliziraj(q).split(/\s+/).filter(Boolean);
    rows = rows.filter((r) => {
      const tekstP = normaliziraj(`${r.naziv} ${r.kratki_opis} ${r.opis} ${r.k_naziv}`);
      return rijeci.every((w) => tekstP.includes(w));
    });
  }

  const usporedi = {
    popularno: (a, b) => b.prodano - a.prodano || a.id - b.id,
    'cijena-asc': (a, b) => a.cijena_centi - b.cijena_centi || a.id - b.id,
    'cijena-desc': (a, b) => b.cijena_centi - a.cijena_centi || a.id - b.id,
    naziv: (a, b) => a.naziv.localeCompare(b.naziv, 'hr'),
  }[sort];
  rows.sort(usporedi);

  if (limit !== undefined) rows = rows.slice(0, cijeliBroj(limit, 'limit', { min: 1, max: 100 }));
  res.json(rows.map(javniProizvod));
});

router.get('/proizvodi/:id', (req, res) => {
  const p = dohvatiProizvod(req.app.locals.db, idParam(req));
  if (!p) throw new HttpError(404, 'Proizvod ne postoji.');
  res.json(p);
});

router.get('/proizvodi/:id/slicni', (req, res) => {
  const db = req.app.locals.db;
  const p = dohvatiProizvod(db, idParam(req));
  if (!p) throw new HttpError(404, 'Proizvod ne postoji.');
  const rows = db.prepare(`${SELECT} WHERE p.kategorija_id = ? AND p.id != ? ORDER BY (p.zaliha > 0) DESC, p.id LIMIT 3`)
    .all(p.kategorija.id, p.id);
  res.json(rows.map(javniProizvod));
});

/** Optional image link: empty, or an absolute http(s) URL. */
function slikaUrl(v) {
  const t = tekst(v, 'slika_url', { obavezno: false, max: 1000 });
  if (!t) return '';
  let u;
  try { u = new URL(t); } catch { u = null; }
  if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) {
    throw new HttpError(400, 'Polje "slika_url" mora biti ispravna http(s) adresa slike.');
  }
  return u.href;
}

function procitajProizvod(db, b = {}) {
  const k = kategorija(db, b.kategorija);
  let spec = b.specifikacije === undefined || b.specifikacije === null ? {} : b.specifikacije;
  if (typeof spec !== 'object' || Array.isArray(spec)) {
    throw new HttpError(400, 'Polje "specifikacije" mora biti objekt (naziv → vrijednost).');
  }
  spec = Object.fromEntries(Object.entries(spec)
    .map(([kk, v]) => [String(kk).trim().slice(0, 60), String(v).trim().slice(0, 200)])
    .filter(([kk, v]) => kk && v));
  return {
    naziv: tekst(b.naziv, 'naziv', { max: 120 }),
    kategorija: k,
    cijena_centi: iznos(b.cijena, 'cijena'),
    zaliha: cijeliBroj(b.zaliha, 'zaliha', { min: 0, max: 100000 }),
    kratki_opis: tekst(b.kratki_opis, 'kratki_opis', { obavezno: false, max: 200 }),
    opis: tekst(b.opis, 'opis', { obavezno: false, max: 5000 }),
    specifikacije: JSON.stringify(spec),
    slika_oznaka: tekst(b.slika_oznaka, 'slika_oznaka', { obavezno: false, max: 30 }) || k.naziv,
    slika_url: slikaUrl(b.slika_url),
  };
}

function novaSifra(db, k) {
  const prefiks = `GG-${PREFIKS[k.slug] || 'X'}-`;
  const zadnja = db.prepare('SELECT sifra FROM proizvodi WHERE sifra LIKE ? ORDER BY sifra DESC LIMIT 1').get(`${prefiks}%`);
  const n = zadnja ? Number(zadnja.sifra.slice(prefiks.length)) + 1 : 1;
  return prefiks + String(n).padStart(3, '0');
}

router.post('/proizvodi', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const p = procitajProizvod(db, req.body);
  const id = db.prepare(`INSERT INTO proizvodi
    (sifra, naziv, kategorija_id, cijena_centi, zaliha, kratki_opis, opis, specifikacije, slika_oznaka, slika_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(novaSifra(db, p.kategorija), p.naziv, p.kategorija.id, p.cijena_centi, p.zaliha, p.kratki_opis, p.opis, p.specifikacije, p.slika_oznaka, p.slika_url)
    .lastInsertRowid;
  zapisi(db, req.korisnik.email, 'Novi proizvod', `Dodan proizvod "${p.naziv}"`);
  res.status(201).json(dohvatiProizvod(db, id));
});

router.put('/proizvodi/:id', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const id = idParam(req);
  const stari = db.prepare('SELECT * FROM proizvodi WHERE id = ?').get(id);
  if (!stari) throw new HttpError(404, 'Proizvod ne postoji.');
  const p = procitajProizvod(db, req.body);
  const sifra = stari.kategorija_id === p.kategorija.id ? stari.sifra : novaSifra(db, p.kategorija);
  db.prepare(`UPDATE proizvodi SET sifra = ?, naziv = ?, kategorija_id = ?, cijena_centi = ?, zaliha = ?,
    kratki_opis = ?, opis = ?, specifikacije = ?, slika_oznaka = ?, slika_url = ? WHERE id = ?`)
    .run(sifra, p.naziv, p.kategorija.id, p.cijena_centi, p.zaliha, p.kratki_opis, p.opis, p.specifikacije, p.slika_oznaka, p.slika_url, id);

  const promjene = [];
  if (stari.naziv !== p.naziv) promjene.push(`naziv "${stari.naziv}" → "${p.naziv}"`);
  if (stari.cijena_centi !== p.cijena_centi) promjene.push(`cijena ${eur(stari.cijena_centi)} → ${eur(p.cijena_centi)} €`);
  if (stari.zaliha !== p.zaliha) promjene.push(`zaliha ${stari.zaliha} → ${p.zaliha}`);
  zapisi(db, req.korisnik.email, 'Izmjena proizvoda', `"${p.naziv}"${promjene.length ? `: ${promjene.join(', ')}` : ''}`);
  res.json(dohvatiProizvod(db, id));
});

router.delete('/proizvodi/:id', requireAdmin, (req, res) => {
  const db = req.app.locals.db;
  const id = idParam(req);
  const p = db.prepare('SELECT * FROM proizvodi WHERE id = ?').get(id);
  if (!p) throw new HttpError(404, 'Proizvod ne postoji.');
  if (db.prepare('SELECT 1 FROM stavke_narudzbe WHERE proizvod_id = ?').get(id)) {
    throw new HttpError(409, 'Proizvod se nalazi u narudžbama pa se ne može obrisati. Postavite zalihu na 0.');
  }
  db.prepare('DELETE FROM proizvodi WHERE id = ?').run(id);
  zapisi(db, req.korisnik.email, 'Brisanje proizvoda', `Obrisan proizvod "${p.naziv}"`);
  res.status(204).end();
});

module.exports = router;
