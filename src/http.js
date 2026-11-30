/** Error with an HTTP status and a Croatian message for the client. */
class HttpError extends Error {
  constructor(status, greska) {
    super(greska);
    this.status = status;
  }
}

const eur = (centi) => Math.round(centi) / 100;
const centi = (eurIznos) => Math.round(Number(eurIznos) * 100);

function notFoundApi(req, res) {
  res.status(404).json({ greska: 'Tražena API ruta ne postoji.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ greska: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ greska: 'Neispravan JSON u zahtjevu.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ greska: 'Zahtjev je prevelik.' });
  console.error(err);
  res.status(500).json({ greska: 'Došlo je do greške na poslužitelju.' });
}

/* ---- validation helpers (throw HttpError 400) ---- */

function tekst(vrijednost, polje, { obavezno = true, max = 500 } = {}) {
  if (vrijednost === undefined || vrijednost === null) vrijednost = '';
  if (typeof vrijednost !== 'string' && typeof vrijednost !== 'number') {
    throw new HttpError(400, `Polje "${polje}" mora biti tekst.`);
  }
  const t = String(vrijednost).trim();
  if (obavezno && !t) throw new HttpError(400, `Polje "${polje}" je obavezno.`);
  if (t.length > max) throw new HttpError(400, `Polje "${polje}" može imati najviše ${max} znakova.`);
  return t;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function email(vrijednost, polje = 'email') {
  const e = tekst(vrijednost, polje, { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(e)) throw new HttpError(400, 'E-mail adresa nije ispravna.');
  return e;
}

function cijeliBroj(vrijednost, polje, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = typeof vrijednost === 'string' && vrijednost.trim() !== '' ? Number(vrijednost) : vrijednost;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `Polje "${polje}" mora biti cijeli broj od ${min}${max < Number.MAX_SAFE_INTEGER ? ` do ${max}` : ' naviše'}.`);
  }
  return n;
}

function iznos(vrijednost, polje) {
  const n = typeof vrijednost === 'string' && vrijednost.trim() !== '' ? Number(vrijednost) : vrijednost;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e7) {
    throw new HttpError(400, `Polje "${polje}" mora biti pozitivan broj (npr. 89.99).`);
  }
  return centi(n);
}

function idParam(req, ime = 'id') {
  const n = Number(req.params[ime]);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Traženi zapis ne postoji.');
  return n;
}

module.exports = { HttpError, eur, centi, notFoundApi, errorHandler, tekst, email, cijeliBroj, iznos, idParam };
