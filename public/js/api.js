/* GigaGear – zajednički pomoćnici za rad s API-jem (učitava se na svakoj stranici) */
(function () {
  'use strict';

  /** Calls the GigaGear API. Resolves with the JSON body, throws Error(greska) with .status on failure. */
  async function api(putanja, { method = 'GET', body } = {}) {
    const opcije = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body !== undefined) {
      opcije.headers['Content-Type'] = 'application/json';
      opcije.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(`/api${putanja}`, opcije);
    } catch (e) {
      const err = new Error('Poslužitelj nije dostupan. Provjerite je li pokrenut (npm start).');
      err.status = 0;
      throw err;
    }
    if (res.status === 204) return null;
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) {
      const err = new Error((data && data.greska) || `Greška ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  /** Escapes text for safe insertion into HTML. */
  function esc(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** 1499 → "1 499,00 €" (format used across the site). */
  function eur(n) {
    const [cijeli, dec] = Number(n || 0).toFixed(2).split('.');
    return `${cijeli.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${dec} €`;
  }

  /** "2026-11-11 20:15:00" (UTC from the database) → "11.11.2026. 21:15" */
  function datum(s, { vrijeme = true } = {}) {
    if (!s) return '';
    const d = new Date(String(s).replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return esc(s);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dio = `${dd}.${mm}.${d.getFullYear()}.`;
    if (!vrijeme) return dio;
    return `${dio} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /** Shows a message box (tip: 'ok' | 'greska' | 'info') inside el. */
  function prikaziPoruku(el, tekst, tip = 'info') {
    if (!el) return;
    el.innerHTML = tekst ? `<div class="alert alert-${tip}" role="${tip === 'greska' ? 'alert' : 'status'}">${esc(tekst)}</div>` : '';
    if (tekst && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /** Reads a form's named fields into a plain object (checkboxes → boolean). */
  function podaciForme(forma) {
    const out = {};
    for (const el of forma.elements) {
      if (!el.name || el.disabled) continue;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type !== 'submit' && el.type !== 'button' && el.type !== 'reset') out[el.name] = el.value;
    }
    return out;
  }

  /** Disables a form's submit button while the promise runs. */
  async function zauzmi(forma, fn) {
    const gumb = forma.querySelector('[type="submit"]');
    if (gumb) gumb.disabled = true;
    try { return await fn(); } finally { if (gumb) gumb.disabled = false; }
  }

  /** Only allows redirects to our own pages (prevents open redirects via ?povratak=). */
  function sigurnaPutanja(p, zadano = 'index.html') {
    return typeof p === 'string' && /^[a-z]+\.html([?#][\w=&#%.-]*)?$/.test(p) ? p : zadano;
  }

  /** The product's image box: its picture from slika_url, otherwise the text label. */
  function slikaProizvoda(p, zamjena) {
    const oznaka = p.slika_oznaka || zamjena;
    if (!p.slika_url) return `<div class="card-img">${esc(oznaka)}</div>`;
    return `<div class="card-img card-img-foto"><img src="${esc(p.slika_url)}" alt="${esc(p.naziv)}" loading="lazy" data-zamjena="${esc(oznaka)}"></div>`;
  }

  // an image that fails to load is replaced by the product's text label
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.hasAttribute('data-zamjena')) return;
    const okvir = img.parentElement;
    okvir.classList.remove('card-img-foto');
    okvir.textContent = img.dataset.zamjena;
  }, true);

  /** Product card in the site's existing markup. oznaka: 'dostupnost' (default) or 'kategorija'. */
  function kartica(p, { oznaka = 'dostupnost' } = {}) {
    const badge = oznaka === 'kategorija'
      ? `<span class="badge">${esc(p.kategorija.naziv)}</span>`
      : (p.dostupno ? '<span class="badge badge-ok">Dostupno</span>' : '<span class="badge badge-warn">Rasprodano</span>');
    const uKosaricu = p.dostupno
      ? `<button type="button" class="btn btn-sm btn-outline" data-u-kosaricu="${p.id}">U košaricu</button>`
      : '';
    return `<article class="card">
      ${slikaProizvoda(p, p.kategorija.naziv)}
      <div class="card-body">
        ${badge}
        <h3>${esc(p.naziv)}</h3>
        <p class="muted">${esc(p.kratki_opis)}</p>
        <span class="price">${eur(p.cijena)}</span>
        <div class="actions">
          <a href="proizvod.html?id=${p.id}" class="btn btn-sm">Detalji</a>
          ${uKosaricu}
        </div>
      </div>
    </article>`;
  }

  window.GG = Object.assign(window.GG || {}, { api, esc, eur, datum, prikaziPoruku, podaciForme, zauzmi, sigurnaPutanja, kartica, slikaProizvoda });
})();
