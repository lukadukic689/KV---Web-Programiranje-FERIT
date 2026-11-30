/** Writes one row to the activity log (dnevnik aktivnosti). */
function zapisi(db, email, radnja, detalji = '') {
  db.prepare('INSERT INTO dnevnik (korisnik_email, radnja, detalji) VALUES (?, ?, ?)')
    .run(email || null, radnja, String(detalji).slice(0, 500));
}

module.exports = { zapisi };
