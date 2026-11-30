/* GigaGear – popis proizvoda po kategorijama s filtrima */
(function () {
  'use strict';
  const { api, kartica, esc } = window.GG;
  const lista = document.getElementById('lista-proizvoda');
  const forma = document.getElementById('forma-filtri');
  const POLJA = ['q', 'cijena_do', 'sort', 'dostupno'];
  let kategorije = [];
  let prviPrikaz = true;

  // restore filters from the URL (?q=…&sort=…)
  const url = new URLSearchParams(window.location.search);
  for (const ime of POLJA) {
    if (!url.has(ime) || !forma.elements[ime]) continue;
    const el = forma.elements[ime];
    if (el.type === 'checkbox') el.checked = url.get(ime) === '1';
    else el.value = url.get(ime);
  }

  function parametri() {
    const p = new URLSearchParams();
    const q = forma.elements.q.value.trim();
    const cijena = forma.elements.cijena_do.value.trim().replace(',', '.');
    if (q) p.set('q', q);
    if (cijena) p.set('cijena_do', cijena);
    p.set('sort', forma.elements.sort.value);
    if (forma.elements.dostupno.checked) p.set('dostupno', '1');
    return p;
  }

  function filtriranoJe(p) {
    return p.has('q') || p.has('cijena_do') || p.has('dostupno');
  }

  async function prikazi() {
    const p = parametri();
    let proizvodi;
    try {
      if (!kategorije.length) kategorije = await api('/kategorije');
      proizvodi = await api(`/proizvodi?${p}`);
    } catch (err) {
      lista.innerHTML = `<div class="alert alert-greska">${esc(err.message)}</div>`;
      return;
    }

    const filtrirano = filtriranoJe(p);
    const sekcije = kategorije.map((k) => {
      const uKat = proizvodi.filter((x) => x.kategorija.id === k.id);
      if (!uKat.length && filtrirano) return '';
      return `<section class="section" id="${esc(k.slug)}">
        <div class="section-head"><h2>${esc(k.naziv)}</h2></div>
        <div class="grid">${uKat.length ? uKat.map((x) => kartica(x)).join('') : '<p class="prazno">Trenutno nema proizvoda u ovoj kategoriji.</p>'}</div>
      </section>`;
    }).join('');

    const sazetak = filtrirano
      ? `<p class="muted">Pronađeno proizvoda: <strong>${proizvodi.length}</strong> · <a href="proizvodi.html" id="ponisti-filtre">Poništi filtre</a></p>`
      : '';
    lista.innerHTML = sazetak + (sekcije || '<p class="prazno">Nema proizvoda koji odgovaraju odabranim filtrima.</p>');

    // content didn't exist when the page loaded, so jump to #kategorija now
    if (prviPrikaz && window.location.hash) {
      const cilj = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (cilj) cilj.scrollIntoView({ behavior: 'instant' });
    }
    prviPrikaz = false;
  }

  forma.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = parametri();
    const novi = `${window.location.pathname}${p.toString() ? `?${p}` : ''}`;
    window.history.replaceState(null, '', novi);
    prikazi();
  });
  forma.elements.sort.addEventListener('change', () => forma.requestSubmit());

  lista.addEventListener('click', (e) => {
    if (e.target.id !== 'ponisti-filtre') return;
    e.preventDefault();
    forma.reset();
    forma.elements.sort.value = 'popularno';
    forma.requestSubmit();
  });

  prikazi();
})();
