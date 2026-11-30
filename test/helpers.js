const request = require('supertest');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');

let seedFn = null;
try {
  ({ seed: seedFn } = require('../src/seed'));
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}

/** Fresh app over a fresh in-memory, seeded database. */
function makeApp() {
  const db = openDb(':memory:');
  if (seedFn) seedFn(db, { adminPassword: 'admin123', bcryptCost: 4 });
  const app = createApp({ db, sessionSecret: 'test-secret' });
  return { app, db };
}

/** Agent that keeps cookies between requests (a browser session). */
function agent(app) {
  return request.agent(app);
}

async function prijavljen(app, email, lozinka) {
  const a = agent(app);
  const res = await a.post('/api/auth/prijava').send({ email, lozinka });
  if (res.status !== 200) throw new Error(`Prijava nije uspjela: ${res.status} ${JSON.stringify(res.body)}`);
  return a;
}

const admin = (app) => prijavljen(app, 'admin@gigagear.hr', 'admin123');
const kupac = (app) => prijavljen(app, 'ivana.horvat@primjer.hr', 'lozinka123');
const kupac2 = (app) => prijavljen(app, 'marko.kovac@primjer.hr', 'lozinka123');

module.exports = { makeApp, agent, request, admin, kupac, kupac2 };
