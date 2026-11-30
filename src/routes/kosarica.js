const express = require('express');
const { HttpError, cijeliBroj, idParam } = require('../http');
const { izracunajKosaricu } = require('../kosarica');
const { dohvatiProizvod } = require('../proizvodi');

const router = express.Router();

/** Re-prices the cart, saves the cleaned list to the session and sends it. */
function posalji(req, res) {
  const r = izracunajKosaricu(req.app.locals.db, req.session.kosarica || []);
  if (r.stavke.length || req.session.kosarica) req.session.kosarica = r.stavke;
  res.json(r.kosarica);
}

function provjeriZalihu(p, kolicina) {
  if (p.zaliha === 0) throw new HttpError(409, `"${p.naziv}" je rasprodan.`);
  if (kolicina > p.zaliha) throw new HttpError(409, `Na zalihi je samo ${p.zaliha} kom proizvoda "${p.naziv}".`);
}

router.get('/kosarica', posalji);

router.post('/kosarica/stavke', (req, res) => {
  const b = req.body || {};
  const proizvodId = cijeliBroj(b.proizvodId, 'proizvodId', { min: 1 });
  const dodaj = b.kolicina === undefined ? 1 : cijeliBroj(b.kolicina, 'kolicina', { min: 1, max: 1000 });
  const p = dohvatiProizvod(req.app.locals.db, proizvodId);
  if (!p) throw new HttpError(404, 'Proizvod ne postoji.');

  const stavke = req.session.kosarica || [];
  const postojeca = stavke.find((s) => s.proizvodId === proizvodId);
  provjeriZalihu(p, (postojeca ? postojeca.kolicina : 0) + dodaj);
  if (postojeca) postojeca.kolicina += dodaj;
  else stavke.push({ proizvodId, kolicina: dodaj });
  req.session.kosarica = stavke;
  posalji(req, res);
});

router.patch('/kosarica/stavke/:proizvodId', (req, res) => {
  const proizvodId = idParam(req, 'proizvodId');
  const kolicina = cijeliBroj((req.body || {}).kolicina, 'kolicina', { min: 1, max: 1000 });
  const stavka = (req.session.kosarica || []).find((s) => s.proizvodId === proizvodId);
  if (!stavka) throw new HttpError(404, 'Proizvod nije u košarici.');
  const p = dohvatiProizvod(req.app.locals.db, proizvodId);
  if (!p) throw new HttpError(404, 'Proizvod ne postoji.');
  provjeriZalihu(p, kolicina);
  stavka.kolicina = kolicina;
  posalji(req, res);
});

router.delete('/kosarica/stavke/:proizvodId', (req, res) => {
  const proizvodId = idParam(req, 'proizvodId');
  const stavke = req.session.kosarica || [];
  if (!stavke.some((s) => s.proizvodId === proizvodId)) throw new HttpError(404, 'Proizvod nije u košarici.');
  req.session.kosarica = stavke.filter((s) => s.proizvodId !== proizvodId);
  posalji(req, res);
});

module.exports = router;
