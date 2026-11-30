/* GigaGear – košarica, naplata i povijest narudžbi */
(function () {
  'use strict';
  const { api, esc, eur, datum, prikaziPoruku, zauzmi } = window.GG;
  const tbody = document.querySelector('#stavke-kosarice tbody');
  const poruka = document.getElementById('poruka-kosarice');
  const formaNarudzbe = document.getElementById('forma-narudzba');
  const naplataGost = document.getElementById('naplata-gost');
  const PLACANJE = { kartica: 'Kartica', virman: 'Virman', pouzece: 'Pouzeće' };
  const BOJA_STATUSA = { 'U obradi': 'badge-new', Poslano: 'badge-ok', Isporučeno: 'badge-ok', Otkazano: 'badge-warn' };
  let kosarica = null;

  function prikaziKosaricu(k) {
    kosarica = k;
    window.GG.postaviBrojUKosarici(k.brojArtikala);
    if (k.napomene && k.napomene.length) prikaziPoruku(poruka, k.napomene.join(' '), 'info');

    if (!k.stavke.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="prazno">Košarica je prazna. <a href="proizvodi.html">Pregledaj ponudu →</a></td></tr>';
    } else {
      tbody.innerHTML = k.stavke.map(({ proizvod: p, kolicina, ukupno }) => `
        <tr data-id="${p.id}">
          <td><a href="proizvod.html?id=${p.id}">${esc(p.naziv)}</a><br><small class="muted">${esc(p.sifra)}</small></td>
          <td class="num">${eur(p.cijena)}</td>
          <td><input type="number" value="${kolicina}" min="1" max="${p.zaliha}" aria-label="Količina za ${esc(p.naziv)}"></td>
          <td class="num">${eur(ukupno)}</td>
          <td><button class="btn btn-sm btn-danger" type="button" data-ukloni>Ukloni</button></td>
        </tr>`).join('');
    }

    document.getElementById('medjuzbroj').textContent = eur(k.medjuzbroj);
    document.getElementById('dostava').textContent = !k.stavke.length ? '–' : (k.dostava === 0 ? 'Besplatna' : eur(k.dostava));
    document.getElementById('ukupno').textContent = eur(k.ukupno);
    azurirajNaplatu();
  }

  function azurirajNaplatu() {
    const prazna = !kosarica || !kosarica.stavke.length;
    const prijavljen = Boolean(window.GG.korisnik);
    formaNarudzbe.hidden = prazna || !prijavljen;
    naplataGost.hidden = prazna || prijavljen;
  }

  async function ucitaj() {
    try {
      prikaziKosaricu(await api('/kosarica'));
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5">${esc(err.message)}</td></tr>`;
    }
  }

  // quantity change
  tbody.addEventListener('change', async (e) => {
    const input = e.target.closest('input[type="number"]');
    if (!input) return;
    const id = Number(input.closest('tr').dataset.id);
    const kolicina = Number(input.value);
    if (!Number.isInteger(kolicina) || kolicina < 1) {
      prikaziPoruku(poruka, 'Količina mora biti cijeli broj veći od 0.', 'greska');
      ucitaj();
      return;
    }
    try {
      prikaziPoruku(poruka, '');
      prikaziKosaricu(await api(`/kosarica/stavke/${id}`, { method: 'PATCH', body: { kolicina } }));
    } catch (err) {
      prikaziPoruku(poruka, err.message, 'greska');
      ucitaj();
    }
  });

  // remove item
  tbody.addEventListener('click', async (e) => {
    const gumb = e.target.closest('[data-ukloni]');
    if (!gumb) return;
    gumb.disabled = true;
    try {
      prikaziPoruku(poruka, '');
      prikaziKosaricu(await api(`/kosarica/stavke/${gumb.closest('tr').dataset.id}`, { method: 'DELETE' }));
    } catch (err) {
      prikaziPoruku(poruka, err.message, 'greska');
      ucitaj();
    }
  });

  // checkout
  formaNarudzbe.addEventListener('submit', (e) => {
    e.preventDefault();
    zauzmi(formaNarudzbe, async () => {
      try {
        const n = await api('/narudzbe', {
          method: 'POST',
          body: { nacin_placanja: formaNarudzbe.nacin_placanja.value, adresa_dostave: formaNarudzbe.adresa_dostave.value },
        });
        prikaziPoruku(poruka, `Hvala na kupnji! Narudžba #${n.id} je zaprimljena (ukupno ${eur(n.ukupno)}, plaćanje: ${PLACANJE[n.nacin_placanja]}).`, 'ok');
        await ucitaj();
        ucitajNarudzbe();
      } catch (err) {
        if (err.status === 401) { window.location.href = 'prijava.html?povratak=kosarica.html'; return; }
        prikaziPoruku(poruka, err.message, 'greska');
        ucitaj();
      }
    });
  });

  async function ucitajNarudzbe() {
    const sekcija = document.getElementById('moje-narudzbe');
    if (!window.GG.korisnik || window.GG.korisnik.uloga === 'administrator') return;
    try {
      const narudzbe = await api('/narudzbe');
      if (!narudzbe.length) return;
      sekcija.querySelector('tbody').innerHTML = narudzbe.map((n) => `
        <tr>
          <td>#${n.id}</td>
          <td>${datum(n.datum, { vrijeme: false })}</td>
          <td>${n.stavke.map((s) => `${s.kolicina} × ${esc(s.naziv)}`).join('<br>')}</td>
          <td class="num">${eur(n.ukupno)}</td>
          <td><span class="badge ${BOJA_STATUSA[n.status] || ''}">${esc(n.status)}</span></td>
        </tr>`).join('');
      sekcija.hidden = false;
    } catch (err) { /* history is optional */ }
  }

  window.GG.spreman.then((k) => {
    if (k) {
      formaNarudzbe.adresa_dostave.value = [k.adresa, k.grad].filter(Boolean).join(', ');
      ucitajNarudzbe();
    }
    azurirajNaplatu();
  });
  ucitaj();
})();
