const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, request, admin, kupac } = require('./helpers');

const PORUKA = { ime: 'Pero Perić', email: 'pero@primjer.hr', tema: 'Status narudžbe', poruka: 'Gdje je moja narudžba?' };

test('administratorske rute zahtijevaju ulogu administratora', async () => {
  const { app } = makeApp();
  const k = await kupac(app);
  for (const [m, p] of [['get', '/api/korisnici'], ['put', '/api/korisnici/2'], ['delete', '/api/korisnici/3'],
    ['get', '/api/kontakt'], ['get', '/api/dnevnik'], ['get', '/api/statistika']]) {
    assert.equal((await k[m](p).send({})).status, 403, `${m} ${p}`);
    assert.equal((await request(app)[m](p).send({})).status, 401, `${m} ${p} gost`);
  }
});

test('popis korisnika bez lozinki', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const res = await a.get('/api/korisnici');
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 3);
  assert.ok(res.body.every((u) => u.lozinka_hash === undefined));
  assert.equal(res.body[1].kreirano.slice(0, 10), '2026-10-14');
  assert.equal(res.body[1].brojNarudzbi, 2);
});

test('administrator uređuje korisnika i mijenja mu ulogu', async () => {
  const { app, db } = makeApp();
  const a = await admin(app);
  const res = await a.put('/api/korisnici/3').send({ ime: 'Marko', prezime: 'Kovačević', email: 'marko.kovac@primjer.hr', uloga: 'administrator' });
  assert.equal(res.status, 200);
  assert.equal(res.body.prezime, 'Kovačević');
  assert.equal(res.body.uloga, 'administrator');
  assert.equal(db.prepare('SELECT radnja FROM dnevnik ORDER BY id DESC LIMIT 1').get().radnja, 'Izmjena korisnika');
});

test('uređivanje korisnika: zauzet e-mail 409, neispravna uloga 400, nepostojeći 404', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const tijelo = { ime: 'Marko', prezime: 'Kovač', email: 'IVANA.horvat@primjer.hr', uloga: 'kupac' };
  assert.equal((await a.put('/api/korisnici/3').send(tijelo)).status, 409);
  assert.equal((await a.put('/api/korisnici/3').send({ ...tijelo, email: 'marko.kovac@primjer.hr', uloga: 'šef' })).status, 400);
  assert.equal((await a.put('/api/korisnici/99').send({ ...tijelo, email: 'x@primjer.hr' })).status, 404);
});

test('administrator ne može sebi oduzeti ulogu ni obrisati vlastiti račun', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const demote = await a.put('/api/korisnici/1').send({ ime: 'Administrator', prezime: 'GigaGear', email: 'admin@gigagear.hr', uloga: 'kupac' });
  assert.equal(demote.status, 400);
  assert.equal((await a.delete('/api/korisnici/1')).status, 400);
});

test('brisanje korisnika: s narudžbama 409, bez narudžbi 204', async () => {
  const { app, db } = makeApp();
  const a = await admin(app);
  assert.equal((await a.delete('/api/korisnici/2')).status, 409);
  await request(app).post('/api/auth/registracija').send({ ime: 'N', prezime: 'N', email: 'n@primjer.hr', lozinka: 'lozinka123' });
  const id = db.prepare("SELECT id FROM korisnici WHERE email = 'n@primjer.hr'").get().id;
  assert.equal((await a.delete(`/api/korisnici/${id}`)).status, 204);
  assert.equal(db.prepare('SELECT radnja FROM dnevnik ORDER BY id DESC LIMIT 1').get().radnja, 'Brisanje korisnika');
});

test('kontakt poruku može poslati svatko, a čita je administrator', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/kontakt').send(PORUKA);
  assert.equal(res.status, 201);
  assert.equal(res.body.ime, 'Pero Perić');
  const a = await admin(app);
  const lista = await a.get('/api/kontakt');
  assert.equal(lista.body.length, 1);
  assert.equal(lista.body[0].poruka, 'Gdje je moja narudžba?');
});

test('kontakt s neispravnim e-mailom, bez poruke ili nepoznatom temom vraća 400', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).post('/api/kontakt').send({ ...PORUKA, email: 'pero' })).status, 400);
  assert.equal((await request(app).post('/api/kontakt').send({ ...PORUKA, poruka: '' })).status, 400);
  assert.equal((await request(app).post('/api/kontakt').send({ ...PORUKA, tema: 'Spam' })).status, 400);
});

test('dnevnik vraća zapise od najnovijeg, uz limit', async () => {
  const { app } = makeApp();
  const a = await admin(app); // the login itself is logged
  const res = await a.get('/api/dnevnik?limit=3');
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 3);
  assert.equal(res.body[0].radnja, 'Prijava');
  assert.equal(res.body[1].detalji, 'Uspješna prijava administratora');
  assert.equal((await a.get('/api/dnevnik?limit=0')).status, 400);
});

test('statistika odgovara početnim podacima', async () => {
  const { app } = makeApp();
  const a = await admin(app);
  const res = await a.get('/api/statistika');
  assert.equal(res.status, 200);
  assert.equal(res.body.proizvoda, 19);
  assert.equal(res.body.korisnika, 3);
  assert.equal(res.body.rasprodano, 2);
  assert.equal(typeof res.body.narudzbiTjedan, 'number');
});
