/* Outils communs : petit serveur local, fausse base partagée, téléphones simulés.
   Aucun accès à Internet : la vraie base des soirées n'est jamais touchée. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

/* compte inventé pour le test, tiré au hasard à chaque lancement */
const COMPTE = 'testeur';
const EMPREINTE = crypto.randomBytes(32).toString('hex');

/* ---------- la fausse base : mêmes règles d'écriture que Firestore ---------- */
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isMap = v => v && typeof v === 'object' && !Array.isArray(v) && !v.__op && v.__ts == null;
const valeur = (v, old) => {
  if (v && v.__op === 'now') return { __ts: Date.now() };
  if (v && v.__op === 'inc') return (typeof old === 'number' ? old : 0) + v.v;
  if (isMap(v)) return fusion({}, v);
  return v;
};
function fusion(t, o) {
  for (const k in o) {
    const v = o[k];
    if (v && v.__op === 'del') delete t[k];
    // une map vide avec merge remplace toute la map : c'est ce qui a effacé des points le 15/12
    else if (isMap(v) && Object.keys(v).length) t[k] = fusion(isMap(t[k]) ? t[k] : {}, v);
    else t[k] = valeur(v, t[k]);
  }
  return t;
}
function creerBase(depart) {
  const D = clone(depart);
  const subs = new Set();
  const lis = q => {
    if (q.doc) return clone(D[q.doc]) ?? null;
    const p = q.col + '/';
    const l = Object.entries(D).filter(([k]) => k.startsWith(p) && !k.slice(p.length).includes('/')).map(([k, v]) => [k.slice(p.length), clone(v)]);
    if (!q.order) return l.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const [f, dir] = q.order;
    return l.filter(x => x[1][f] !== undefined).sort((a, b) => (a[1][f] < b[1][f] ? -1 : 1) * (dir === 'desc' ? -1 : 1));
  };
  const touche = (q, p) => (q.doc ? q.doc === p : p.startsWith(q.col + '/') && !p.slice(q.col.length + 1).includes('/'));
  const ecris = ops => {
    for (const o of ops) if (o.t === 'update' && !D[o.path]) return { code: 'not-found', message: 'document absent : ' + o.path };
    for (const o of ops) {
      if (o.t === 'delete') delete D[o.path];
      else if (o.t === 'set') D[o.path] = fusion(o.merge ? D[o.path] || {} : {}, o.data);
      else for (const k in o.data) {
        const ks = k.split('.'), last = ks.pop();
        let t = D[o.path];
        for (const x of ks) t = isMap(t[x]) ? t[x] : (t[x] = {});
        const v = o.data[k];
        if (v && v.__op === 'del') delete t[last]; else t[last] = valeur(v, t[last]);
      }
    }
    for (const s of subs) if (ops.some(o => touche(s.q, o.path))) s.push(lis(s.q));
    return null;
  };
  return { D, lis, ecris, subs };
}

/* ---------- mise en route ---------- */
async function demarrer(depart) {
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const URL0 = `http://127.0.0.1:${srv.address().port}/`;
  const B = creerBase({ ...depart, ['bt_users/' + COMPTE]: { name: 'Testeur', h: EMPREINTE, mc: 0 } });
  const br = await chromium.launch();
  const erreurs = [], problemes = [];

  /* un appareil = un navigateur à part, avec sa propre mémoire */
  async function appareil(nom, { w = 390, h = 844, admin = false } = {}) {
    const c = await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await c.route(u => u.origin + '/' !== URL0, r => {
      const u = r.request().url();
      if (/firebase-app-compat/.test(u)) return r.fulfill({ contentType: MIME['.js'], body: lire('fausse-base.js') });
      if (/firebase-firestore-compat/.test(u)) return r.fulfill({ contentType: MIME['.js'], body: '' });
      if (/youtube\.com\/iframe_api/.test(u)) return r.fulfill({ contentType: MIME['.js'], body: lire('faux-youtube.js') });
      return r.abort();
    });
    if (admin) await c.addInitScript(([id, h]) => localStorage.setItem('bt_user', JSON.stringify({ id, h })), [COMPTE, EMPREINTE]);
    const p = await c.newPage();
    const mine = new Map();
    const vider = () => { mine.forEach(s => B.subs.delete(s)); mine.clear(); };
    p.on('request', r => { if (r.isNavigationRequest() && r.frame() === p.mainFrame()) vider(); });
    p.on('close', vider);
    await c.exposeFunction('__fbGet', q => B.lis(q));
    await c.exposeFunction('__fbWrite', ops => B.ecris(ops));
    await c.exposeFunction('__fbSub', (id, q) => {
      const s = { q, push: v => p.evaluate(([i, x]) => window.__fbPush && window.__fbPush(i, x), [id, v]).catch(() => {}) };
      mine.set(id, s); B.subs.add(s); s.push(B.lis(q));
    });
    await c.exposeFunction('__fbUnsub', id => { B.subs.delete(mine.get(id)); mine.delete(id); });
    p.on('pageerror', e => erreurs.push(nom + ' : ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) erreurs.push(nom + ' (console) : ' + m.text().slice(0, 160)); });
    return p;
  }

  /* déclenche une action de l'app comme un clic sur son bouton */
  const action = (p, a, attrs = {}) => p.evaluate(([a, attrs]) => {
    const b = document.createElement('button');
    b.dataset.a = a; Object.assign(b.dataset, attrs);
    document.body.appendChild(b); b.click(); b.remove();
  }, [a, attrs]);
  const fermer = async () => { await br.close(); srv.close(); };
  return { URL0, DB: () => clone(B.D), appareil, action, fermer, erreurs, problemes };
}
module.exports = { demarrer, COMPTE };
