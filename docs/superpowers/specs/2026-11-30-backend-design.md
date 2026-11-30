# GigaGear – backend, baza podataka i Swagger (design)

Date: 2026-11-30
Status: awaiting approval

## Intent

GigaGear is a static, Croatian-language web shop for gaming gear, built for the
FERIT *Web programiranje* course. All content is hardcoded HTML, and every form
posts to `#`. The goal is to make it a working shop: a real backend and database
behind it, a REST API documented in Swagger, and the existing pages wired to
that API so products, login, cart, checkout and the admin panel all work.

## Goals

- REST API covering everything the pages show: products/categories, registration
  and login, cart, orders, contact messages, admin management of products, users
  and orders, the activity log (*dnevnik aktivnosti*) and the admin overview stats.
- A persistent database seeded with the data the HTML shows now (the 18 products,
  admin account, sample customers, orders #1005–#1007 and log entries), so the
  site looks the same on first run, only now it's live.
- Swagger UI at `/api-docs` where every endpoint can be tried, including the
  ones that need a login.
- Every page wired up: no hardcoded product, cart or admin data left in the HTML.
- `npm install && npm run seed && npm start` brings everything up on
  `http://localhost:3000`, with no database server to install.

## Non-goals

- Real payments, sending email (contact form or order confirmation), password
  reset, newsletter sending.
- Product image uploads (cards keep the current text placeholder in `.card-img`).
- Deployment/hosting, Docker.
- Redesign: the existing HTML structure and `css/style.css` stay. JS fills in
  the existing markup and classes.

## Anti-goals (a failure even if it works)

- The site looks or behaves visibly differently from the current pages.
- Plain-text passwords, or secrets/DB files committed to git.
- Admin endpoints reachable without the admin role.
- A Swagger spec that is out of sync with the actual routes.

## Constraints

- No database server, Docker or PHP is installed. Node 24 is installed.
- The UI language is Croatian. API field names follow the existing form `name=`
  attributes (`naziv`, `kategorija`, `cijena`, `zaliha`, `opis`, `ime`,
  `prezime`, `lozinka`, …), and error messages returned to the UI are in Croatian.
- No stack requirement from the course was given. Assumed free choice.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Node.js + Express + SQLite | One language across front and back, zero-install DB file, easy to present. SQLite isn't a DB server; moving to MySQL later means changing the data layer. |
| B | ASP.NET Core 9 + EF Core + SQLite | Built-in Swagger, strongly typed, but heavy and adds C# beside the JS. |
| C | Python FastAPI + SQLite | Least code, auto Swagger, but a third language and an older Python (3.10). |

The user picked **A**.

## Decided

### Stack
- **Express 4/5** serving both the API (`/api/...`) and the static pages.
- **SQLite via `better-sqlite3`** (synchronous, simple). DB file `data/gigagear.db`, gitignored.
- **Sessions in cookies** with `express-session`. The session store is SQLite
  (e.g. `better-sqlite3-session-store`), so logins and guest carts survive a
  server restart. Secret comes from `SESSION_SECRET` in `.env` (an `.env.example`
  is committed).
- **bcrypt** (`bcryptjs`, no native build) for password hashes.
- **Swagger**: a hand-written `openapi.yaml` (OpenAPI 3) served by
  `swagger-ui-express` at `/api-docs`. Auth is the session cookie, so "Try it
  out" works after calling `POST /api/auth/login` in the same Swagger page.

### Project layout
```
package.json  .env.example  .gitignore  README.md
server.js                 # app bootstrap
src/
  db.js                   # connection + schema creation
  seed.js                 # npm run seed – resets and seeds the DB
  middleware/auth.js      # requireLogin, requireAdmin
  log.js                  # write to dnevnik
  routes/                 # auth, kategorije, proizvodi, kosarica, narudzbe,
                          # korisnici, kontakt, dnevnik, statistika
  openapi.yaml
public/                   # existing HTML + css/ moved here (git mv)
  js/api.js               # fetch helper, error handling
  js/layout.js            # navbar: cart count, Prijava/Odjava, admin link
  js/<page>.js            # one script per page
test/                     # API tests (node:test + supertest)
```
The pages move into `public/` so the static server can't expose `server.js`,
`.env` or the DB file.

### Data model
- **kategorije**: `id`, `slug` (`misevi`, `tipkovnice`, `slusalice`, `monitori`, `racunala`, `komponente`, which match the existing `#anchors`), `naziv`
- **proizvodi**: `id`, `naziv`, `kategorija_id`, `cijena` (stored as integer cents, exposed as a number in €), `zaliha`, `kratki_opis` (card line), `opis`, `specifikacije` (JSON key→value, for the spec table on the detail page), `slika_oznaka` (card placeholder text, e.g. "Grafička"), `kreirano`
  - "Dostupno"/"Rasprodano" is derived: `zaliha > 0`
- **korisnici**: `id`, `ime`, `prezime`, `email` (unique, lowercased), `lozinka_hash`, `telefon`, `adresa`, `grad`, `uloga` (`kupac` | `administrator`), `newsletter`, `kreirano`
- **narudzbe**: `id` (seeded so numbering continues from #1007), `korisnik_id`, `datum`, `status` (`U obradi` | `Poslano` | `Isporučeno` | `Otkazano`), `nacin_placanja` (`kartica` | `virman` | `pouzece`), `adresa_dostave`, `medjuzbroj`, `dostava`, `ukupno`
- **stavke_narudzbe**: `narudzba_id`, `proizvod_id`, `naziv` and `cijena` snapshotted at order time, `kolicina`
- **poruke** (contact): `id`, `ime`, `email`, `tema`, `poruka`, `kreirano`
- **dnevnik**: `id`, `vrijeme`, `korisnik_email`, `radnja`, `detalji`

### Business rules
- Shipping: free when the subtotal is over 100 €, otherwise 4,99 € (from `kontakt.html`).
- Checkout requires login. It validates stock, decrements `zaliha`, creates the
  order and its items in one transaction, and empties the cart.
- The cart lives in the session, so guests can fill it. On login, the guest cart is kept.
- Cart quantities are capped at available stock. Sold-out products can't be added.
- Logged to *dnevnik*: registration, login (successful and failed), logout,
  order created, order status change, and product/user create/update/delete.
- An admin can't delete their own account or demote themselves (so the shop
  always has an admin).
- Deleting a product that appears in orders is blocked; set `zaliha` to 0
  instead. Order history keeps snapshots either way.

### API (all under `/api`; 🔒 = login, 👑 = admin)
- `POST /auth/registracija`, `POST /auth/prijava`, `POST /auth/odjava`, `GET /auth/ja`
- `GET /kategorije`
- `GET /proizvodi?q=&kategorija=&cijena_do=&sort=popularno|cijena-asc|cijena-desc|naziv&dostupno=1` (params mirror the existing filter form), `GET /proizvodi/:id`, `GET /proizvodi/:id/slicni`
- 👑 `POST /proizvodi`, `PUT /proizvodi/:id`, `DELETE /proizvodi/:id`
- `GET /kosarica`, `POST /kosarica/stavke`, `PATCH /kosarica/stavke/:proizvodId`, `DELETE /kosarica/stavke/:proizvodId`
- 🔒 `POST /narudzbe` (checkout), `GET /narudzbe` (own; all for admin), `GET /narudzbe/:id`
- 👑 `PATCH /narudzbe/:id/status`
- 👑 `GET /korisnici`, `PUT /korisnici/:id`, `DELETE /korisnici/:id`
- `POST /kontakt`; 👑 `GET /kontakt`
- 👑 `GET /dnevnik`, `GET /statistika`

Errors are JSON `{ "greska": "<Croatian message>" }` with proper status codes
(400 validation, 401 not logged in, 403 not admin, 404, 409 e.g. email taken or
out of stock).

### Frontend wiring
- `proizvodi.html`: renders the category sections from the API, and the filter form filters without a page reload.
- `index.html`: featured products come from the API ("popularno": the four best-selling, falling back to the first four).
- `proizvod.html?id=N`: detail, specifications, similar products, add to cart.
- `kosarica.html`: live cart with quantity changes, removal, totals with shipping, payment method and checkout.
- `prijava.html` / `registracija.html`: real auth. Registration checks that the two passwords match on the client and validates everything on the server.
- `kontakt.html`: sends to `/api/kontakt` and shows a confirmation.
- `admin.html`: redirects non-admins to `prijava.html`. Stats, product CRUD (the existing form handles both add and edit), users, order status changes and the log, all live.
- Navbar on every page: cart count, and "Prijava/Registracija" switches to "Ime · Odjava" (plus "Administracija" for admins).
- The CSS isn't changed except for small additions if needed (e.g. a form message style).

### Testing
- API tests with `node:test` + `supertest` against a temporary DB: auth,
  product filters, cart → checkout (stock and shipping rules), admin guards.
- Manual check of each page in the browser.

## Left to the builder
- Exact validation approach (hand-written checks are fine), module split inside
  `routes/`, the session store package, and the exact seed contents beyond what
  the HTML shows (e.g. "Glide XL podloga" on the detail page becomes a real product).
- Seeded admin login: `admin@gigagear.hr` with a dev password documented in the
  README (the seed reads `ADMIN_PASSWORD` from `.env` if it's set).
