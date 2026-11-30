/* GigaGear – kontakt obrazac */
(function () {
  'use strict';
  const { api, prikaziPoruku, podaciForme, zauzmi } = window.GG;
  const forma = document.getElementById('forma-kontakt');
  const poruka = document.createElement('div');
  forma.before(poruka);

  // prefill for logged-in users
  window.GG.spreman.then((k) => {
    if (!k) return;
    if (!forma.ime.value) forma.ime.value = `${k.ime} ${k.prezime}`;
    if (!forma.email.value) forma.email.value = k.email;
  });

  forma.addEventListener('submit', (e) => {
    e.preventDefault();
    zauzmi(forma, async () => {
      try {
        await api('/kontakt', { method: 'POST', body: podaciForme(forma) });
        prikaziPoruku(poruka, 'Hvala! Vaša poruka je zaprimljena, odgovorit ćemo u roku od jednog radnog dana.', 'ok');
        forma.poruka.value = '';
      } catch (err) {
        prikaziPoruku(poruka, err.message, 'greska');
      }
    });
  });
})();
