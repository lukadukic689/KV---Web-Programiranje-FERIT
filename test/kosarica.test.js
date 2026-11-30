const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, agent } = require('./helpers');

// seed ids: 1 Zephyr X1 Wireless (89,99 €, 14 kom), 2 Strix M3 Pro (49,90 €), 3 Nimbus Ultralight (rasprodan)

test('prazna košarica gosta', async () => {
  const { app } = makeApp();
  const res = await agent(app).get('/api/kosarica');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { stavke: [], medjuzbroj: 0, dostava: 0, ukupno: 0, brojArtikala: 0, napomene: [] });
});

test('gost dodaje 2× Zephyr – međuzbroj 179,98 €, dostava besplatna', async () => {
  const { app } = makeApp();
  const a = agent(app);
  const res = await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 2 });
  assert.equal(res.status, 200);
  assert.equal(res.body.medjuzbroj, 179.98);
  assert.equal(res.body.dostava, 0);
  assert.equal(res.body.ukupno, 179.98);
  assert.equal(res.body.brojArtikala, 2);
  assert.equal(res.body.stavke[0].proizvod.naziv, 'Zephyr X1 Wireless');
  assert.equal(res.body.stavke[0].ukupno, 179.98);
  // a second add increases the same line
  const opet = await a.post('/api/kosarica/stavke').send({ proizvodId: 1 });
  assert.equal(opet.body.stavke.length, 1);
  assert.equal(opet.body.stavke[0].kolicina, 3);
});

test('narudžba do 100 € plaća dostavu 4,99 €', async () => {
  const { app } = makeApp();
  const res = await agent(app).post('/api/kosarica/stavke').send({ proizvodId: 2, kolicina: 1 });
  assert.equal(res.body.medjuzbroj, 49.9);
  assert.equal(res.body.dostava, 4.99);
  assert.equal(res.body.ukupno, 54.89);
});

test('rasprodan proizvod se ne može dodati (409)', async () => {
  const { app } = makeApp();
  const res = await agent(app).post('/api/kosarica/stavke').send({ proizvodId: 3 });
  assert.equal(res.status, 409);
  assert.match(res.body.greska, /Nimbus/);
});

test('količina veća od zalihe vraća 409', async () => {
  const { app } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 1 });
  assert.equal((await a.patch('/api/kosarica/stavke/1').send({ kolicina: 15 })).status, 409);
  assert.equal((await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 14 })).status, 409);
  const ok = await a.patch('/api/kosarica/stavke/1').send({ kolicina: 14 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.stavke[0].kolicina, 14);
});

test('neispravna količina ili proizvod vraća 400/404', async () => {
  const { app } = makeApp();
  const a = agent(app);
  assert.equal((await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 0 })).status, 400);
  assert.equal((await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: -2 })).status, 400);
  assert.equal((await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 'pet' })).status, 400);
  assert.equal((await a.post('/api/kosarica/stavke').send({ proizvodId: 9999 })).status, 404);
  assert.equal((await a.patch('/api/kosarica/stavke/2').send({ kolicina: 1 })).status, 404);
});

test('DELETE uklanja stavku', async () => {
  const { app } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 1 });
  await a.post('/api/kosarica/stavke').send({ proizvodId: 2 });
  const res = await a.delete('/api/kosarica/stavke/1');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.stavke.map((s) => s.proizvod.id), [2]);
});

test('košarica gosta ostaje nakon prijave', async () => {
  const { app } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 2, kolicina: 2 });
  await a.post('/api/auth/prijava').send({ email: 'ivana.horvat@primjer.hr', lozinka: 'lozinka123' });
  const res = await a.get('/api/kosarica');
  assert.equal(res.body.brojArtikala, 2);
});

test('ako se zaliha smanji ili proizvod obriše, košarica se prilagođava uz napomenu', async () => {
  const { app, db } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 5 });
  await a.post('/api/kosarica/stavke').send({ proizvodId: 4, kolicina: 1 }); // Glide XL – no orders
  db.prepare('UPDATE proizvodi SET zaliha = 2 WHERE id = 1').run();
  db.prepare('DELETE FROM proizvodi WHERE id = 4').run();
  const res = await a.get('/api/kosarica');
  assert.equal(res.status, 200);
  assert.equal(res.body.stavke.length, 1);
  assert.equal(res.body.stavke[0].kolicina, 2);
  assert.equal(res.body.napomene.length, 2);
  // the adjusted cart is saved
  const opet = await a.get('/api/kosarica');
  assert.equal(opet.body.napomene.length, 0);
});

test('poruka o zalihi spominje količinu koja je već u košarici', async () => {
  const { app } = makeApp();
  const a = agent(app);
  await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 2 });
  const res = await a.post('/api/kosarica/stavke').send({ proizvodId: 1, kolicina: 14 });
  assert.equal(res.status, 409);
  assert.match(res.body.greska, /već imate 2/);
});
