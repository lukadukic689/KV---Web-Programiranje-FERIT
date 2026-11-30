const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, request } = require('./helpers');

test('GET /api/zdravlje vraća status ok', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/zdravlje');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok' });
});

test('statične stranice se poslužuju iz public/', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/index.html');
  assert.equal(res.status, 200);
  assert.match(res.text, /GigaGear/);
  const root = await request(app).get('/');
  assert.equal(root.status, 200);
});

test('nepoznata API ruta vraća 404 s porukom greske', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api/ne-postoji');
  assert.equal(res.status, 404);
  assert.equal(typeof res.body.greska, 'string');
});

test('server ne izlaže izvorni kod ni bazu', async () => {
  const { app } = makeApp();
  for (const p of ['/server.js', '/package.json', '/src/app.js', '/data/gigagear.db', '/.env']) {
    const res = await request(app).get(p);
    assert.equal(res.status, 404, p);
  }
});

test('neispravan JSON vraća 400 s porukom greske', async () => {
  const { app } = makeApp();
  const res = await request(app)
    .post('/api/zdravlje')
    .set('Content-Type', 'application/json')
    .send('{"nije json');
  assert.equal(res.status, 400);
  assert.equal(typeof res.body.greska, 'string');
});
