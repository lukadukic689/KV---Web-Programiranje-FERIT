/* GigaGear – detalji proizvoda */
(function () {
  'use strict';
  const { api, esc, eur, kartica, prikaziPoruku } = window.GG;
  const detalj = document.getElementById('detalj-proizvoda');
  const poruka = document.getElementById('poruka-proizvoda');
  const putanja = document.getElementById('putanja');
  const id = Number(new URLSearchParams(window.location.search).get('id'));

  function nijePronaden(tekst) {
    detalj.innerHTML = `<div><h1>Proizvod nije pronađen</h1>
      <p class="muted">${esc(tekst)}</p>
      <a href="proizvodi.html" class="btn">Pregledaj ponudu</a></div>`;
  }

  function prikazi(p) {
    document.title = `${p.naziv} – GigaGear`;
    putanja.innerHTML = `<a href="index.html">Početna</a> › <a href="proizvodi.html">Proizvodi</a> ›
      <a href="proizvodi.html#${esc(p.kategorija.slug)}">${esc(p.kategorija.naziv)}</a> › ${esc(p.naziv)}`;

    const dostupnost = p.dostupno
      ? `<span class="badge badge-ok">Dostupno – ${p.zaliha} kom na skladištu</span>`
      : '<span class="badge badge-warn">Rasprodano</span>';
    const spec = Object.entries(p.specifikacije || {});
    const kupnja = p.dostupno
      ? `<form id="forma-kosarica">
          <div class="form-row">
            <div class="form-group">
              <label for="kolicina">Količina</label>
              <input type="number" id="kolicina" name="kolicina" value="1" min="1" max="${p.zaliha}" required>
            </div>
          </div>
          <button type="submit" class="btn">Dodaj u košaricu</button>
          <a href="proizvodi.html" class="btn btn-outline">Natrag na proizvode</a>
        </form>`
      : `<p class="muted">Proizvod trenutno nije dostupan.</p>
         <a href="proizvodi.html#${esc(p.kategorija.slug)}" class="btn btn-outline">Pogledaj slične proizvode</a>`;

    detalj.innerHTML = `
      <div class="card-img">${esc(p.slika_oznaka || 'Fotografija proizvoda')}</div>
      <div>
        <span class="badge">${esc(p.kategorija.naziv)}</span>
        ${dostupnost}
        <h1>${esc(p.naziv)}</h1>
        <p class="muted">Šifra proizvoda: ${esc(p.sifra)}</p>
        <p class="price">${eur(p.cijena)}</p>
        <p>${esc(p.opis || p.kratki_opis)}</p>
        ${kupnja}
        ${spec.length ? `<h3 style="margin-top:28px">Specifikacije</h3>
        <table class="specs">${spec.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
      </div>`;

    const forma = document.getElementById('forma-kosarica');
    if (forma) {
      forma.addEventListener('submit', async (e) => {
        e.preventDefault();
        const kolicina = Number(forma.kolicina.value);
        const gumb = forma.querySelector('[type="submit"]');
        gumb.disabled = true;
        try {
          await window.GG.dodajUKosaricu(p.id, kolicina);
          prikaziPoruku(poruka, `Dodano u košaricu: ${kolicina} × ${p.naziv}.`, 'ok');
          poruka.querySelector('.alert').insertAdjacentHTML('beforeend', ' <a href="kosarica.html">Otvori košaricu →</a>');
        } catch (err) {
          prikaziPoruku(poruka, err.message, 'greska');
        } finally {
          gumb.disabled = false;
        }
      });
    }
  }

  async function slicni(p) {
    try {
      const lista = await api(`/proizvodi/${p.id}/slicni`);
      if (!lista.length) return;
      document.getElementById('slicni-grid').innerHTML = lista.map((x) => kartica(x)).join('');
      const svi = document.getElementById('slicni-svi');
      svi.href = `proizvodi.html#${p.kategorija.slug}`;
      svi.textContent = `Sve iz kategorije ${p.kategorija.naziv} →`;
      document.getElementById('slicni-proizvodi').hidden = false;
    } catch (err) { /* similar products are optional */ }
  }

  if (!Number.isInteger(id) || id < 1) {
    nijePronaden('Poveznica ne sadrži ispravan proizvod.');
    return;
  }
  api(`/proizvodi/${id}`)
    .then((p) => { prikazi(p); slicni(p); })
    .catch((err) => nijePronaden(err.status === 404 ? 'Proizvod ne postoji ili je uklonjen iz ponude.' : err.message));
})();
