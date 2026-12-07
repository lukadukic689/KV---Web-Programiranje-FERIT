// Prints the tables, structure and rows of the GigaGear SQLite database (read-only).
// Run from anywhere: node provjera-baze.js
const path = require('node:path');
const Database = require('better-sqlite3');
const db = new Database(path.join(__dirname, 'data', 'gigagear.db'), { readonly: true, fileMustExist: true });

console.log('--- TABLES ---');
console.table(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all());

console.log('--- COLUMNS OF proizvodi ---');
console.table(db.prepare('PRAGMA table_info(proizvodi)').all().map((c) => ({ column: c.name, type: c.type })));

console.log('--- FIRST 5 PRODUCTS ---');
console.table(db.prepare('SELECT id, sifra, naziv, cijena_centi, zaliha FROM proizvodi LIMIT 5').all());

console.log('--- USERS (no passwords) ---');
console.table(db.prepare('SELECT id, ime, prezime, email, uloga FROM korisnici').all());
