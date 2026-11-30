const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const session = require('express-session');
const { SqliteSessionStore } = require('./sessionStore');
const { notFoundApi, errorHandler } = require('./http');
const { ucitajKorisnika } = require('./middleware/auth');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const ROUTES_DIR = path.join(__dirname, 'routes');

/**
 * Builds the Express app: JSON API under /api, Swagger UI under /api-docs,
 * static pages from public/.
 */
function createApp({ db, sessionSecret }) {
  if (!sessionSecret) throw new Error('sessionSecret je obavezan');
  const app = express();
  app.locals.db = db;
  app.disable('x-powered-by');

  app.use(express.json({ limit: '100kb' }));
  app.use(session({
    name: 'gigagear.sid',
    secret: sessionSecret,
    store: new SqliteSessionStore(db),
    resave: false,
    saveUninitialized: false,
    // browser-session cookie by default; "zapamti me" at login extends it to 30 days
    cookie: { httpOnly: true, sameSite: 'lax' },
  }));

  const api = express.Router();
  api.use(ucitajKorisnika);
  api.get('/zdravlje', (req, res) => res.json({ status: 'ok' }));

  // every file in src/routes exports an express.Router mounted at /api
  if (fs.existsSync(ROUTES_DIR)) {
    for (const f of fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.js')).sort()) {
      api.use(require(path.join(ROUTES_DIR, f)));
    }
  }
  api.use(notFoundApi);
  app.use('/api', api);

  const docs = path.join(__dirname, 'openapi.yaml');
  if (fs.existsSync(docs)) require('./swagger').mount(app, docs);

  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
  app.use(errorHandler);
  return app;
}

module.exports = { createApp, PUBLIC_DIR };
