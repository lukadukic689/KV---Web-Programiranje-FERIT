/* GigaGear – navigacija: stanje prijave, broj artikala u košarici, odjava */
(function () {
  'use strict';
  const { api, esc } = window.GG;

  function poveznicaKosarice() {
    return document.querySelector('.nav-menu a[href="kosarica.html"]');
  }

  function postaviBrojUKosarici(n) {
    const a = poveznicaKosarice();
    if (a) a.textContent = `Košarica (${n})`;
  }

  async function osvjeziKosaricu() {
    try {
      const k = await api('/kosarica');
      postaviBrojUKosarici(k.brojArtikala);
      return k;
    } catch (e) {
      return null;
    }
  }

  function prikaziKorisnika(k) {
    const meni = document.querySelector('.nav-menu');
    if (!meni || !k) return;
    const prijava = meni.querySelector('a[href="prijava.html"]');
    const registracija = meni.querySelector('a[href="registracija.html"]');
    if (prijava) {
      const li = prijava.parentElement;
      li.innerHTML = `<span class="nav-korisnik" title="${esc(k.email)}">${esc(k.ime)}</span>`;
    }
    if (registracija) {
      const li = registracija.parentElement;
      li.innerHTML = '<a href="#" class="btn-nav" id="odjava">Odjava</a>';
      li.querySelector('#odjava').addEventListener('click', async (e) => {
        e.preventDefault();
        try { await api('/auth/odjava', { method: 'POST' }); } catch (err) { /* already logged out */ }
        window.location.href = 'index.html';
      });
    }
    if (k.uloga === 'administrator' && !meni.querySelector('a[href="admin.html"]')) {
      const li = document.createElement('li');
      li.innerHTML = '<a href="admin.html">Administracija</a>';
      const kosarica = poveznicaKosarice();
      meni.insertBefore(li, kosarica ? kosarica.parentElement : null);
      if (/admin\.html$/.test(window.location.pathname)) li.firstChild.classList.add('active');
    }
  }

  // GG.spreman resolves with the logged-in user (or null) once the navbar is updated.
  window.GG.korisnik = null;
  window.GG.spreman = (async () => {
    let k = null;
    try { k = await api('/auth/ja'); } catch (e) { k = null; }
    window.GG.korisnik = k;
    prikaziKorisnika(k);
    osvjeziKosaricu();
    return k;
  })();
  window.GG.osvjeziKosaricu = osvjeziKosaricu;
  window.GG.postaviBrojUKosarici = postaviBrojUKosarici;

  /** Adds a product to the cart and updates the navbar; returns the cart or throws. */
  window.GG.dodajUKosaricu = async function (proizvodId, kolicina = 1) {
    const k = await api('/kosarica/stavke', { method: 'POST', body: { proizvodId, kolicina } });
    postaviBrojUKosarici(k.brojArtikala);
    return k;
  };

  // "U košaricu" buttons on any product card
  document.addEventListener('click', async (e) => {
    const gumb = e.target.closest('[data-u-kosaricu]');
    if (!gumb) return;
    e.preventDefault();
    gumb.disabled = true;
    try {
      await window.GG.dodajUKosaricu(Number(gumb.dataset.uKosaricu), 1);
      window.GG.obavijest('Proizvod je dodan u košaricu.');
    } catch (err) {
      window.GG.obavijest(err.message, 'greska');
    } finally {
      gumb.disabled = false;
    }
  });

  /** Small toast in the corner for quick confirmations. */
  window.GG.obavijest = function (tekst, tip = 'ok') {
    let box = document.getElementById('gg-obavijest');
    if (!box) {
      box = document.createElement('div');
      box.id = 'gg-obavijest';
      box.setAttribute('role', 'status');
      document.body.appendChild(box);
    }
    box.className = `alert alert-${tip} obavijest`;
    box.textContent = tekst;
    clearTimeout(box._t);
    box.hidden = false;
    box._t = setTimeout(() => { box.hidden = true; }, 3000);
  };
})();
