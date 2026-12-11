/* GigaGear – administracija */
(function () {
  'use strict';
  const { api, esc, eur, datum, prikaziPoruku, zauzmi, obavijest } = window.GG;
  const $ = (sel) => document.querySelector(sel);
  const STATUSI = ['U obradi', 'Poslano', 'Isporučeno', 'Otkazano'];
  const PLACANJE = { kartica: 'Kartica', virman: 'Virman', pouzece: 'Pouzeće' };

  const formaP = $('#forma-proizvod');
  const formaK = $('#forma-korisnik');
  let ja = null;
  let proizvodi = [];
  let korisnici = [];

  const prazanRed = (cols, tekst) => `<tr><td colspan="${cols}" class="prazno">${esc(tekst)}</td></tr>`;
  const greskaURedu = (tbody, cols) => (err) => { tbody.innerHTML = prazanRed(cols, err.message); };

  /* ---------- učitavanje ---------- */

  async function ucitajStatistiku() {
    const s = await api('/statistika');
    $('#stat-proizvoda').textContent = s.proizvoda;
    $('#stat-korisnika').textContent = s.korisnika;
    $('#stat-narudzbi').textContent = s.narudzbiTjedan;
    $('#stat-rasprodano').textContent = s.rasprodano;
  }

  async function ucitajKategorije() {
    const kategorije = await api('/kategorije');
    formaP.kategorija.innerHTML = kategorije.map((k) => `<option value="${esc(k.slug)}">${esc(k.naziv)}</option>`).join('');
  }

  async function ucitajProizvode() {
    const tbody = $('#tablica-proizvoda tbody');
    try {
      proizvodi = await api('/proizvodi?sort=naziv');
      proizvodi.sort((a, b) => a.id - b.id);
      tbody.innerHTML = proizvodi.length ? proizvodi.map((p) => `
        <tr data-id="${p.id}">
          <td>${p.id}</td>
          <td><a href="proizvod.html?id=${p.id}">${esc(p.naziv)}</a><br><small class="muted">${esc(p.sifra)}</small></td>
          <td>${esc(p.kategorija.naziv)}</td>
          <td class="num">${eur(p.cijena)}</td>
          <td class="num">${p.zaliha === 0 ? '<span class="badge badge-warn">0</span>' : p.zaliha}</td>
          <td><button class="btn btn-sm btn-outline" type="button" data-uredi-proizvod>Uredi</button>
              <button class="btn btn-sm btn-danger" type="button" data-obrisi-proizvod>Obriši</button></td>
        </tr>`).join('') : prazanRed(6, 'Nema proizvoda.');
    } catch (err) { greskaURedu(tbody, 6)(err); }
  }

  async function ucitajKorisnike() {
    const tbody = $('#tablica-korisnika tbody');
    try {
      korisnici = await api('/korisnici');
      tbody.innerHTML = korisnici.map((k) => `
        <tr data-id="${k.id}">
          <td>${k.id}</td>
          <td>${esc(k.ime)} ${esc(k.prezime)}</td>
          <td>${esc(k.email)}</td>
          <td><span class="badge ${k.uloga === 'administrator' ? 'badge-new' : ''}">${esc(k.uloga)}</span></td>
          <td>${datum(k.kreirano, { vrijeme: false })}</td>
          <td><button class="btn btn-sm btn-outline" type="button" data-uredi-korisnika>Uredi</button>
              ${k.id === ja.id ? '' : '<button class="btn btn-sm btn-danger" type="button" data-obrisi-korisnika>Obriši</button>'}</td>
        </tr>`).join('');
    } catch (err) { greskaURedu(tbody, 6)(err); }
  }

  async function ucitajNarudzbe() {
    const tbody = $('#tablica-narudzbi tbody');
    try {
      const narudzbe = await api('/narudzbe');
      tbody.innerHTML = narudzbe.length ? narudzbe.map((n) => `
        <tr data-id="${n.id}">
          <td>#${n.id}</td>
          <td>${esc(n.kupac.ime)} ${esc(n.kupac.prezime)}</td>
          <td>${datum(n.datum, { vrijeme: false })}</td>
          <td class="num">${eur(n.ukupno)}</td>
          <td><select class="status-select" aria-label="Status narudžbe #${n.id}" data-status="${esc(n.status)}" ${n.status === 'Otkazano' ? 'disabled' : ''}>
            ${STATUSI.map((s) => `<option ${s === n.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select></td>
          <td><button class="btn btn-sm btn-outline" type="button" data-detalji aria-expanded="false">Detalji</button></td>
        </tr>
        <tr class="detalji-narudzbe" data-za="${n.id}" hidden>
          <td colspan="6">
            <strong>Dostava:</strong> ${esc(n.adresa_dostave)} · <strong>Plaćanje:</strong> ${esc(PLACANJE[n.nacin_placanja] || n.nacin_placanja)}
            · <strong>E-mail:</strong> ${esc(n.kupac.email)} · <strong>Vrijeme:</strong> ${datum(n.datum)}
            <ul class="stavke-narudzbe">
              ${n.stavke.map((s) => `<li>${s.kolicina} × ${esc(s.naziv)} – ${eur(s.cijena)}</li>`).join('')}
              <li>Međuzbroj ${eur(n.medjuzbroj)}, dostava ${n.dostava ? eur(n.dostava) : 'besplatna'}</li>
            </ul>
          </td>
        </tr>`).join('') : prazanRed(6, 'Još nema narudžbi.');
    } catch (err) { greskaURedu(tbody, 6)(err); }
  }

  async function ucitajPoruke() {
    const tbody = $('#tablica-poruka tbody');
    try {
      const poruke = await api('/kontakt');
      tbody.innerHTML = poruke.length ? poruke.map((p) => `
        <tr>
          <td>${datum(p.kreirano)}</td>
          <td>${esc(p.ime)}<br><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></td>
          <td>${esc(p.tema)}</td>
          <td style="white-space:pre-wrap">${esc(p.poruka)}</td>
        </tr>`).join('') : prazanRed(4, 'Nema poruka.');
    } catch (err) { greskaURedu(tbody, 4)(err); }
  }

  async function ucitajDnevnik() {
    const tbody = $('#tablica-dnevnika tbody');
    try {
      const zapisi = await api('/dnevnik?limit=50');
      tbody.innerHTML = zapisi.length ? zapisi.map((z) => `
        <tr><td>${datum(z.vrijeme)}</td><td>${esc(z.korisnik_email || '–')}</td><td>${esc(z.radnja)}</td><td>${esc(z.detalji)}</td></tr>`).join('')
        : prazanRed(4, 'Dnevnik je prazan.');
    } catch (err) { greskaURedu(tbody, 4)(err); }
  }

  function osvjeziPregled() {
    ucitajStatistiku().catch(() => {});
    ucitajDnevnik();
  }

  /* ---------- proizvodi ---------- */

  function urediProizvod(p) {
    formaP.uredi_id.value = p.id;
    formaP.naziv.value = p.naziv;
    formaP.kategorija.value = p.kategorija.slug;
    formaP.cijena.value = p.cijena.toFixed(2).replace('.', ',');
    formaP.zaliha.value = p.zaliha;
    formaP.kratki_opis.value = p.kratki_opis;
    formaP.slika_oznaka.value = p.slika_oznaka;
    formaP.slika_url.value = p.slika_url || '';
    formaP.opis.value = p.opis;
    formaP.specifikacije.value = Object.entries(p.specifikacije || {}).map(([k, v]) => `${k}: ${v}`).join('\n');
    $('#naslov-forme-proizvoda').textContent = `Uredi proizvod: ${p.naziv}`;
    prikaziPoruku($('#poruka-proizvoda'), '');
    $('#novi-proizvod').scrollIntoView({ behavior: 'smooth', block: 'start' });
    formaP.naziv.focus({ preventScroll: true });
  }

  function ocistiFormuProizvoda() {
    formaP.reset(); // the reset listener clears the edit state
  }

  /** "Masa: 59 g" lines → { Masa: "59 g" }; throws on lines without a colon. */
  function citajSpecifikacije(tekst) {
    const out = {};
    tekst.split('\n').map((r) => r.trim()).filter(Boolean).forEach((red, i) => {
      const d = red.indexOf(':');
      if (d < 1) throw new Error(`Specifikacije, redak ${i + 1}: koristite oblik "Naziv: vrijednost".`);
      out[red.slice(0, d).trim()] = red.slice(d + 1).trim();
    });
    return out;
  }

  // reset clears visible fields itself; hidden inputs keep their value, so clear edit state here
  formaP.addEventListener('reset', () => {
    formaP.uredi_id.value = '';
    $('#naslov-forme-proizvoda').textContent = 'Dodaj novi proizvod';
    prikaziPoruku($('#poruka-proizvoda'), '');
  });
  $('#gumb-novi-proizvod').addEventListener('click', () => { ocistiFormuProizvoda(); });

  formaP.addEventListener('submit', (e) => {
    e.preventDefault();
    const poruka = $('#poruka-proizvoda');
    zauzmi(formaP, async () => {
      try {
        const cijenaTekst = formaP.cijena.value.trim().replace(/\s/g, '').replace(',', '.');
        if (!/^\d+(\.\d{1,2})?$/.test(cijenaTekst)) throw new Error('Cijena mora biti broj s najviše dvije decimale (npr. 89,99).');
        const tijelo = {
          naziv: formaP.naziv.value,
          kategorija: formaP.kategorija.value,
          cijena: Number(cijenaTekst),
          zaliha: Number(formaP.zaliha.value),
          kratki_opis: formaP.kratki_opis.value,
          slika_oznaka: formaP.slika_oznaka.value,
          slika_url: formaP.slika_url.value.trim(),
          opis: formaP.opis.value,
          specifikacije: citajSpecifikacije(formaP.specifikacije.value),
        };
        const id = formaP.uredi_id.value;
        const p = await api(id ? `/proizvodi/${id}` : '/proizvodi', { method: id ? 'PUT' : 'POST', body: tijelo });
        obavijest(id ? `Proizvod "${p.naziv}" je spremljen.` : `Proizvod "${p.naziv}" je dodan (šifra ${p.sifra}).`);
        ocistiFormuProizvoda();
        prikaziPoruku(poruka, '');
        await ucitajProizvode();
        osvjeziPregled();
        const red = document.querySelector(`#tablica-proizvoda tr[data-id="${p.id}"]`);
        if (red) red.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {
        prikaziPoruku(poruka, err.message, 'greska');
      }
    });
  });

  $('#tablica-proizvoda').addEventListener('click', async (e) => {
    const red = e.target.closest('tr[data-id]');
    if (!red) return;
    const p = proizvodi.find((x) => x.id === Number(red.dataset.id));
    if (!p) return;
    if (e.target.closest('[data-uredi-proizvod]')) urediProizvod(p);
    if (e.target.closest('[data-obrisi-proizvod]')) {
      if (!window.confirm(`Obrisati proizvod "${p.naziv}"?`)) return;
      try {
        await api(`/proizvodi/${p.id}`, { method: 'DELETE' });
        obavijest(`Proizvod "${p.naziv}" je obrisan.`);
        if (formaP.uredi_id.value === String(p.id)) ocistiFormuProizvoda();
        await ucitajProizvode();
        osvjeziPregled();
      } catch (err) {
        obavijest(err.message, 'greska');
      }
    }
  });

  /* ---------- korisnici ---------- */

  formaK.addEventListener('reset', () => { $('#uredi-korisnika').hidden = true; });

  formaK.addEventListener('submit', (e) => {
    e.preventDefault();
    const poruka = $('#poruka-korisnika');
    zauzmi(formaK, async () => {
      try {
        const k = await api(`/korisnici/${formaK.uredi_id.value}`, {
          method: 'PUT',
          body: { ime: formaK.ime.value, prezime: formaK.prezime.value, email: formaK.email.value, uloga: formaK.uloga.value },
        });
        obavijest(`Korisnik ${k.email} je spremljen.`);
        $('#uredi-korisnika').hidden = true;
        prikaziPoruku(poruka, '');
        await ucitajKorisnike();
        ucitajNarudzbe();
        osvjeziPregled();
      } catch (err) {
        prikaziPoruku(poruka, err.message, 'greska');
      }
    });
  });

  $('#tablica-korisnika').addEventListener('click', async (e) => {
    const red = e.target.closest('tr[data-id]');
    if (!red) return;
    const k = korisnici.find((x) => x.id === Number(red.dataset.id));
    if (!k) return;
    if (e.target.closest('[data-uredi-korisnika]')) {
      formaK.uredi_id.value = k.id;
      formaK.ime.value = k.ime;
      formaK.prezime.value = k.prezime;
      formaK.email.value = k.email;
      formaK.uloga.value = k.uloga;
      formaK.uloga.disabled = k.id === ja.id;
      formaK.uloga.title = k.id === ja.id ? 'Ne možete sami sebi promijeniti ulogu.' : '';
      prikaziPoruku($('#poruka-korisnika'), '');
      $('#uredi-korisnika').hidden = false;
      $('#uredi-korisnika').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (e.target.closest('[data-obrisi-korisnika]')) {
      if (!window.confirm(`Obrisati korisnika ${k.email}?`)) return;
      try {
        await api(`/korisnici/${k.id}`, { method: 'DELETE' });
        obavijest(`Korisnik ${k.email} je obrisan.`);
        await ucitajKorisnike();
        osvjeziPregled();
      } catch (err) {
        obavijest(err.message, 'greska');
      }
    }
  });

  /* ---------- narudžbe ---------- */

  $('#tablica-narudzbi').addEventListener('change', async (e) => {
    const sel = e.target.closest('select.status-select');
    if (!sel) return;
    const id = sel.closest('tr').dataset.id;
    const stari = sel.dataset.status;
    if (sel.value === 'Otkazano' && !window.confirm(`Otkazati narudžbu #${id}? Roba se vraća na zalihu, a otkazana narudžba ne može se ponovno otvoriti.`)) {
      sel.value = stari;
      return;
    }
    sel.disabled = true;
    try {
      const n = await api(`/narudzbe/${id}/status`, { method: 'PATCH', body: { status: sel.value } });
      obavijest(`Narudžba #${n.id}: ${stari} → ${n.status}`);
      sel.dataset.status = n.status;
      sel.disabled = n.status === 'Otkazano';
      if (n.status === 'Otkazano') ucitajProizvode();
      osvjeziPregled();
    } catch (err) {
      obavijest(err.message, 'greska');
      sel.value = stari;
      sel.disabled = false;
    }
  });

  $('#tablica-narudzbi').addEventListener('click', (e) => {
    const gumb = e.target.closest('[data-detalji]');
    if (!gumb) return;
    const id = gumb.closest('tr').dataset.id;
    const detalji = document.querySelector(`#tablica-narudzbi tr[data-za="${id}"]`);
    detalji.hidden = !detalji.hidden;
    gumb.setAttribute('aria-expanded', String(!detalji.hidden));
    gumb.textContent = detalji.hidden ? 'Detalji' : 'Sakrij';
  });

  /* ---------- izbornik ---------- */

  document.querySelector('.admin-nav').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    document.querySelectorAll('.admin-nav a').forEach((x) => x.classList.toggle('active', x === a));
  });

  /* ---------- pokretanje ---------- */

  window.GG.spreman.then(async (k) => {
    const info = $('#admin-info');
    if (!k) {
      window.location.replace('prijava.html?povratak=admin.html');
      return;
    }
    if (k.uloga !== 'administrator') {
      info.innerHTML = `Prijavljeni ste kao <strong>${esc(k.email)}</strong>, a za administraciju su potrebne administratorske ovlasti. <a href="index.html">Natrag na početnu</a>`;
      return;
    }
    ja = k;
    info.innerHTML = `Prijavljen kao <strong>${esc(k.email)}</strong> (uloga: administrator)`;
    $('#admin-sadrzaj').hidden = false;
    try { await ucitajKategorije(); } catch (err) { obavijest(err.message, 'greska'); }
    ucitajStatistiku().catch((err) => obavijest(err.message, 'greska'));
    ucitajProizvode();
    ucitajKorisnike();
    ucitajNarudzbe();
    ucitajPoruke();
    ucitajDnevnik();
    if (window.location.hash) {
      const cilj = document.getElementById(window.location.hash.slice(1));
      if (cilj) cilj.scrollIntoView({ behavior: 'instant' });
    }
  });
})();
