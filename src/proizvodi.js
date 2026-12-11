const { eur } = require('./http');

const SELECT = `
  SELECT p.*, k.slug AS k_slug, k.naziv AS k_naziv,
         COALESCE((SELECT SUM(s.kolicina) FROM stavke_narudzbe s WHERE s.proizvod_id = p.id), 0) AS prodano
  FROM proizvodi p JOIN kategorije k ON k.id = p.kategorija_id`;

/** Public JSON shape of a product row selected with SELECT. */
function javniProizvod(r) {
  let spec = {};
  try { spec = JSON.parse(r.specifikacije || '{}'); } catch { spec = {}; }
  return {
    id: r.id,
    sifra: r.sifra,
    naziv: r.naziv,
    kategorija: { id: r.kategorija_id, slug: r.k_slug, naziv: r.k_naziv },
    cijena: eur(r.cijena_centi),
    zaliha: r.zaliha,
    dostupno: r.zaliha > 0,
    kratki_opis: r.kratki_opis,
    opis: r.opis,
    specifikacije: spec,
    slika_oznaka: r.slika_oznaka,
    slika_url: r.slika_url || '',
  };
}

function dohvatiProizvod(db, id) {
  const r = db.prepare(`${SELECT} WHERE p.id = ?`).get(id);
  return r ? javniProizvod(r) : null;
}

module.exports = { SELECT, javniProizvod, dohvatiProizvod };
