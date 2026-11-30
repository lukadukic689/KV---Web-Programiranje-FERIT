const bcrypt = require('bcryptjs');

const KATEGORIJE = [
  ['misevi', 'Miševi'],
  ['tipkovnice', 'Tipkovnice'],
  ['slusalice', 'Slušalice'],
  ['monitori', 'Monitori'],
  ['racunala', 'Gotova računala'],
  ['komponente', 'Komponente'],
];

const J = { Jamstvo: '24 mjeseca' };

// [kategorija, šifra, naziv, cijena €, zaliha, kratki opis, oznaka slike, opis, specifikacije]
const PROIZVODI = [
  ['misevi', 'GG-M-001', 'Zephyr X1 Wireless', 89.99, 14, 'Bežični, 26 000 DPI, 59 g, 70 h baterije', 'Miš',
    'Ultralagani bežični gaming miš namijenjen natjecateljskim FPS igrama. Optički senzor od 26 000 DPI, bežična veza od 2,4 GHz s odzivom od 1 ms i baterija koja traje do 70 sati igranja.',
    { Senzor: 'Optički, 26 000 DPI, 650 IPS', Veza: '2,4 GHz bežično / USB-C žičano', Masa: '59 g', Baterija: 'Do 70 h, punjenje USB-C', Tipke: '6 programabilnih, optički prekidači (100 M klikova)', ...J }],
  ['misevi', 'GG-M-002', 'Strix M3 Pro', 49.90, 30, 'Žičani, optički senzor 19 000 DPI, 6 tipki', 'Miš',
    'Pouzdan žičani gaming miš s preciznim optičkim senzorom i ergonomskim oblikom za dugotrajno igranje.',
    { Senzor: 'Optički, 19 000 DPI', Veza: 'USB, pleteni kabel 1,8 m', Masa: '78 g', Tipke: '6 programabilnih', ...J }],
  ['misevi', 'GG-M-003', 'Nimbus Ultralight', 74.00, 0, 'Bežični, 49 g, perforirano kućište', 'Miš',
    'Jedan od najlakših bežičnih miševa na tržištu zahvaljujući perforiranom kućištu.',
    { Senzor: 'Optički, 20 000 DPI', Veza: '2,4 GHz bežično', Masa: '49 g', Baterija: 'Do 80 h', ...J }],
  ['misevi', 'GG-M-004', 'Glide XL podloga', 19.90, 40, '900 × 400 mm, šivani rubovi', 'Podloga',
    'Velika podloga od glatke tkanine koja pokriva i miš i tipkovnicu. Gumirana podloga sprječava klizanje.',
    { Dimenzije: '900 × 400 × 4 mm', Površina: 'Glatka tkanina', Rubovi: 'Šivani', ...J }],
  ['tipkovnice', 'GG-T-001', 'Titan K75 TKL', 129.00, 9, 'Mehanička, hot-swap prekidači, RGB, PBT kapice', 'Tipkovnica',
    'Mehanička tipkovnica bez numeričkog dijela s hot-swap podnožjima, tako da prekidače možete mijenjati bez lemljenja.',
    { Raspored: 'TKL (87 tipki)', Prekidači: 'Hot-swap, linearni', Kapice: 'PBT double-shot', Osvjetljenje: 'RGB po tipki', ...J }],
  ['tipkovnice', 'GG-T-002', 'Compact 60 Wireless', 99.00, 18, '60 % raspored, Bluetooth + 2,4 GHz, linearni prekidači', 'Tipkovnica',
    'Kompaktna bežična tipkovnica koja ostavlja više mjesta za pokrete mišem.',
    { Raspored: '60 %', Veza: 'Bluetooth 5.1 / 2,4 GHz / USB-C', Prekidači: 'Linearni', Baterija: 'Do 200 h bez RGB-a', ...J }],
  ['tipkovnice', 'GG-T-003', 'Arena Full-Size', 39.90, 25, 'Puna veličina s numeričkim dijelom, membranska, RGB', 'Tipkovnica',
    'Povoljna tipkovnica pune veličine s tihim membranskim tipkama i RGB osvjetljenjem.',
    { Raspored: 'Puna veličina (104 tipke)', Prekidači: 'Membranski', Osvjetljenje: 'RGB zone', ...J }],
  ['slusalice', 'GG-S-001', 'Echo 7.1 Surround', 69.00, 20, 'Žičane, virtualni 7.1 zvuk, odvojivi mikrofon', 'Slušalice',
    'Udobne žičane slušalice s virtualnim 7.1 prostornim zvukom koji olakšava lociranje protivnika.',
    { Veza: 'USB / 3,5 mm', Driveri: '50 mm', Mikrofon: 'Odvojivi, kardioidni', Masa: '310 g', ...J }],
  ['slusalice', 'GG-S-002', 'Aero Wireless', 119.00, 12, 'Bežične, 40 h baterije, 50 mm driveri', 'Slušalice',
    'Bežične slušalice niske latencije s baterijom za cijeli vikend igranja.',
    { Veza: '2,4 GHz bežično / Bluetooth', Driveri: '50 mm', Baterija: 'Do 40 h', Masa: '290 g', ...J }],
  ['monitori', 'GG-N-001', 'Vista 27" 1440p 165 Hz', 279.00, 8, 'IPS panel, 1 ms, Adaptive Sync, podesivi stalak', 'Monitor',
    'Monitor od 27 inča s oštrom 1440p slikom i osvježavanjem od 165 Hz, idealan za većinu igara.',
    { Dijagonala: '27"', Razlučivost: '2560 × 1440', Osvježavanje: '165 Hz', Panel: 'IPS, 1 ms', Priključci: '2× HDMI 2.0, DisplayPort 1.4', ...J }],
  ['monitori', 'GG-N-002', 'Vista 24" 1080p 240 Hz', 229.00, 11, 'Za natjecateljsko igranje, Fast IPS, 0,5 ms', 'Monitor',
    'Brzi monitor od 24 inča za natjecateljske igre gdje svaka milisekunda znači.',
    { Dijagonala: '24"', Razlučivost: '1920 × 1080', Osvježavanje: '240 Hz', Panel: 'Fast IPS, 0,5 ms', ...J }],
  ['racunala', 'GG-R-001', 'GigaGear Nova 7', 1499.00, 4, '8 jezgri, 32 GB DDR5, RX 8800 16 GB, 1 TB NVMe', 'Računalo',
    'Gotovo gaming računalo za 1440p igranje na visokim postavkama, sastavljeno i testirano u našoj radionici.',
    { Procesor: 'Octa 8700X, 8 jezgri', RAM: '32 GB DDR5 6000', Grafička: 'Vortex RX 8800 16 GB', Pohrana: '1 TB NVMe', Napajanje: '750 W Gold', ...J }],
  ['racunala', 'GG-R-002', 'GigaGear Start 5', 899.00, 6, '6 jezgri, 16 GB DDR5, RX 7600 8 GB, 512 GB NVMe', 'Računalo',
    'Povoljno računalo za 1080p igranje, odličan početak za nove igrače.',
    { Procesor: '6 jezgri', RAM: '16 GB DDR5', Grafička: 'RX 7600 8 GB', Pohrana: '512 GB NVMe', Napajanje: '650 W Bronze', ...J }],
  ['komponente', 'GG-K-001', 'Vortex RX 8800 16 GB', 649.00, 5, 'Grafička kartica, 3 ventilatora, 1440p igranje', 'Grafička',
    'Snažna grafička kartica s 16 GB memorije i tihim hlađenjem s tri ventilatora.',
    { Memorija: '16 GB GDDR6', Hlađenje: '3 ventilatora', Priključci: '3× DisplayPort, 1× HDMI', Potrošnja: '263 W', ...J }],
  ['komponente', 'GG-K-002', 'Octa 8700X', 329.00, 15, 'Procesor, 8 jezgri / 16 niti, do 5,4 GHz', 'Procesor',
    'Osmojezgreni procesor odličan i za igre i za streaming.',
    { Jezgre: '8 / 16 niti', Takt: 'Do 5,4 GHz', Podnožje: 'AM5', TDP: '120 W', ...J }],
  ['komponente', 'GG-K-003', 'Pulse DDR5 32 GB (2×16)', 109.00, 22, '6000 MT/s, CL30, RGB', 'Memorija',
    'Komplet brze DDR5 memorije s niskim latencijama i RGB osvjetljenjem.',
    { Kapacitet: '32 GB (2 × 16 GB)', Brzina: '6000 MT/s', Latencija: 'CL30', ...J }],
  ['komponente', 'GG-K-004', 'Nitro NVMe 1 TB', 79.00, 35, 'PCIe 4.0, 7000 MB/s čitanje', 'SSD',
    'Brzi NVMe SSD koji skraćuje učitavanje igara na nekoliko sekundi.',
    { Kapacitet: '1 TB', Sučelje: 'PCIe 4.0 x4 NVMe', Čitanje: '7000 MB/s', Pisanje: '6000 MB/s', ...J }],
  ['komponente', 'GG-K-005', 'Core B850 ATX', 189.00, 10, 'Matična ploča, DDR5, Wi-Fi 6E, 2× M.2', 'Matična',
    'ATX matična ploča s podrškom za DDR5 memoriju i ugrađenim Wi-Fi 6E.',
    { Format: 'ATX', Podnožje: 'AM5', Memorija: '4× DDR5', Mreža: 'Wi-Fi 6E, 2,5 GbE', ...J }],
  ['komponente', 'GG-K-006', 'Volt 750 W Gold', 99.00, 0, 'Modularno napajanje, 80+ Gold, tihi ventilator', 'Napajanje',
    'Potpuno modularno napajanje visoke učinkovitosti s tihim ventilatorom.',
    { Snaga: '750 W', Certifikat: '80+ Gold', Kabeli: 'Potpuno modularni', ...J }],
];

const KUPCI = [
  ['Ivana', 'Horvat', 'ivana.horvat@primjer.hr', '+385 91 234 5678', 'Ilica 10', '10000 Zagreb', '2026-10-14 09:12:00'],
  ['Marko', 'Kovač', 'marko.kovac@primjer.hr', '+385 98 765 4321', 'Vukovarska 5', '31000 Osijek', '2026-11-02 12:11:00'],
];

// [id, email kupca, datum, status, plaćanje, [[šifra, količina], ...]]
const NARUDZBE = [
  [1005, 'ivana.horvat@primjer.hr', '2026-11-06 10:22:00', 'Isporučeno', 'kartica', [['GG-M-002', 1]]],
  [1006, 'marko.kovac@primjer.hr', '2026-11-10 18:30:00', 'Poslano', 'virman', [['GG-R-001', 1]]],
  [1007, 'ivana.horvat@primjer.hr', '2026-11-11 20:15:00', 'U obradi', 'pouzece', [['GG-M-001', 1], ['GG-T-001', 1]]],
];

const DNEVNIK = [
  ['2026-11-02 12:11:00', 'marko.kovac@primjer.hr', 'Registracija', 'Novi korisnički račun'],
  ['2026-11-10 18:30:00', 'marko.kovac@primjer.hr', 'Narudžba', 'Kreirana narudžba #1006'],
  ['2026-11-11 09:03:00', 'admin@gigagear.hr', 'Izmjena proizvoda', 'Zaliha "Volt 750 W Gold" postavljena na 0'],
  ['2026-11-11 20:15:00', 'ivana.horvat@primjer.hr', 'Narudžba', 'Kreirana narudžba #1007'],
  ['2026-11-12 15:42:00', 'admin@gigagear.hr', 'Prijava', 'Uspješna prijava administratora'],
];

const BESPLATNA_DOSTAVA_IZNAD_CENTI = 10000;
const DOSTAVA_CENTI = 499;

/** Wipes all data and fills the database with the shop's starting data. */
function seed(db, { adminPassword = 'admin123', bcryptCost = 10 } = {}) {
  const hash = (l) => bcrypt.hashSync(l, bcryptCost);

  db.transaction(() => {
    for (const t of ['stavke_narudzbe', 'narudzbe', 'poruke', 'dnevnik', 'proizvodi', 'kategorije', 'korisnici']) {
      db.prepare(`DELETE FROM ${t}`).run();
    }
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'narudzbe'").run();
    const imaSesije = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sesije'").get();
    if (imaSesije) db.prepare('DELETE FROM sesije').run();

    const insKat = db.prepare('INSERT INTO kategorije (slug, naziv, redoslijed) VALUES (?, ?, ?)');
    const katId = {};
    KATEGORIJE.forEach(([slug, naziv], i) => { katId[slug] = insKat.run(slug, naziv, i + 1).lastInsertRowid; });

    const insPro = db.prepare(`INSERT INTO proizvodi
      (sifra, naziv, kategorija_id, cijena_centi, zaliha, kratki_opis, slika_oznaka, opis, specifikacije, kreirano)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-09-01 08:00:00')`);
    const proizvod = {};
    for (const [kat, sifra, naziv, cijena, zaliha, kratko, slika, opis, spec] of PROIZVODI) {
      const centi = Math.round(cijena * 100);
      const id = insPro.run(sifra, naziv, katId[kat], centi, zaliha, kratko, slika, opis, JSON.stringify(spec)).lastInsertRowid;
      proizvod[sifra] = { id, naziv, centi };
    }

    const insKor = db.prepare(`INSERT INTO korisnici
      (ime, prezime, email, lozinka_hash, telefon, adresa, grad, uloga, kreirano)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const korisnik = {};
    korisnik['admin@gigagear.hr'] = insKor.run('Administrator', 'GigaGear', 'admin@gigagear.hr', hash(adminPassword),
      '01 2345 678', 'Ulica Ivana Lučića 5', '10000 Zagreb', 'administrator', '2026-09-01 08:00:00').lastInsertRowid;
    const kupacHash = hash('lozinka123');
    for (const [ime, prezime, email, tel, adresa, grad, kreirano] of KUPCI) {
      korisnik[email] = insKor.run(ime, prezime, email, kupacHash, tel, adresa, grad, 'kupac', kreirano).lastInsertRowid;
    }

    const insNar = db.prepare(`INSERT INTO narudzbe
      (id, korisnik_id, datum, status, nacin_placanja, adresa_dostave, medjuzbroj_centi, dostava_centi, ukupno_centi)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const insSt = db.prepare('INSERT INTO stavke_narudzbe (narudzba_id, proizvod_id, naziv, cijena_centi, kolicina) VALUES (?, ?, ?, ?, ?)');
    for (const [id, email, datum, status, placanje, stavke] of NARUDZBE) {
      const kupac = KUPCI.find((k) => k[2] === email);
      const medju = stavke.reduce((s, [sifra, kol]) => s + proizvod[sifra].centi * kol, 0);
      const dostava = medju > BESPLATNA_DOSTAVA_IZNAD_CENTI ? 0 : DOSTAVA_CENTI;
      insNar.run(id, korisnik[email], datum, status, placanje, `${kupac[4]}, ${kupac[5]}`, medju, dostava, medju + dostava);
      for (const [sifra, kol] of stavke) {
        const p = proizvod[sifra];
        insSt.run(id, p.id, p.naziv, p.centi, kol);
      }
    }

    const insLog = db.prepare('INSERT INTO dnevnik (vrijeme, korisnik_email, radnja, detalji) VALUES (?, ?, ?, ?)');
    for (const row of DNEVNIK) insLog.run(...row);
  })();
}

module.exports = { seed };

if (require.main === module) {
  require('dotenv').config({ quiet: true });
  const path = require('node:path');
  const { openDb } = require('./db');
  const file = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'gigagear.db');
  const db = openDb(file);
  seed(db, { adminPassword: process.env.ADMIN_PASSWORD || 'admin123' });
  console.log(`Baza ${file} je postavljena na početne podatke.`);
  console.log('Administrator: admin@gigagear.hr / ' + (process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD iz .env)' : 'admin123'));
  console.log('Kupci: ivana.horvat@primjer.hr, marko.kovac@primjer.hr / lozinka123');
}
