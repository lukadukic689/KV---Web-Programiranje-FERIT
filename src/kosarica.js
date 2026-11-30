const { eur } = require('./http');
const { dohvatiProizvod } = require('./proizvodi');

const BESPLATNA_DOSTAVA_IZNAD_CENTI = 10000;
const DOSTAVA_CENTI = 499;

/** Shipping in cents: free over 100 €, otherwise 4,99 € (nothing for an empty cart). */
function dostavaCenti(medjuzbrojCenti) {
  if (medjuzbrojCenti <= 0) return 0;
  return medjuzbrojCenti > BESPLATNA_DOSTAVA_IZNAD_CENTI ? 0 : DOSTAVA_CENTI;
}

/**
 * Prices the session cart against current products. Drops deleted/sold-out
 * products and clamps quantities to stock, explaining each change in `napomene`.
 * Returns { kosarica: <API shape>, stavke: <cleaned session list>, centi: {...} }.
 */
function izracunajKosaricu(db, sesijskeStavke = []) {
  const napomene = [];
  const stavke = [];
  const redovi = [];
  let medju = 0;

  for (const s of sesijskeStavke) {
    const p = dohvatiProizvod(db, s.proizvodId);
    if (!p) { napomene.push('Proizvod koji ste dodali više nije u ponudi pa je uklonjen iz košarice.'); continue; }
    if (p.zaliha === 0) { napomene.push(`"${p.naziv}" je rasprodan pa je uklonjen iz košarice.`); continue; }
    let kolicina = s.kolicina;
    if (kolicina > p.zaliha) {
      napomene.push(`Količina za "${p.naziv}" smanjena je na ${p.zaliha} jer više nije na zalihi.`);
      kolicina = p.zaliha;
    }
    const cijenaCenti = Math.round(p.cijena * 100);
    medju += cijenaCenti * kolicina;
    stavke.push({ proizvodId: p.id, kolicina });
    redovi.push({ proizvod: p, kolicina, ukupno: eur(cijenaCenti * kolicina), cijenaCenti });
  }

  const dostava = dostavaCenti(medju);
  return {
    stavke,
    redovi,
    centi: { medjuzbroj: medju, dostava, ukupno: medju + dostava },
    kosarica: {
      stavke: redovi.map(({ proizvod, kolicina, ukupno }) => ({ proizvod, kolicina, ukupno })),
      medjuzbroj: eur(medju),
      dostava: eur(dostava),
      ukupno: eur(medju + dostava),
      brojArtikala: stavke.reduce((n, s) => n + s.kolicina, 0),
      napomene,
    },
  };
}

module.exports = { izracunajKosaricu, dostavaCenti };
