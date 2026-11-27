/* Carga de imágenes y generación de reversos / reyes con logo / favicon. */
(function () {
  'use strict';
  const SOL = (window.SOL = window.SOL || {});
  const { cardFile, rankOf } = SOL;

  const BACKS = [
    { name: 'CARMESI', main: [211, 65, 75], light: [255, 217, 207], dark: [74, 26, 42] },
    { name: 'INDIGO', main: [74, 98, 196], light: [207, 216, 255], dark: [28, 33, 80] },
    { name: 'VIOLETA', main: [123, 75, 181], light: [232, 214, 255], dark: [48, 26, 74] },
    { name: 'CLASICO', main: null },
  ];

  const A = { BACKS, imgs: {}, logo: {}, _king: {}, _back: {} };

  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('No se pudo cargar ' + src));
      im.src = src;
    });
  }

  A.load = async function () {
    const names = [];
    for (let id = 0; id < 52; id++) names.push(cardFile(id));
    names.push('card_back', 'card_empty', 'card_joker_red', 'card_joker_black');
    const jobs = names.map((n) => loadImg('assets/cards/' + n + '.png').then((im) => { A.imgs[n] = im; }));
    [24, 32, 64].forEach((s) => jobs.push(loadImg('assets/logo/' + s + 'x.png').then((im) => { A.logo[s] = im; })));
    await Promise.all(jobs);
  };

  /* Reverso: recolorea card_back y pone el logo en el centro. Devuelve canvas 64x64. */
  A.makeBack = function (idx) {
    if (A._back[idx]) return A._back[idx];
    const th = BACKS[idx] || BACKS[0];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.drawImage(A.imgs.card_back, 0, 0);
    if (th.main) {
      const d = x.getImageData(0, 0, 64, 64), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const k = p[i] + ',' + p[i + 1] + ',' + p[i + 2];
        const to = k === '199,215,236' ? th.main : k === '255,255,255' ? th.light : k === '77,87,102' ? th.dark : null;
        if (to) { p[i] = to[0]; p[i + 1] = to[1]; p[i + 2] = to[2]; }
      }
      x.putImageData(d, 0, 0);
    }
    x.drawImage(A.logo[24], 20, 20);
    A._back[idx] = c;
    return c;
  };
  A.backURL = (idx) => A.makeBack(idx).toDataURL();

  /* Cara de la carta: los reyes pueden llevar el logo en vez de la corona. */
  A.face = function (id, kingLogo) {
    const n = cardFile(id);
    if (!kingLogo || rankOf(id) !== 13) return A.imgs[n];
    if (A._king[id]) return A._king[id];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.drawImage(A.imgs[n], 0, 0);
    x.fillStyle = 'rgb(199,215,236)';
    x.fillRect(21, 16, 22, 29);
    x.drawImage(A.logo[24], 20, 18);
    A._king[id] = c;
    return c;
  };
  A.faceURL = function (id, kingLogo) {
    if (!kingLogo || rankOf(id) !== 13) return 'url(assets/cards/' + cardFile(id) + '.png)';
    const f = A.face(id, true);
    if (!f._url) f._url = 'url(' + f.toDataURL() + ')';
    return f._url;
  };

  /* Favicon = reverso de la carta con el logo. */
  A.setFavicon = function (idx) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(A.makeBack(idx), 0, 0, 32, 32);
    let l = document.querySelector('link[rel="icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
    l.type = 'image/png'; l.href = c.toDataURL();
  };

  SOL.Assets = A;
})();
