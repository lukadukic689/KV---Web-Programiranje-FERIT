/* GigaGear – registracija */
(function () {
  'use strict';
  const { api, prikaziPoruku, podaciForme, zauzmi, sigurnaPutanja } = window.GG;
  const forma = document.getElementById('forma-registracija');
  const poruka = document.createElement('div');
  forma.before(poruka);
  const povratak = new URLSearchParams(window.location.search).get('povratak');

  // keep ?povratak when switching to the login page
  const naPrijavu = document.querySelector('.form-footer a[href="prijava.html"]');
  if (naPrijavu && povratak) naPrijavu.href = `prijava.html?povratak=${encodeURIComponent(sigurnaPutanja(povratak))}`;

  forma.lozinka2.addEventListener('input', () => {
    forma.lozinka2.setCustomValidity(forma.lozinka2.value === forma.lozinka.value ? '' : 'Lozinke se ne podudaraju.');
  });

  forma.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = podaciForme(forma);
    if (p.lozinka !== p.lozinka2) {
      prikaziPoruku(poruka, 'Lozinke se ne podudaraju.', 'greska');
      forma.lozinka2.focus();
      return;
    }
    zauzmi(forma, async () => {
      try {
        const k = await api('/auth/registracija', {
          method: 'POST',
          body: {
            ime: p.ime, prezime: p.prezime, email: p.email, lozinka: p.lozinka,
            telefon: p.telefon, adresa: p.adresa, grad: p.grad, newsletter: p.newsletter,
          },
        });
        prikaziPoruku(poruka, `Račun je otvoren. Dobrodošli, ${k.ime}!`, 'ok');
        setTimeout(() => { window.location.href = sigurnaPutanja(povratak, 'index.html'); }, 800);
      } catch (err) {
        prikaziPoruku(poruka, err.message, 'greska');
      }
    });
  });
})();
