const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { openDb } = require('../src/db');
const { seed } = require('../src/seed');

function seeded() {
  const db = openDb(':memory:');
  seed(db, { adminPassword: 'tajna-admin', bcryptCost: 4 });
  return db;
}

test('seed puni 6 kategorija redoslijedom iz izbornika', () => {
  const db = seeded();
  const slugs = db.prepare('SELECT slug FROM kategorije ORDER BY redoslijed').all().map((r) => r.slug);
  assert.deepEqual(slugs, ['misevi', 'tipkovnice', 'slusalice', 'monitori', 'racunala', 'komponente']);
});

test('seed puni 19 proizvoda, dva rasprodana', () => {
  const db = seeded();
  assert.equal(db.prepare('SELECT COUNT(*) n FROM proizvodi').get().n, 19);
  const rasprodano = db.prepare('SELECT naziv FROM proizvodi WHERE zaliha = 0 ORDER BY naziv').all().map((r) => r.naziv);
  assert.deepEqual(rasprodano, ['Nimbus Ultralight', 'Volt 750 W Gold']);
  const z = db.prepare("SELECT * FROM proizvodi WHERE naziv = 'Zephyr X1 Wireless'").get();
  assert.equal(z.cijena_centi, 8999);
  assert.equal(z.zaliha, 14);
  assert.equal(z.sifra, 'GG-M-001');
  assert.equal(JSON.parse(z.specifikacije).Masa, '59 g');
  const glide = db.prepare("SELECT k.slug FROM proizvodi p JOIN kategorije k ON k.id = p.kategorija_id WHERE p.naziv = 'Glide XL podloga'").get();
  assert.equal(glide.slug, 'misevi');
});

test('seed stvara administratora i dva kupca s hashiranim lozinkama', () => {
  const db = seeded();
  const users = db.prepare('SELECT email, uloga, lozinka_hash FROM korisnici ORDER BY id').all();
  assert.deepEqual(users.map((u) => [u.email, u.uloga]), [
    ['admin@gigagear.hr', 'administrator'],
    ['ivana.horvat@primjer.hr', 'kupac'],
    ['marko.kovac@primjer.hr', 'kupac'],
  ]);
  assert.ok(bcrypt.compareSync('tajna-admin', users[0].lozinka_hash));
  assert.ok(bcrypt.compareSync('lozinka123', users[1].lozinka_hash));
});

test('seed stvara narudžbe 1005–1007, a sljedeća dobiva broj 1008', () => {
  const db = seeded();
  const n = db.prepare('SELECT id, status, ukupno_centi FROM narudzbe ORDER BY id').all();
  assert.deepEqual(n, [
    { id: 1005, status: 'Isporučeno', ukupno_centi: 5489 },
    { id: 1006, status: 'Poslano', ukupno_centi: 149900 },
    { id: 1007, status: 'U obradi', ukupno_centi: 21899 },
  ]);
  const stavke1007 = db.prepare('SELECT naziv, kolicina FROM stavke_narudzbe WHERE narudzba_id = 1007 ORDER BY id').all();
  assert.deepEqual(stavke1007.map((s) => s.naziv), ['Zephyr X1 Wireless', 'Titan K75 TKL']);
  const ivana = db.prepare("SELECT id FROM korisnici WHERE email = 'ivana.horvat@primjer.hr'").get().id;
  const id = db.prepare("INSERT INTO narudzbe (korisnik_id, nacin_placanja, medjuzbroj_centi, dostava_centi, ukupno_centi) VALUES (?, 'kartica', 0, 0, 0)").run(ivana).lastInsertRowid;
  assert.equal(Number(id), 1008);
});

test('seed upisuje 5 zapisa u dnevnik', () => {
  const db = seeded();
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dnevnik').get().n, 5);
});

test('ponovni seed briše stare podatke', () => {
  const db = seeded();
  db.prepare("INSERT INTO poruke (ime, email, tema, poruka) VALUES ('a','a@b.hr','t','p')").run();
  seed(db, { adminPassword: 'x', bcryptCost: 4 });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM poruke').get().n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM proizvodi').get().n, 19);
});
