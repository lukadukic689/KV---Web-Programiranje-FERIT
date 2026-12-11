const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS kategorije (
  id     INTEGER PRIMARY KEY,
  slug   TEXT NOT NULL UNIQUE,
  naziv  TEXT NOT NULL,
  redoslijed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS proizvodi (
  id            INTEGER PRIMARY KEY,
  sifra         TEXT NOT NULL UNIQUE,
  naziv         TEXT NOT NULL,
  kategorija_id INTEGER NOT NULL REFERENCES kategorije(id),
  cijena_centi  INTEGER NOT NULL CHECK (cijena_centi >= 0),
  zaliha        INTEGER NOT NULL DEFAULT 0 CHECK (zaliha >= 0),
  kratki_opis   TEXT NOT NULL DEFAULT '',
  opis          TEXT NOT NULL DEFAULT '',
  specifikacije TEXT NOT NULL DEFAULT '{}',
  slika_oznaka  TEXT NOT NULL DEFAULT '',
  slika_url     TEXT NOT NULL DEFAULT '',
  kreirano      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS korisnici (
  id           INTEGER PRIMARY KEY,
  ime          TEXT NOT NULL,
  prezime      TEXT NOT NULL,
  email        TEXT NOT NULL UNIQUE COLLATE NOCASE,
  lozinka_hash TEXT NOT NULL,
  telefon      TEXT NOT NULL DEFAULT '',
  adresa       TEXT NOT NULL DEFAULT '',
  grad         TEXT NOT NULL DEFAULT '',
  uloga        TEXT NOT NULL DEFAULT 'kupac' CHECK (uloga IN ('kupac','administrator')),
  newsletter   INTEGER NOT NULL DEFAULT 0,
  kreirano     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS narudzbe (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  korisnik_id     INTEGER NOT NULL REFERENCES korisnici(id),
  datum           TEXT NOT NULL DEFAULT (datetime('now')),
  status          TEXT NOT NULL DEFAULT 'U obradi'
                  CHECK (status IN ('U obradi','Poslano','Isporučeno','Otkazano')),
  nacin_placanja  TEXT NOT NULL CHECK (nacin_placanja IN ('kartica','virman','pouzece')),
  adresa_dostave  TEXT NOT NULL DEFAULT '',
  medjuzbroj_centi INTEGER NOT NULL,
  dostava_centi   INTEGER NOT NULL,
  ukupno_centi    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS stavke_narudzbe (
  id           INTEGER PRIMARY KEY,
  narudzba_id  INTEGER NOT NULL REFERENCES narudzbe(id) ON DELETE CASCADE,
  proizvod_id  INTEGER REFERENCES proizvodi(id),
  naziv        TEXT NOT NULL,
  cijena_centi INTEGER NOT NULL,
  kolicina     INTEGER NOT NULL CHECK (kolicina > 0)
);

CREATE TABLE IF NOT EXISTS poruke (
  id       INTEGER PRIMARY KEY,
  ime      TEXT NOT NULL,
  email    TEXT NOT NULL,
  tema     TEXT NOT NULL,
  poruka   TEXT NOT NULL,
  kreirano TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dnevnik (
  id             INTEGER PRIMARY KEY,
  vrijeme        TEXT NOT NULL DEFAULT (datetime('now')),
  korisnik_email TEXT,
  radnja         TEXT NOT NULL,
  detalji        TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS ix_proizvodi_kategorija ON proizvodi(kategorija_id);
CREATE INDEX IF NOT EXISTS ix_narudzbe_korisnik ON narudzbe(korisnik_id);
CREATE INDEX IF NOT EXISTS ix_stavke_narudzba ON stavke_narudzbe(narudzba_id);
`;

/** Opens (and creates if needed) the SQLite database with the full schema. */
function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  if (file !== ':memory:') db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  // databases created before the image URL column existed get it added in place
  if (!db.prepare('PRAGMA table_info(proizvodi)').all().some((c) => c.name === 'slika_url')) {
    db.exec("ALTER TABLE proizvodi ADD COLUMN slika_url TEXT NOT NULL DEFAULT ''");
  }
  return db;
}

module.exports = { openDb };
