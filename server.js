require('dotenv').config({ quiet: true });
const path = require('node:path');
const { openDb } = require('./src/db');
const { createApp } = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'gigagear.db');

let secret = process.env.SESSION_SECRET;
if (!secret) {
  secret = require('node:crypto').randomBytes(32).toString('hex');
  console.warn('Upozorenje: SESSION_SECRET nije postavljen (.env) – koristi se nasumični, prijave neće preživjeti ponovno pokretanje.');
}

const db = openDb(DB_PATH);
const brojProizvoda = db.prepare('SELECT COUNT(*) AS n FROM proizvodi').get().n;
if (brojProizvoda === 0) {
  console.log('Baza je prazna – punim početnim podacima (npm run seed za ponovno postavljanje).');
  require('./src/seed').seed(db, { adminPassword: process.env.ADMIN_PASSWORD || 'admin123' });
}

createApp({ db, sessionSecret: secret }).listen(PORT, () => {
  console.log(`GigaGear radi na http://localhost:${PORT}`);
  console.log(`Swagger dokumentacija: http://localhost:${PORT}/api-docs`);
});
