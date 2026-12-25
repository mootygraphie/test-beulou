/* Chrono resté bloqué à 0:00 (soirée du 16/12) : une vieille soirée réinitialisée doit repartir avec un chrono neuf.
   Lancer : node chrono.js */
const { demarrer, COMPTE } = require('./base.js');
(async () => {
  const vieux = Date.now() - 3600e3, S = 'bt_sessions/s1';
  const theme = (n, q) => ({ n, sup: 'mus', disp: 'ext', rep: 'fld', ea: true, et: true, qt: 15, q });
  const k = await demarrer({
    [S]: {
      name: 'Test chrono', title: 'Test chrono', date: '2099-12-31', by: COMPTE, created: 1, nr: 1, sk: 's80',
      rounds: { 0: [theme('Avec extrait', [{ a: 'A', t: 'B', dz: '111' }, { a: 'C', t: 'D', dz: '222' }])], 1: [theme('Finale', [{ a: 'E', t: 'F' }])] },
      rinfo: {}, r: 0, th: { '0_0': 'closed' }, rd: { 0: 'validated' },
      tq: { '0_0': { j: 0, at: vieux } }, np: { id: '111', st: 'stop', at: vieux, pos: 30 }, one: { '0_0': true }
    }
  });
  const ko = [], verif = (ok, quoi, vu) => { console.log(`  ${ok ? 'ok ' : 'KO '} ${quoi}${vu != null ? ' (' + vu + ')' : ''}`); if (!ok) ko.push(quoi); };
  const A = await k.appareil('admin', { admin: true });
  A.on('dialog', d => d.accept());
  await A.goto(k.URL0); await A.waitForTimeout(800);
  await k.action(A, 'opens', { id: 's1' }); await A.waitForTimeout(400);
  await k.action(A, 'reset'); await A.waitForTimeout(600);
  verif(k.DB()[S].tq === undefined, 'la réinitialisation efface le vieux chrono');

  const T = await k.appareil('projection', { w: 1280, h: 720 }); await T.goto(k.URL0 + '?s=s1&tv');
  const P = await k.appareil('joueur'); await P.goto(k.URL0 + '?s=s1');
  await P.fill('[data-k=nm]', 'Equipe'); await P.click('[data-a=join]'); await P.waitForTimeout(800);
  await k.action(A, 'tab', { v: '0' }); await k.action(A, 'launch', { r: '0' }); await A.waitForTimeout(500);
  await k.action(A, 'lvth', { r: '0', t: '0' }); await A.waitForTimeout(4000);

  const sec = p => p.evaluate(() => { const b = document.querySelector('.qtc b'); if (!b) return null; const [m, s] = b.textContent.includes(':') ? b.textContent.split(':') : [0, b.textContent]; return +m * 60 + +s; });
  const ouverte = () => P.evaluate(() => { const e = document.querySelector('.dw.open input.in'); return !!e && !e.matches(':disabled'); });
  const tous = async (min, max, quoi) => { const v = [await sec(A), await sec(T), await sec(P)]; verif(v.every(x => x !== null && x >= min && x <= max), quoi, 'admin, projection, joueur : ' + v.join(', ')); };
  await tous(15, 15, 'le chrono attend le lancement de l\'extrait');
  verif(await ouverte(), 'la case du joueur est ouverte');
  await k.action(A, 'dzplay', { key: '0_0', j: '0' }); await A.waitForTimeout(2500);
  await tous(10, 14, 'le chrono démarre partout avec l\'extrait');
  await A.waitForTimeout(14500);
  await tous(0, 0, 'le chrono arrive à zéro partout');
  verif(!(await ouverte()), 'la case du joueur se bloque');
  const rq = await A.$('[data-a=rqt]');
  verif(!!rq, 'le bouton « Relancer le chrono » apparaît');
  if (rq) { await rq.click(); await A.waitForTimeout(1500); await tous(11, 15, 'le chrono repart partout'); verif(await ouverte(), 'la case du joueur se rouvre'); }
  verif(!k.erreurs.length, 'aucune erreur JavaScript', k.erreurs.join(' | ') || null);
  verif(!k.refus.length, 'aucun refus des règles d\'accès', k.refus.join(' | ') || null);
  await k.fermer();
  console.log(ko.length ? `ÉCHEC : ${ko.length} point(s)` : 'Chrono : tout est bon');
  process.exit(ko.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
