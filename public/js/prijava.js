/* GigaGear – prijava */
(function () {
  'use strict';
  const { api, prikaziPoruku, podaciForme, zauzmi, sigurnaPutanja } = window.GG;
  const forma = document.getElementById('forma-prijava');
  const poruka = document.createElement('div');
  forma.before(poruka);

  const povratak = new URLSearchParams(window.location.search).get('povratak');
  if (povratak) prikaziPoruku(poruka, 'Za nastavak se prijavite ili otvorite novi račun.', 'info');

  window.GG.spreman.then((k) => {
    if (k) prikaziPoruku(poruka, `Već ste prijavljeni kao ${k.email}. Možete se prijaviti drugim računom.`, 'info');
  });

  forma.addEventListener('submit', (e) => {
    e.preventDefault();
    zauzmi(forma, async () => {
      const p = podaciForme(forma);
      try {
        const k = await api('/auth/prijava', { method: 'POST', body: { email: p.email, lozinka: p.lozinka, zapamti: p.zapamti } });
        prikaziPoruku(poruka, `Dobrodošli, ${k.ime}!`, 'ok');
        const zadano = k.uloga === 'administrator' ? 'admin.html' : 'index.html';
        window.location.href = sigurnaPutanja(povratak, zadano);
      } catch (err) {
        prikaziPoruku(poruka, err.message, 'greska');
        forma.lozinka.value = '';
        forma.lozinka.focus();
      }
    });
  });
})();
