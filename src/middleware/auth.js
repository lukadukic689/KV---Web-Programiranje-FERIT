const { HttpError } = require('../http');

/** Public shape of a user – never includes the password hash. */
function javniKorisnik(k) {
  return {
    id: k.id, ime: k.ime, prezime: k.prezime, email: k.email, uloga: k.uloga,
    telefon: k.telefon, adresa: k.adresa, grad: k.grad,
    newsletter: Boolean(k.newsletter), kreirano: k.kreirano,
  };
}

/** Loads req.korisnik from the session (null for guests or deleted accounts). */
function ucitajKorisnika(req, res, next) {
  req.korisnik = null;
  const id = req.session && req.session.korisnikId;
  if (id) {
    req.korisnik = req.app.locals.db.prepare('SELECT * FROM korisnici WHERE id = ?').get(id) || null;
    if (!req.korisnik) delete req.session.korisnikId;
  }
  next();
}

function requireLogin(req, res, next) {
  if (!req.korisnik) return next(new HttpError(401, 'Za ovu radnju potrebna je prijava.'));
  next();
}

function requireAdmin(req, res, next) {
  if (!req.korisnik) return next(new HttpError(401, 'Za ovu radnju potrebna je prijava.'));
  if (req.korisnik.uloga !== 'administrator') return next(new HttpError(403, 'Za ovu radnju potrebne su administratorske ovlasti.'));
  next();
}

module.exports = { javniKorisnik, ucitajKorisnika, requireLogin, requireAdmin };
