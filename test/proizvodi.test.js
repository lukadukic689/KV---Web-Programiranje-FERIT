const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, request, admin, kupac } = require('./helpers');

const NOVI = { naziv: 'Test miš', kategorija: 'misevi', cijena: 25.5, zaliha: 7, kratki_opis: 'Kratko', opis: 'Dugo', specifikacije: { Masa: '80 g' }, slika_oznaka: 'Miš' };

test('GET /kategorije vraća 6 kategorija redoslijedom iz izbornika', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/kategorije');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((k) => k.slug), ['misevi', 'tipkovnice', 'slusalice', 'monitori', 'racunala', 'komponente']);
  assert.equal(res.body[4].naziv, 'Gotova računala');
});

test('GET /proizvodi vraća sve proizvode u javnom obliku', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi');
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 19);
  const z = res.body.find((p) => p.naziv === 'Zephyr X1 Wireless');
  assert.equal(z.cijena, 89.99);
  assert.equal(z.dostupno, true);
  assert.equal(z.sifra, 'GG-M-001');
  assert.deepEqual(z.kategorija, { id: z.kategorija.id, slug: 'misevi', naziv: 'Miševi' });
  assert.equal(typeof z.specifikacije, 'object');
  assert.equal(z.cijena_centi, undefined);
});

test('filtar po kategoriji', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi?kategorija=misevi');
  assert.equal(res.body.length, 4);
  assert.ok(res.body.every((p) => p.kategorija.slug === 'misevi'));
});

test('pretraga ne razlikuje velika i mala slova i traži i u opisu', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi?q=WIRELESS');
  const nazivi = res.body.map((p) => p.naziv).sort();
  assert.deepEqual(nazivi, ['Aero Wireless', 'Compact 60 Wireless', 'Zephyr X1 Wireless']);
  const hr = await request(app).get('/api/proizvodi?q=bežični');
  assert.ok(hr.body.some((p) => p.naziv === 'Nimbus Ultralight'));
});

test('filtar cijena_do i dostupno', async () => {
  const { app } = makeApp();
  const jeftino = await request(app).get('/api/proizvodi?cijena_do=50');
  assert.ok(jeftino.body.length > 0);
  assert.ok(jeftino.body.every((p) => p.cijena <= 50));
  const dostupno = await request(app).get('/api/proizvodi?dostupno=1');
  assert.equal(dostupno.body.length, 17);
  assert.ok(dostupno.body.every((p) => p.zaliha > 0));
});

test('sortiranje po cijeni i nazivu', async () => {
  const { app } = makeApp();
  const asc = (await request(app).get('/api/proizvodi?sort=cijena-asc')).body.map((p) => p.cijena);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  const desc = (await request(app).get('/api/proizvodi?sort=cijena-desc')).body.map((p) => p.cijena);
  assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
  const naz = (await request(app).get('/api/proizvodi?sort=naziv')).body.map((p) => p.naziv);
  assert.deepEqual(naz, [...naz].sort((a, b) => a.localeCompare(b, 'hr')));
});

test('popularno stavlja najprodavanije proizvode na vrh, a limit ograničava broj', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi?sort=popularno&limit=4');
  assert.equal(res.body.length, 4);
  assert.deepEqual(res.body.map((p) => p.naziv).sort(), ['GigaGear Nova 7', 'Strix M3 Pro', 'Titan K75 TKL', 'Zephyr X1 Wireless']);
});

test('neispravni parametri filtra vraćaju 400', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).get('/api/proizvodi?cijena_do=abc')).status, 400);
  assert.equal((await request(app).get('/api/proizvodi?sort=nesto')).status, 400);
  assert.equal((await request(app).get('/api/proizvodi?kategorija=nepostoji')).status, 400);
});

test('GET /proizvodi/:id i 404 za nepostojeći', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi/1');
  assert.equal(res.status, 200);
  assert.equal(res.body.naziv, 'Zephyr X1 Wireless');
  assert.equal(res.body.specifikacije.Masa, '59 g');
  assert.equal((await request(app).get('/api/proizvodi/9999')).status, 404);
  assert.equal((await request(app).get('/api/proizvodi/abc')).status, 404);
});

test('slični proizvodi su iz iste kategorije, najviše 3 i bez samog proizvoda', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/proizvodi/1/slicni');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0 && res.body.length <= 3);
  assert.ok(res.body.every((p) => p.kategorija.slug === 'misevi' && p.id !== 1));
});

test('gost ne može dodati proizvod (401), kupac ne može (403)', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).post('/api/proizvodi').send(NOVI)).status, 401);
  const k = await kupac(app);
  assert.equal((await k.post('/api/proizvodi').send(NOVI)).status, 403);
  assert.equal((await k.put('/api/proizvodi/1').send(NOVI)).status, 403);
  assert.equal((await k.delete('/api/proizvodi/1')).status, 403);
});

test('administrator dodaje, uređuje i briše proizvod, a radnje se bilježe', async () => {
  const { app, db } = makeApp();
  const a = await admin(app);
  const nov = await a.post('/api/proizvodi').send(NOVI);
  assert.equal(nov.status, 201);
  assert.equal(nov.body.cijena, 25.5);
  assert.equal(nov.body.kategorija.slug, 'misevi');
  assert.match(nov.body.sifra, /^GG-/);

  const kat = db.prepare("SELECT id FROM kategorije WHERE slug = 'tipkovnice'").get().id;
  const ured = await a.put(`/api/proizvodi/${nov.body.id}`).send({ ...NOVI, kategorija: kat, cijena: '30.10', zaliha: 0 });
  assert.equal(ured.status, 200);
  assert.equal(ured.body.cijena, 30.1);
  assert.equal(ured.body.dostupno, false);
  assert.equal(ured.body.kategorija.slug, 'tipkovnice');

  const del = await a.delete(`/api/proizvodi/${nov.body.id}`);
  assert.equal(del.status, 204);
  assert.equal((await request(app).get(`/api/proizvodi/${nov.body.id}`)).status, 404);

  const radnje = db.prepare('SELECT radnja FROM dnevnik ORDER BY id DESC LIMIT 3').all().map((r) => r.radnja);
  assert.deepEqual(radnje, ['Brisanje proizvoda', 'Izmjena proizvoda', 'Novi proizvod']);
});

test('neispravna cijena, zaliha ili kategorija vraćaju 400', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, cijena: 'abc' })).status, 400);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, cijena: -1 })).status, 400);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, zaliha: 1.5 })).status, 400);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, kategorija: 'xyz' })).status, 400);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, naziv: '' })).status, 400);
  assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, specifikacije: 'tekst' })).status, 400);
  assert.equal((await a.put('/api/proizvodi/9999').send(NOVI)).status, 404);
});

test('slika_url se sprema, mijenja i briše; dopušteni su samo http(s) linkovi', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const URL_SLIKE = 'https://primjer.hr/slike/ssd.jpg';
  const nov = await a.post('/api/proizvodi').send({ ...NOVI, slika_url: URL_SLIKE });
  assert.equal(nov.status, 201);
  assert.equal(nov.body.slika_url, URL_SLIKE);
  assert.equal((await request(app).get(`/api/proizvodi/${nov.body.id}`)).body.slika_url, URL_SLIKE);

  const bez = await a.put(`/api/proizvodi/${nov.body.id}`).send({ ...NOVI, slika_url: '' });
  assert.equal(bez.body.slika_url, '');
  assert.equal((await a.post('/api/proizvodi').send(NOVI)).body.slika_url, '');

  for (const los of ['nije-url', 'javascript:alert(1)', 'ftp://primjer.hr/a.jpg', 42]) {
    assert.equal((await a.post('/api/proizvodi').send({ ...NOVI, slika_url: los })).status, 400, String(los));
  }
});

test('brisanje proizvoda koji je u narudžbama vraća 409', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const res = await a.delete('/api/proizvodi/1');
  assert.equal(res.status, 409);
  assert.match(res.body.greska, /narudžb/);
});
