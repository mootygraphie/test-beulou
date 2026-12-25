/* Connexion admin avec Google, et ce qu'un joueur n'a pas le droit de faire.
   Lancer : node connexion.js */
const { demarrer, COMPTE, ADRESSE } = require('./base.js');
(async () => {
  const S = 'bt_sessions/s1';
  const k = await demarrer({
    [S]: { name: 'Test connexion', title: 'Test connexion', date: '2099-12-31', by: COMPTE, created: 1, nr: 1, sk: 's80', rounds: {}, rinfo: {}, r: -1, th: {}, rd: {} },
    'bt_sessions/s2': { name: 'Soirée d\'un autre', by: 'autre', created: 2, nr: 1, rounds: {}, rinfo: {}, r: -1, th: {}, rd: {} },
    [S + '/teams/t1']: { name: 'Equipe', answers: {} }
  });
  const ko = [], verif = (ok, quoi, vu) => { console.log(`  ${ok ? 'ok ' : 'KO '} ${quoi}${vu ? ' (' + vu + ')' : ''}`); if (!ok) ko.push(quoi); };
  const texte = p => p.evaluate(() => document.body.innerText);

  const A = await k.appareil('admin'); A.on('dialog', d => d.accept());
  await A.goto(k.URL0); await A.waitForSelector('#lgg');
  verif(!/Test connexion/.test(await texte(A)), 'sans connexion, les soirées sont cachées');
  await A.click('#lgg'); await A.waitForTimeout(400);
  verif(await A.isEnabled('#lgg') && !(await A.textContent('#lge')), 'fenêtre Google fermée : on peut réessayer');
  A.__google = 'inconnu@example.com'; await A.click('#lgg'); await A.waitForTimeout(400);
  verif(/pas accès/.test(await A.textContent('#lge')), 'un compte non autorisé est refusé');
  await A.reload(); await A.waitForSelector('#lgg');
  A.__google = ADRESSE; await A.click('#lgg'); await A.waitForTimeout(800);
  verif(/Test connexion/.test(await texte(A)), 'un compte autorisé voit ses soirées');
  verif(!/Soirée d'un autre/.test(await texte(A)), 'il ne voit pas celles des autres comptes');
  await A.reload(); await A.waitForTimeout(800);
  verif(/Test connexion/.test(await texte(A)), 'il reste connecté après actualisation');
  verif(!k.refus.length, 'aucun refus d\'accès pendant la connexion', k.refus.join(' | '));
  await k.action(A, 'logout'); await A.waitForSelector('#lgg', { timeout: 5000 }).catch(() => {});
  verif(!!(await A.$('#lgg')), 'la déconnexion ramène à l\'écran de connexion');

  /* un joueur bricoleur, sans connexion */
  const P = await k.appareil('joueur'); await P.goto(k.URL0 + '?s=s1&e=t1'); await P.waitForTimeout(600);
  const essai = f => P.evaluate(f).then(() => 'accepté', e => (/permission|insufficient/i.test(e.message) ? 'refusé' : e.message));
  const cas = async (attendu, quoi, f) => { const r = await essai(f); verif(r === attendu, `${quoi} : ${attendu}`, r === attendu ? '' : r); };
  await cas('accepté', 'envoyer une réponse', () => firebase.firestore().doc('bt_sessions/s1/teams/t1').set({ answers: { '0_0': ['x'] } }, { merge: true }));
  await cas('refusé', 'se donner des points', () => firebase.firestore().doc('bt_sessions/s1/teams/t1').set({ marks: { '0_0': [1] } }, { merge: true }));
  await cas('refusé', 'renommer une équipe', () => firebase.firestore().doc('bt_sessions/s1/teams/t1').update({ name: 'Pirate' }));
  await cas('refusé', 'supprimer une équipe', () => firebase.firestore().doc('bt_sessions/s1/teams/t1').delete());
  await cas('refusé', 'modifier la soirée', () => firebase.firestore().doc('bt_sessions/s1').update({ r: 0 }));
  await cas('refusé', 'lister les soirées', () => firebase.firestore().collection('bt_sessions').get());
  verif(!k.erreurs.length, 'aucune erreur JavaScript', k.erreurs.join(' | '));
  await k.fermer();
  console.log(ko.length ? `ÉCHEC : ${ko.length} point(s)` : 'Connexion : tout est bon');
  process.exit(ko.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
