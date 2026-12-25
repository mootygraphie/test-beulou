/* Soirée complète : admin + projection + équipes en même temps, tous les types de questions.
   Chaque équipe répond juste ou faux selon un schéma connu : on recalcule les points de notre côté
   et on compare au classement de l'app après chaque manche.

   node soiree.js [graine] [équipes 3 à 8] [thème graphique] [--imprevus] [--ecrans] [--detail]
     graine      change qui répond juste, qui buzze, etc. (1 par défaut)
     --imprevus  actualisations de page, changement de téléphone, 2e téléphone (il faut 5 équipes ou plus)
     --ecrans    cherche ce qui dépasse ou se coupe, sur 8 largeurs de téléphone et 4 tailles de projection
     --detail    affiche les points attendus thème par thème */
const { demarrer, COMPTE } = require('./base.js');
const OPT = process.argv.slice(2).filter(a => a.startsWith('--')), ARG = process.argv.slice(2).filter(a => !a.startsWith('--'));
const IMPREVUS = OPT.includes('--imprevus'), ECRANS = OPT.includes('--ecrans'), DETAIL = OPT.includes('--detail');
const SEED = +ARG[0] || 1, NT = Math.min(8, Math.max(3, +ARG[1] || 5)), SKIN = ARG[2] || 's80';
const S = 'bt_sessions/s1';
const NAMES = ['Les Chanteurs', 'Bande FM', 'Platine 45', 'Les Rockeurs', 'Mange-Disques', 'Juke Boys', 'Vinyle Club', 'Les Choristes'].slice(0, NT);
const LARGEURS = [320, 360, 375, 390, 414, 430, 344, 412];
const OK = (i, r, t, j) => ((i * 7 + r * 5 + t * 3 + j + SEED * 11) % 4) !== 0; // juste 3 fois sur 4, différent selon l'équipe
const X2 = (i, r) => (i + r) % 3; // thème où l'équipe place son x2

/* ---------- la soirée jouée ---------- */
const px = c => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 30'><rect width='40' height='30' fill='${c}'/></svg>`);
const F = (a, t) => ({ a, t });
const MUS = { sup: 'mus', disp: 'ext', rep: 'fld', ty: 'mus', qm: 'cl', ea: true, et: true, qt: 0 };
const ROUNDS = {
  0: [
    { ...MUS, n: 'Tubes 80', qt: 15, q: [F('Indochine', 'L aventurier'), F('Telephone', 'Un autre monde')] },
    { n: 'Ciné 80', sup: 'txt', disp: 'qa', rep: 'qcm', ty: 'txt', qm: 'qcm', nc: 4, qt: 0, q: [{ p: 'Voiture de Retour vers le futur ?', c: ['DeLorean', 'Mustang', 'Camaro', 'Porsche'] }, { p: 'Réalisateur de E.T. ?', c: ['Spielberg', 'Lucas', 'Cameron', 'Scott'] }] },
    { ...MUS, n: 'Duos', sx: true, q: [F('Daft Punk', 'One more time'), F('Queen', 'Radio ga ga')] }],
  1: [
    { n: 'Pochettes', sup: 'img', disp: 'ca', rep: 'fld', ty: 'img', im: 'ca', qm: 'cl', ea: true, et: true, qt: 0, q: [{ im: 'i1', a: 'Michael Jackson', t: 'Thriller' }, { im: 'i2', a: 'Nirvana', t: 'Nevermind' }] },
    { n: 'Objets cultes', sup: 'img', disp: 'pr', rep: 'fld', ty: 'img', im: 'pr', qm: 'cl', ea: false, et: false, eb: true, bl: 'Objet', qt: 0, q: [{ im: 'i1', b: 'Walkman' }, { im: 'i2', b: 'Minitel' }] },
    { ...MUS, n: 'Buzzer', rep: 'bz', qm: 'bz', q: [F('Madonna', 'Like a virgin'), F('Prince', 'Purple rain')] }],
  2: [
    { n: 'Paroles', sup: 'txt', disp: 'lyr', rep: 'fld', ty: 'txt', tm: 'lyr', qm: 'cl', qt: 0, q: [{ p: 'Allez venez Milord', r: 'vous asseoir a ma table' }, { p: 'Les sucettes a l anis', r: 'Annie aime les sucettes' }] },
    { ...MUS, n: 'Clips', sup: 'vid', disp: 'clip', vid: true, q: [{ a: 'A-ha', t: 'Take on me', yt: 'aaaaaaaaaaa', ys: 10, yd: 20 }, { a: 'Toto', t: 'Africa', yt: 'bbbbbbbbbbb', ys: 10, yd: 20 }] },
    { ...MUS, n: 'Pochettes floues', disp: 'cov', q: [{ a: 'Abba', t: 'Waterloo', dz: '9', cv: px('#c0392b') }] }],
  3: [{ ...MUS, n: 'Finale', q: [F('Gold', 'Capitaine abandonne'), F('Kim Wilde', 'Cambodia')] }]
};

/* ---------- recherche de ce qui dépasse (exécuté dans la page) ---------- */
function mesurer() {
  const W = innerWidth, H = innerHeight, o = [], de = document.documentElement;
  if (de.scrollWidth > W + 1) o.push(`page plus large que l'écran (${de.scrollWidth} > ${W})`);
  const nom = e => (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : e.tagName) + ' dans ' + (e.parentElement?.className || '') + ' « ' + (e.innerText || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40) + ' »';
  const TEXTE = ['BUTTON', 'B', 'SPAN', 'SMALL', 'LABEL', 'H1', 'H2', 'H3', 'P', 'EM', 'I', 'DIV'];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || !e.getClientRects().length) continue;
    if (e.closest('.izo,.deco,.skd,.bgd,.gbg,#skdeco,[aria-hidden=true]')) continue; // décors
    const b = e.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) continue;
    if (b.right > W + 1 && b.left < W && cs.position !== 'fixed') o.push('dépasse à droite : ' + nom(e));
    if (TEXTE.includes(e.tagName) && !e.children.length && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') o.push('texte coupé : ' + nom(e));
    if (document.body.classList.contains('tvm') && b.bottom > H + 1 && b.top < H) o.push('déborde en bas : ' + nom(e));
  }
  return [...new Set(o)].slice(0, 8);
}

(async () => {
  const t0 = Date.now();
  const k = await demarrer({
    [S]: { name: 'Soirée test', title: 'Soirée test', date: '2099-12-31', by: COMPTE, created: 1, nr: 3, sk: SKIN, rounds: ROUNDS, rinfo: { 0: { n: 'Années 80', sx: true }, 1: { n: '' }, 2: { n: '' }, 3: { n: '' } }, r: -1, th: {}, rd: {} },
    [S + '/imgs/i1']: { d: px('#2a9d8f') }, [S + '/imgs/i2']: { d: px('#6d597a') }
  });
  const probs = k.problemes, tous = [...NAMES.keys()];
  const surveille = (p, n) => p.on('dialog', d => { probs.push(`${n} : fenêtre « ${d.message()} »`); d.dismiss(); });
  const nomAffiche = p => p.evaluate(() => document.querySelector('.tbar b')?.textContent || '');
  const suiviFocus = () => { window.__blur = 0; window.__typing = 0; document.addEventListener('focusout', () => { if (window.__typing) window.__blur++; }, true); };

  /* ---------- admin, projection, équipes ---------- */
  const A = await k.appareil('admin', { admin: true }); surveille(A, 'admin');
  const act = (a, attrs) => k.action(A, a, attrs), wait = ms => A.waitForTimeout(ms);
  await A.goto(k.URL0); await wait(800);
  await act('opens', { id: 's1' }); await wait(600); await act('tab', { v: '0' });
  const TV = await k.appareil('projection', { w: 1280, h: 720 }); surveille(TV, 'projection');
  await TV.goto(k.URL0 + '?s=s1&tv');
  const telephone = async (i, nom) => {
    const p = await k.appareil(nom, ECRANS ? { w: LARGEURS[i], h: 780 } : {}); surveille(p, nom);
    await p.addInitScript(suiviFocus);
    return p;
  };
  const P = await Promise.all(tous.map(async i => {
    const p = await telephone(i, NAMES[i]);
    await p.goto(k.URL0 + '?s=s1'); await p.fill('[data-k=nm]', NAMES[i]); await p.click('[data-a=join]');
    return p;
  }));
  await wait(1500);
  for (const i of tous) { const n = await nomAffiche(P[i]); if (n !== NAMES[i]) probs.push(`${NAMES[i]} : après « C'est parti », le téléphone affiche « ${n || 'rien'} »`); }
  const equipes = () => Object.entries(k.DB()).filter(([c]) => c.startsWith(S + '/teams/'));
  const ID = Object.fromEntries(equipes().map(([c, v]) => [v.name, c.split('/').pop()]));
  if (equipes().length !== NT) probs.push(`équipes créées : ${equipes().length} au lieu de ${NT}`);
  const tid = i => ID[NAMES[i]];

  /* ---------- gestes d'une équipe ---------- */
  const essaie = async (p, sel, geste) => {
    for (let n = 0; n < 20; n++) {
      const e = await p.$('.dw.open ' + sel);
      if (e && await e.isEnabled().catch(() => false)) { try { await geste(e); return true; } catch (x) { /* écran redessiné : on réessaie */ } }
      await p.waitForTimeout(150);
    }
    return false;
  };
  const touche = (p, sel) => essaie(p, sel, e => e.click({ timeout: 8000 }));
  const ecrit = (p, sel, txt) => essaie(p, sel, async e => {
    await e.click({ timeout: 8000 }); await e.fill('');
    await p.evaluate(() => { window.__typing = 1; });
    await p.keyboard.type(txt, { delay: 8 });
    await p.evaluate(() => { window.__typing = 0; });
  });
  const rate = (i, quoi) => probs.push(`${NAMES[i]} : impossible de répondre (${quoi})`);
  let valides = 0;

  /* répond à une question et renvoie les points attendus */
  async function repond(i, x, q, r, t, j) {
    const p = P[i], ok = OK(i, r, t, j), ou = `manche ${r + 1} thème ${t + 1} question ${j + 1}`;
    if (x.qm === 'qcm') { if (!(await touche(p, `.qc[data-c="${ok ? 0 : 1}"]`))) rate(i, 'QCM ' + ou); return ok ? 1 : 0; }
    if (x.ty === 'txt') { if (!(await ecrit(p, 'input.in:not([data-k^="g|"])', ok ? q.r : 'je ne sais pas'))) rate(i, 'texte ' + ou); return ok ? 2 : 0; }
    const bonusSeul = x.eb && !x.ea && !x.et;
    if (!(await ecrit(p, bonusSeul ? 'input.bn' : 'input.in:not(.bn):not([data-k^="g|"])', !ok ? 'faux archi faux' : bonusSeul ? q.b : `${q.a} - ${q.t}`))) rate(i, 'champ ' + ou);
    if (x.im === 'pr' || x.disp === 'cov') { // image ou pochette qui se dévoile : les points dépendent du moment où l'équipe verrouille
      await p.waitForTimeout(700);
      let pts = 0;
      if (!(await essaie(p, '[data-a=lock]', async e => { pts = +(await e.getAttribute('data-p')); await e.click({ timeout: 8000 }); }))) rate(i, 'verrouiller ' + ou);
      return ok ? pts : 0; // un seul champ est demandé : l'objet, ou l'artiste
    }
    if ((i + j) % 2 === 0) { // une équipe sur deux valide sa réponse
      if (await touche(p, '.okb[data-a=okq][data-v="1"]')) {
        await p.waitForTimeout(200); valides++;
        if (!(await p.evaluate(() => [...document.querySelectorAll('.oq-a input')].every(e => e.matches(':disabled'))))) probs.push(`${NAMES[i]} : réponse validée mais encore modifiable, ${ou}`);
      } else rate(i, 'valider ' + ou);
    }
    return ok ? (x.ea ? 1 : 0) + (x.et ? 1 : 0) + (x.eb ? 1 : 0) : 0;
  }

  /* ---------- contrôle des écrans ---------- */
  const deja = new Set();
  const mesure = async (p, n, ou) => { for (const x of await p.evaluate(mesurer)) { const c = n + ' · ' + x; if (!deja.has(c)) { deja.add(c); probs.push(`[écran ${ou}] ${c}`); } } };
  async function controle(r, ou) {
    await mesure(A, 'admin', ou);
    for (const [w, h] of [[1920, 1080], [1024, 768], [1440, 900], [1280, 720]]) { await TV.setViewportSize({ width: w, height: h }); await TV.waitForTimeout(150); await mesure(TV, `projection ${w}x${h}`, ou); }
    const vus = await Promise.all(tous.map(async i => {
      await mesure(P[i], `${NAMES[i]} (${P[i].viewportSize().width} px)`, ou);
      return P[i].evaluate(() => JSON.stringify({ themes: [...document.querySelectorAll('.dw')].map((d, n) => (d.querySelector('.db') ? n + 1 : 0)).filter(Boolean).join(','), question: (document.querySelector('.oq-n,.ich b')?.textContent || '').replace(/\s/g, '') }));
    }));
    if (r < 3) vus.forEach((v, i) => { if (v !== vus[0]) probs.push(`[équipes ${ou}] ${NAMES[i]} voit ${v}, ${NAMES[0]} voit ${vus[0]}`); });
  }

  /* ---------- imprévus ---------- */
  const note = (ok, txt) => { console.log(`  imprévu : ${txt} → ${ok ? 'ok' : 'ÉCHEC'}`); if (!ok) probs.push('imprévu : ' + txt); };
  async function imprevu(r, t, j) {
    if (r === 0 && t === 0 && j === 0) { await P[2].reload(); await P[2].waitForTimeout(900); note(await nomAffiche(P[2]) === NAMES[2], NAMES[2] + ' actualise sa page en pleine question'); }
    if (r === 0 && t === 1 && j === 1 && NT > 4) {
      const p = await telephone(4, NAMES[4] + ' (2e tél.)'); await p.goto(k.URL0 + '?s=s1'); await p.waitForTimeout(900);
      const b = p.locator('.rj-b', { hasText: NAMES[4] }); if (await b.count()) await b.first().click();
      await p.waitForTimeout(800); note(await nomAffiche(p) === NAMES[4], NAMES[4] + ' change de téléphone et touche son nom');
      await P[4].context().close(); P[4] = p;
    }
    if (r === 1 && t === 0 && j === 0) { await A.reload(); await wait(1000); await act('opens', { id: 's1' }); await wait(600); await act('tab', { v: '1' }); await wait(500); note(await A.evaluate(() => !!document.querySelector('[data-a=lvq],[data-a=lvclose]')), 'l\'admin actualise sa page en pleine manche 2'); }
    if (r === 2 && t === 0 && j === 0 && NT > 4) { const p = await telephone(3, NAMES[3] + ' (même équipe)'); await p.goto(P[3].url()); await p.waitForTimeout(900); note(await nomAffiche(p) === NAMES[3], 'un 2e téléphone ouvre le lien de ' + NAMES[3]); await p.context().close(); }
  }

  /* ---------- une manche ---------- */
  const attendu = Array(NT).fill(0);
  async function manche(r, joueurs) {
    const T = ROUNDS[r], finale = r === 3, total = Array(NT).fill(0);
    await act('launch', { r: String(r) }); await wait(600);
    for (let t = 0; t < T.length; t++) {
      const x = T[t], key = `${r}_${t}`, pts = Array(NT).fill(0), ou = `manche ${r + 1} thème ${t + 1}`;
      await act('lvth', { r: String(r), t: String(t) }); await wait(700);
      if (!finale) await Promise.all(joueurs.filter(i => X2(i, r) === t).map(async i => {
        let ok = false;
        for (let n = 0; n < 15 && !ok; n++) { const b = await P[i].$(`.x2p[data-a=x2][data-t="${t}"]`); if (b && await b.isEnabled().catch(() => false)) ok = await b.click({ timeout: 8000 }).then(() => true, () => false); else await P[i].waitForTimeout(150); }
        if (!ok) probs.push(`${NAMES[i]} : x2 impossible, ${ou}`);
      }));
      if (x.sx && !finale) await Promise.all(joueurs.map(async i => { if (!(await ecrit(P[i], `input[data-k="g|${key}"]`, i % 2 ? 'aucune idee' : x.n))) rate(i, 'nom mystère ' + ou); }));
      for (let j = 0; j < x.q.length; j++) {
        if (j) { await act('lvq', { r: String(r), t: String(t), d: '1' }); await wait(700); }
        if (x.qm === 'bz') { // tout le monde buzze, la 1re équipe se trompe, la 2e marque
          const ordre = joueurs.map((_, n) => joueurs[(n + j + r + SEED) % joueurs.length]);
          for (const i of ordre) { if (!(await touche(P[i], '.bzp-btn'))) rate(i, 'buzzer ' + ou); await P[i].waitForTimeout(60); }
          await wait(600); await act('bzno', { key, j: String(j), t: tid(ordre[0]) });
          await wait(300); await act('bzok', { key, j: String(j), t: tid(ordre[1]) }); await wait(300);
          pts[ordre[1]] += 2;
        } else await Promise.all(joueurs.map(async i => { pts[i] += await repond(i, x, x.q[j], r, t, j); }));
        await wait(900);
        if (ECRANS) await controle(r, `M${r + 1}T${t + 1}Q${j + 1}`);
        if (IMPREVUS) await imprevu(r, t, j);
      }
      await act('lvclose', { r: String(r), t: String(t) }); await wait(800);
      if (ECRANS) await controle(r, `M${r + 1}T${t + 1} fermé`);
      if (!/Prochain thème|Fin de la manche/i.test(await TV.evaluate(() => document.body.innerText))) probs.push(`projection : pas d'écran de fin de thème, ${ou}`);
      for (const i of joueurs) { const n = await P[i].evaluate(c => [...document.querySelectorAll(`input[data-k^="a|${c}|"]`)].filter(e => !e.matches(':disabled')).length, key); if (n) probs.push(`${NAMES[i]} : ${n} champ(s) encore modifiable(s) après la fin, ${ou}`); }
      if (x.sx && !finale) joueurs.forEach(i => { if (i % 2 === 0) pts[i] += 30; }); // nom mystère trouvé
      joueurs.forEach(i => { total[i] += pts[i] * (!finale && X2(i, r) === t ? 2 : 1); });
      if (DETAIL) console.log(`  attendu ${ou} : ` + joueurs.map(i => `${NAMES[i]} ${pts[i]}${!finale && X2(i, r) === t ? ' ×2' : ''}`).join(', '));
    }
    // clôture : 10 s de compte à rebours, puis corrections
    await act('cdstart', { r: String(r) }); await wait(11500);
    const etat = k.DB()[S].rd[r]; if (etat !== 'closed') probs.push(`manche ${r + 1} pas clôturée (${etat})`);
    await act('tab', { v: String(r) }); await wait(600); await act('validate', { r: String(r) }); await wait(1500);
    joueurs.forEach(i => { attendu[i] += total[i]; });
    await act('tab', { v: 'rank' }); await wait(700);
    const lignes = await A.evaluate(() => [...document.querySelectorAll('.rk')].map(e => [e.querySelector('.nm')?.textContent?.trim(), +(e.querySelector('.tt')?.textContent || NaN)]));
    const ecarts = tous.map(i => [NAMES[i], (lignes.find(l => l[0] === NAMES[i]) || [])[1], attendu[i]]).filter(([, a, b]) => a !== b).map(([n, a, b]) => `${n} : app ${a}, attendu ${b}`);
    console.log(`  ${finale ? 'finale' : 'manche ' + (r + 1)} validée · ${ecarts.length ? 'ÉCARTS' : 'points identiques pour les ' + NT + ' équipes'}`);
    ecarts.forEach(e => probs.push(`points après la ${finale ? 'finale' : 'manche ' + (r + 1)} : ${e}`));
    await act('tab', { v: String(Math.min(r + 1, 3)) }); await wait(400);
  }

  console.log(`Soirée complète · graine ${SEED} · ${NT} équipes · thème ${SKIN}${IMPREVUS ? ' · imprévus' : ''}${ECRANS ? ' · contrôle des écrans' : ''}`);
  for (let r = 0; r < 3; r++) await manche(r, tous);
  const seuil = [...attendu].sort((a, b) => b - a)[1]; // les 2 meilleures, ex æquo compris
  await manche(3, tous.filter(i => attendu[i] >= seuil));

  /* ---------- fin de soirée ---------- */
  const fin = await A.evaluate(() => (document.querySelector('[data-a=closenight]') ? 'ok' : document.querySelector('[data-a=tiebreak]') ? 'égalité' : 'absent'));
  if (fin === 'ok') {
    await act('closenight'); await wait(1500);
    if (!k.DB()[S].over) probs.push('soirée non clôturée');
    const res = await Promise.all(P.map(p => p.evaluate(() => document.querySelector('.fres')?.innerText.replace(/\s+/g, ' ') || '')));
    res.forEach((x, i) => { if (!x) probs.push(NAMES[i] + ' : pas de résultat final sur le téléphone'); });
    const max = Math.max(...attendu);
    res.forEach((x, i) => { if (x && /remportez/i.test(x) !== (attendu[i] === max)) probs.push(`${NAMES[i]} : mauvais résultat final « ${x} »`); });
  } else if (fin === 'égalité') console.log('  fin de soirée : égalité en tête, tie break proposé');
  else probs.push('fin de soirée : bouton de clôture absent');

  let perdues = 0;
  equipes().forEach(([, v]) => { for (const c of ['0_0', '1_0', '2_0', '2_1']) if (!(v.answers?.[c] || []).some(Boolean)) perdues++; });
  if (perdues) probs.push(`${perdues} thème(s) sans réponse enregistrée`);
  const flous = (await Promise.all(P.map(p => p.evaluate(() => window.__blur || 0)))).reduce((a, b) => a + b, 0);
  if (flous) probs.push(`${flous} perte(s) de la case pendant la frappe`);
  const tout = [...k.erreurs.map(e => 'erreur JavaScript · ' + e), ...k.refus.map(e => 'refusé par les règles d\'accès · ' + e), ...probs];
  console.log(`  réponses validées : ${valides} · erreurs JavaScript : ${k.erreurs.length} · refus d'accès : ${k.refus.length} · problèmes : ${probs.length} · durée ${Math.round((Date.now() - t0) / 1000)} s`);
  tout.slice(0, 40).forEach(e => console.log('   - ' + e));
  if (tout.length > 40) console.log(`   … et ${tout.length - 40} autres`);
  await k.fermer();
  process.exit(tout.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
