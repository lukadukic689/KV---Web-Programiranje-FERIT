# GigaGear – web trgovina gaming opremom

Projektni zadatak iz kolegija **Web programiranje** (FERIT). Web trgovina gaming opreme i računalnih
komponenti s pravim backendom: REST API (Node.js + Express), baza podataka (SQLite) i
dokumentacija API-ja u **Swaggeru**.

## Pokretanje

Potreban je **Node.js 22 ili noviji** (ne treba instalirati poseban poslužitelj baze – SQLite je ugrađen).

```bash
npm install          # instalacija ovisnosti
cp .env.example .env # (neobavezno) postavke – vidi ispod
npm run seed         # (neobavezno) postavlja bazu na početne podatke
npm start            # pokreće poslužitelj
```

- Trgovina: <http://localhost:3000>
- Swagger dokumentacija API-ja: <http://localhost:3000/api-docs>
- OpenAPI specifikacija (JSON): <http://localhost:3000/api-docs.json>

Baza se nalazi u datoteci `data/gigagear.db` i stvara se automatski pri prvom pokretanju
(s početnim podacima). `npm run seed` je briše i ponovno puni početnim podacima.

```bash
npm test             # automatski testovi API-ja (node:test + supertest)
```

### Postavke (`.env`)

| Varijabla        | Zadano              | Opis                                             |
|------------------|---------------------|--------------------------------------------------|
| `PORT`           | `3000`              | Port poslužitelja                                |
| `SESSION_SECRET` | nasumični           | Tajni ključ za kolačiće sesije (postavite ga!)   |
| `ADMIN_PASSWORD` | `admin123`          | Lozinka administratora koju postavlja seed       |
| `DB_PATH`        | `data/gigagear.db`  | Putanja do SQLite baze                           |

### Početni korisnički računi

| Uloga         | E-mail                    | Lozinka      |
|---------------|---------------------------|--------------|
| administrator | `admin@gigagear.hr`       | `admin123`   |
| kupac         | `ivana.horvat@primjer.hr` | `lozinka123` |
| kupac         | `marko.kovac@primjer.hr`  | `lozinka123` |

## Što aplikacija radi

- **Proizvodi** – popis po kategorijama, pretraga, filtar po cijeni i dostupnosti, sortiranje, detalji sa specifikacijama i sličnim proizvodima.
- **Košarica** – radi i za goste (čuva se u sesiji), provjerava zalihu, računa dostavu (besplatna iznad 100 €, inače 4,99 €). Košarica gosta ostaje nakon prijave.
- **Narudžbe** – za naručivanje je potrebna prijava; zaliha se smanjuje u istoj transakciji u kojoj se stvara narudžba. Kupac vidi povijest svojih narudžbi na stranici košarice.
- **Registracija i prijava** – lozinke se spremaju kao bcrypt hash; "Zapamti me" produljuje prijavu na 30 dana.
- **Kontakt obrazac** – poruke se spremaju u bazu i vidljive su administratoru.
- **Administracija** (`admin.html`, samo uloga *administrator*) – pregled, dodavanje/uređivanje/brisanje proizvoda, uređivanje korisnika i uloga, promjena statusa narudžbi (otkazivanje vraća robu na zalihu), poruke i **dnevnik aktivnosti** (prijave, registracije, narudžbe, izmjene).

## API

Svi endpointi su pod `/api`, primaju i vraćaju JSON. Greške imaju oblik `{ "greska": "poruka" }`
(400 neispravni podaci, 401 potrebna prijava, 403 potrebne administratorske ovlasti, 404 ne postoji,
409 sukob – npr. zauzet e-mail ili nedovoljna zaliha). Autentikacija je kolačićem sesije
(`gigagear.sid`) koji postavlja `POST /api/auth/prijava`. Detalji i isprobavanje: **Swagger** na `/api-docs`.

🔒 = potrebna prijava, 👑 = potreban administrator

| Metoda | Putanja | Opis |
|---|---|---|
| POST | `/auth/registracija` | registracija kupca |
| POST | `/auth/prijava` | prijava |
| POST | `/auth/odjava` | odjava |
| GET | `/auth/ja` 🔒 | prijavljeni korisnik |
| GET | `/kategorije` | kategorije |
| GET | `/proizvodi?q=&kategorija=&cijena_do=&dostupno=1&sort=&limit=` | popis proizvoda |
| GET | `/proizvodi/{id}` | detalji proizvoda |
| GET | `/proizvodi/{id}/slicni` | slični proizvodi |
| POST / PUT / DELETE | `/proizvodi`, `/proizvodi/{id}` 👑 | upravljanje proizvodima |
| GET | `/kosarica` | sadržaj košarice |
| POST | `/kosarica/stavke` | dodavanje u košaricu |
| PATCH / DELETE | `/kosarica/stavke/{proizvodId}` | promjena količine / uklanjanje |
| GET / POST | `/narudzbe` 🔒 | moje (ili sve, za administratora) narudžbe / naručivanje |
| GET | `/narudzbe/{id}` 🔒 | detalji narudžbe |
| PATCH | `/narudzbe/{id}/status` 👑 | promjena statusa |
| GET | `/korisnici` 👑 | korisnici |
| PUT / DELETE | `/korisnici/{id}` 👑 | uređivanje / brisanje korisnika |
| POST | `/kontakt` | slanje poruke |
| GET | `/kontakt` 👑 | zaprimljene poruke |
| GET | `/dnevnik?limit=` 👑 | dnevnik aktivnosti |
| GET | `/statistika` 👑 | brojke za pregled |

## Baza podataka

SQLite (`better-sqlite3`). Tablice: `kategorije`, `proizvodi`, `korisnici`, `narudzbe`,
`stavke_narudzbe` (naziv i cijena se pamte u trenutku narudžbe), `poruke`, `dnevnik`
i `sesije`. Cijene se spremaju u centima (cijeli brojevi) kako bi se izbjegle greške zaokruživanja.
Shema je u [`src/db.js`](src/db.js).

## Struktura projekta

```
server.js              pokretanje poslužitelja
src/
  app.js               Express aplikacija (API, Swagger, statične stranice)
  db.js                shema baze
  seed.js              početni podaci (npm run seed)
  openapi.yaml         Swagger / OpenAPI 3 specifikacija
  routes/              API rute (auth, proizvodi, kosarica, narudzbe, korisnici, ...)
  middleware/auth.js   provjera prijave i uloge
  sessionStore.js      spremanje sesija u SQLite
public/                HTML stranice, CSS i JavaScript za preglednik
  js/api.js            pomoćnici za pozive API-ja
  js/layout.js         navigacija (prijava, broj artikala u košarici)
  js/<stranica>.js     skripta pojedine stranice
test/                  testovi API-ja
```
