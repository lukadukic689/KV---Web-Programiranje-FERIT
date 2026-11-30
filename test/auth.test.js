const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, agent, request } = require('./helpers');

const NOVI = { ime: 'Ana', prezime: 'Anić', email: 'ana@primjer.hr', lozinka: 'sigurna123', adresa: 'Trg 1', grad: '21000 Split' };

function zadnjiLog(db) {
  return db.prepare('SELECT * FROM dnevnik ORDER BY id DESC LIMIT 1').get();
}

test('registracija stvara kupca, prijavljuje ga i vraća 201', async () => {
  const { app, db } = makeApp();
  const a = agent(app);
  const res = await a.post('/api/auth/registracija').send(NOVI);
  assert.equal(res.status, 201);
  assert.equal(res.body.email, 'ana@primjer.hr');
  assert.equal(res.body.uloga, 'kupac');
  assert.equal(res.body.lozinka_hash, undefined);
  const ja = await a.get('/api/auth/ja');
  assert.equal(ja.status, 200);
  assert.equal(ja.body.ime, 'Ana');
  assert.equal(zadnjiLog(db).radnja, 'Registracija');
});

test('registracija ne dopušta odabir uloge administratora', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/registracija').send({ ...NOVI, uloga: 'administrator' });
  assert.equal(res.status, 201);
  assert.equal(res.body.uloga, 'kupac');
});

test('registracija s postojećim e-mailom (drugačija velika/mala slova) vraća 409', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/registracija').send({ ...NOVI, email: 'Ivana.Horvat@Primjer.hr' });
  assert.equal(res.status, 409);
  assert.match(res.body.greska, /e-mail/i);
});

test('registracija s lozinkom kraćom od 8 znakova vraća 400', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/registracija').send({ ...NOVI, lozinka: '1234567' });
  assert.equal(res.status, 400);
});

test('registracija bez imena ili s neispravnim e-mailom vraća 400', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).post('/api/auth/registracija').send({ ...NOVI, ime: ' ' })).status, 400);
  assert.equal((await request(app).post('/api/auth/registracija').send({ ...NOVI, email: 'nije-email' })).status, 400);
});

test('prijava s pogrešnom lozinkom vraća 401 i bilježi neuspjelu prijavu', async () => {
  const { app, db } = makeApp();
  const res = await request(app).post('/api/auth/prijava').send({ email: 'admin@gigagear.hr', lozinka: 'krivo-krivo' });
  assert.equal(res.status, 401);
  assert.equal(zadnjiLog(db).radnja, 'Neuspješna prijava');
});

test('prijava nepostojećeg korisnika vraća 401', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/prijava').send({ email: 'nema@primjer.hr', lozinka: 'nesto1234' });
  assert.equal(res.status, 401);
});

test('prijava ne razlikuje velika i mala slova u e-mailu', async () => {
  const { app, db } = makeApp();
  const a = agent(app);
  const res = await a.post('/api/auth/prijava').send({ email: 'ADMIN@GigaGear.hr', lozinka: 'admin123' });
  assert.equal(res.status, 200);
  assert.equal(res.body.uloga, 'administrator');
  assert.equal(res.body.lozinka_hash, undefined);
  assert.equal(zadnjiLog(db).radnja, 'Prijava');
});

test('odjava briše sesiju', async () => {
  const { app, db } = makeApp();
  const a = agent(app);
  await a.post('/api/auth/prijava').send({ email: 'admin@gigagear.hr', lozinka: 'admin123' });
  const out = await a.post('/api/auth/odjava');
  assert.equal(out.status, 204);
  assert.equal((await a.get('/api/auth/ja')).status, 401);
  assert.equal(zadnjiLog(db).radnja, 'Odjava');
});

test('/auth/ja bez prijave vraća 401', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/auth/ja');
  assert.equal(res.status, 401);
  assert.equal(typeof res.body.greska, 'string');
});

test('obrisani korisnik više nije prijavljen', async () => {
  const { app, db } = makeApp();
  const a = agent(app);
  await a.post('/api/auth/registracija').send(NOVI);
  db.prepare("DELETE FROM korisnici WHERE email = 'ana@primjer.hr'").run();
  assert.equal((await a.get('/api/auth/ja')).status, 401);
});

test('"zapamti me" daje trajni kolačić od 30 dana, inače kolačić vrijedi do zatvaranja preglednika', async () => {
  const { app } = makeApp();
  const trajni = await request(app).post('/api/auth/prijava').send({ email: 'admin@gigagear.hr', lozinka: 'admin123', zapamti: true });
  const kolacic = trajni.headers['set-cookie'].find((c) => c.startsWith('gigagear.sid='));
  const istjece = new Date(/Expires=([^;]+)/.exec(kolacic)[1]);
  const dana = (istjece - Date.now()) / 86400000;
  assert.ok(dana > 29 && dana <= 30, `kolačić istječe za ${dana} dana`);

  const sesijski = await request(app).post('/api/auth/prijava').send({ email: 'admin@gigagear.hr', lozinka: 'admin123' });
  const k2 = sesijski.headers['set-cookie'].find((c) => c.startsWith('gigagear.sid='));
  assert.doesNotMatch(k2, /Expires=/);
});
