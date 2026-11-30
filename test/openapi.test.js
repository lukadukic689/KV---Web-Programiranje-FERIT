const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { makeApp, request } = require('./helpers');

const SPEC_PATH = path.join(__dirname, '..', 'src', 'openapi.yaml');

/** Every "METHOD /api/path" registered in the app (all routers are mounted under /api). */
function registriraneRute(app) {
  const rute = new Set();
  const obidi = (stack, uApi) => {
    for (const layer of stack) {
      if (layer.route) {
        if (!uApi) continue; // app-level routes (e.g. /api-docs.json) are not part of the API
        const p = `/api${layer.route.path}`.replace(/:(\w+)/g, '{$1}');
        for (const m of Object.keys(layer.route.methods)) rute.add(`${m.toUpperCase()} ${p}`);
      } else if (layer.handle && Array.isArray(layer.handle.stack)) {
        obidi(layer.handle.stack, true);
      }
    }
  };
  obidi(app.router.stack, false);
  return rute;
}

function dokumentiraneRute(spec) {
  const rute = new Set();
  const METODE = ['get', 'post', 'put', 'patch', 'delete'];
  for (const [p, ops] of Object.entries(spec.paths)) {
    for (const m of Object.keys(ops).filter((k) => METODE.includes(k))) rute.add(`${m.toUpperCase()} ${spec.servers[0].url}${p}`);
  }
  return rute;
}

test('openapi.yaml je ispravan OpenAPI 3 dokument', () => {
  const spec = yaml.load(fs.readFileSync(SPEC_PATH, 'utf8'));
  assert.match(spec.openapi, /^3\./);
  assert.equal(spec.servers[0].url, '/api');
  for (const ime of ['Proizvod', 'Korisnik', 'Kosarica', 'Narudzba', 'Greska']) {
    assert.ok(spec.components.schemas[ime], `shema ${ime}`);
  }
  assert.ok(spec.components.securitySchemes.sesija);
});

test('svaka ruta je dokumentirana i svaka dokumentirana ruta postoji', () => {
  const { app } = makeApp();
  const spec = yaml.load(fs.readFileSync(SPEC_PATH, 'utf8'));
  const reg = registriraneRute(app);
  const dok = dokumentiraneRute(spec);
  assert.ok(reg.size > 20, `pronađeno samo ${reg.size} ruta`);
  assert.deepEqual([...reg].filter((r) => !dok.has(r)).sort(), [], 'rute koje nisu u openapi.yaml');
  assert.deepEqual([...dok].filter((r) => !reg.has(r)).sort(), [], 'dokumentirane rute koje ne postoje');
});

test('sve $ref reference u specifikaciji pokazuju na postojeće komponente', () => {
  const spec = yaml.load(fs.readFileSync(SPEC_PATH, 'utf8'));
  const refs = JSON.stringify(spec).match(/"\$ref":"[^"]+"/g) || [];
  for (const r of refs) {
    const [, , vrsta, ime] = r.slice(8, -1).split('/');
    assert.ok(spec.components[vrsta] && spec.components[vrsta][ime], `nepostojeća referenca ${r}`);
  }
});

test('Swagger UI je dostupan na /api-docs', async () => {
  const { app } = makeApp();
  const res = await request(app).get('/api-docs/');
  assert.equal(res.status, 200);
  assert.match(res.text, /swagger-ui/i);
  const json = await request(app).get('/api-docs.json');
  assert.equal(json.status, 200);
  assert.match(json.body.openapi, /^3\./);
});
