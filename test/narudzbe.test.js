const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, agent, request, admin, kupac, kupac2 } = require('./helpers');

const zaliha = (db, id) => db.prepare('SELECT zaliha FROM proizvodi WHERE id = ?').get(id).zaliha;

test('gost ne može naručiti (401)', async () => {
  const { app } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 1 });
  assert.equal((await a.post('/api/narudzbe').send({ nacin_placanja: 'kartica' })).status, 401);
});

test('narudžba s praznom košaricom vraća 400', async () => {
  const { app } = makeApp();
  const k = await kupac(app);
  assert.equal((await k.post('/api/narudzbe').send({ nacin_placanja: 'kartica' })).status, 400);
});

test('neispravan način plaćanja vraća 400', async () => {
  const { app } = makeApp();
  const k = await kupac(app);
  await k.post('/api/kosarica/stavke').send({ proizvodId: 1 });
  assert.equal((await k.post('/api/narudzbe').send({ nacin_placanja: 'bitcoin' })).status, 400);
});

test('uspješna narudžba: broj 1008, smanjena zaliha, prazna košarica, zapis u dnevniku', async () => {
  const { app, db } = makeApp();
  const k = await kupac(app);
  await k.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 2 });
  await k.post('/api/kosarica/stavke').send({ proizvodId: 2, kolicina: 1 });
  const res = await k.post('/api/narudzbe').send({ nacin_placanja: 'pouzece' });
  assert.equal(res.status, 201);
  assert.equal(res.body.id, 1008);
  assert.equal(res.body.status, 'U obradi');
  assert.equal(res.body.nacin_placanja, 'pouzece');
  assert.equal(res.body.medjuzbroj, 229.88);
  assert.equal(res.body.dostava, 0);
  assert.equal(res.body.ukupno, 229.88);
  assert.equal(res.body.adresa_dostave, 'Ilica 10, 10000 Zagreb');
  assert.equal(res.body.kupac.email, 'ivana.horvat@primjer.hr');
  assert.deepEqual(res.body.stavke.map((s) => [s.proizvod_id, s.naziv, s.cijena, s.kolicina]), [
    [1, 'Zephyr X1 Wireless', 89.99, 2],
    [2, 'Strix M3 Pro', 49.9, 1],
  ]);
  assert.equal(zaliha(db, 1), 12);
  assert.equal(zaliha(db, 2), 29);
  assert.equal((await k.get('/api/kosarica')).body.stavke.length, 0);
  const log = db.prepare('SELECT * FROM dnevnik ORDER BY id DESC LIMIT 1').get();
  assert.equal(log.radnja, 'Narudžba');
  assert.match(log.detalji, /#1008/);
});

test('narudžba ispod 100 € uključuje dostavu, a adresa se može zadati', async () => {
  const { app } = makeApp();
  const k = await kupac(app);
  await k.post('/api/kosarica/stavke').send({ proizvodId: 2 });
  const res = await k.post('/api/narudzbe').send({ nacin_placanja: 'kartica', adresa_dostave: 'Riva 2, 21000 Split' });
  assert.equal(res.body.dostava, 4.99);
  assert.equal(res.body.ukupno, 54.89);
  assert.equal(res.body.adresa_dostave, 'Riva 2, 21000 Split');
});

test('ako se zaliha u međuvremenu promijeni, narudžba vraća 409 i ništa se ne zapisuje', async () => {
  const { app, db } = makeApp();
  const k = await kupac(app);
  await k.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 5 });
  db.prepare('UPDATE proizvodi SET zaliha = 3 WHERE id = 1').run();
  const brojPrije = db.prepare('SELECT COUNT(*) n FROM narudzbe').get().n;
  const res = await k.post('/api/narudzbe').send({ nacin_placanja: 'kartica' });
  assert.equal(res.status, 409);
  assert.match(res.body.greska, /Zephyr/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM narudzbe').get().n, brojPrije);
  assert.equal(zaliha(db, 1), 3);
  // the cart was adjusted, so a second attempt goes through
  const opet = await k.post('/api/narudzbe').send({ nacin_placanja: 'kartica' });
  assert.equal(opet.status, 201);
  assert.equal(opet.body.stavke[0].kolicina, 3);
  assert.equal(zaliha(db, 1), 0);
});

test('kupac vidi samo svoje narudžbe, najnovije prve', async () => {
  const { app } = makeApp();
  const k = await kupac(app);
  const res = await k.get('/api/narudzbe');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((n) => n.id), [1007, 1005]);
  assert.equal(res.body[0].stavke.length, 2);
  assert.equal((await k.get('/api/narudzbe/1006')).status, 404);
  assert.equal((await k.get('/api/narudzbe/1007')).status, 200);
});

test('administrator vidi sve narudžbe', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const res = await a.get('/api/narudzbe');
  assert.deepEqual(res.body.map((n) => n.id), [1007, 1006, 1005]);
  assert.equal(res.body[1].kupac.ime, 'Marko');
  assert.equal((await a.get('/api/narudzbe/1006')).status, 200);
});

test('gost ne vidi narudžbe (401)', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).get('/api/narudzbe')).status, 401);
});

test('promjena statusa: samo administrator, samo dopuštene vrijednosti, bilježi se', async () => {
  const { app, db } = makeApp();
  const k = await kupac2(app);
  assert.equal((await k.patch('/api/narudzbe/1006/status').send({ status: 'Isporučeno' })).status, 403);
  const a = await admin(app);
  assert.equal((await a.patch('/api/narudzbe/1006/status').send({ status: 'Izgubljeno' })).status, 400);
  assert.equal((await a.patch('/api/narudzbe/9999/status').send({ status: 'Poslano' })).status, 404);
  const res = await a.patch('/api/narudzbe/1006/status').send({ status: 'Isporučeno' });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'Isporučeno');
  const log = db.prepare('SELECT * FROM dnevnik ORDER BY id DESC LIMIT 1').get();
  assert.equal(log.radnja, 'Status narudžbe');
  assert.match(log.detalji, /#1006.*Poslano.*Isporučeno/);
});

test('otkazivanje narudžbe vraća robu na zalihu', async () => {
  const { app, db } = makeApp();
  const a = await admin(app);
  const prije = zaliha(db, 1);
  await a.patch('/api/narudzbe/1007/status').send({ status: 'Otkazano' });
  assert.equal(zaliha(db, 1), prije + 1);
  // cancelling twice does not add stock twice
  await a.patch('/api/narudzbe/1007/status').send({ status: 'Otkazano' });
  assert.equal(zaliha(db, 1), prije + 1);
  // a cancelled order can't be reopened
  assert.equal((await a.patch('/api/narudzbe/1007/status').send({ status: 'Poslano' })).status, 409);
});
