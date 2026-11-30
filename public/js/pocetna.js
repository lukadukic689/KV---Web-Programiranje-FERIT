/* GigaGear – početna: izdvojeni (najprodavaniji) proizvodi */
(function () {
  'use strict';
  const { api, kartica, esc } = window.GG;
  const grid = document.getElementById('izdvojeni');

  api('/proizvodi?sort=popularno&limit=4')
    .then((proizvodi) => {
      grid.innerHTML = proizvodi.length
        ? proizvodi.map((p) => kartica(p, { oznaka: 'kategorija' })).join('')
        : '<p class="prazno">Trenutno nema proizvoda u ponudi.</p>';
    })
    .catch((err) => { grid.innerHTML = `<p class="prazno">${esc(err.message)}</p>`; });
})();
