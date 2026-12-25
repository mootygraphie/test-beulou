/* Fausse base Firestore, côté page : remplace firebase-app-compat.js pendant les tests.
   Les données vivent dans base.js (Node), partagées entre tous les téléphones simulés. */
(() => {
  const DEL = { __op: 'del' };
  const NOW = { __op: 'now' };
  const subs = new Map();
  let n = 0;

  /* même règle que Firestore : une valeur « undefined » est refusée */
  const check = (v, p = '') => {
    if (v === undefined) throw new Error('Firestore : valeur undefined refusée (' + p + ')');
    if (v && typeof v === 'object') for (const k in v) check(v[k], p ? p + '.' + k : k);
    return v;
  };
  const send = async ops => {
    ops.forEach(o => o.data && check(o.data));
    const err = await window.__fbWrite(ops);
    if (err) throw refus(err);
  };
  const wake = v => {
    if (Array.isArray(v)) return v.map(wake);
    if (v && typeof v === 'object') {
      if (v.__ts != null) return { toMillis: () => v.__ts };
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wake(x)]));
    }
    return v;
  };
  const dsnap = (path, d) => ({ id: path.split('/').pop(), ref: doc(path), exists: d != null, data: () => (d == null ? undefined : wake(d)) });
  const qsnap = (path, list) => ({ docs: list.map(([id, d]) => dsnap(path + '/' + id, d)), empty: !list.length, size: list.length });

  const refus = e => Object.assign(new Error(e.message), { code: e.code });
  const lit = async q => { const r = await window.__fbGet(q); if (r && r.__refus) throw refus(r.__refus); return r; };
  const listen = (q, make, cb, ko) => {
    const id = ++n;
    subs.set(id, v => cb(make(v)));
    window.__fbSub(id, q).then(e => { if (e) { subs.delete(id); if (ko) ko(refus(e)); } });
    return () => { subs.delete(id); window.__fbUnsub(id); };
  };
  window.__fbPush = (id, v) => { const f = subs.get(id); if (f) f(v); };

  const op = {
    set: (path, data, opt) => ({ t: 'set', path, data, merge: !!(opt && opt.merge) }),
    update: (path, data) => ({ t: 'update', path, data }),
    delete: path => ({ t: 'delete', path })
  };
  function doc(path) {
    return {
      id: path.split('/').pop(), path,
      collection: c => col(path + '/' + c),
      get: async () => dsnap(path, await lit({ doc: path })),
      set: (d, o) => send([op.set(path, d, o)]),
      update: d => send([op.update(path, d)]),
      delete: () => send([op.delete(path)]),
      onSnapshot: (cb, ko) => listen({ doc: path }, v => dsnap(path, v), cb, ko)
    };
  }
  function col(path, order) {
    const q = { col: path, order };
    return {
      path,
      doc: id => doc(path + '/' + (id || 'auto' + Date.now().toString(36) + (++n))),
      add: async d => { const r = col(path).doc(); await r.set(d); return r; },
      orderBy: (k, dir) => col(path, [k, dir || 'asc']),
      get: async () => qsnap(path, await lit(q)),
      onSnapshot: (cb, ko) => listen(q, v => qsnap(path, v), cb, ko)
    };
  }
  const fs = {
    collection: c => col(c),
    doc: p => doc(p),
    batch: () => {
      const ops = [];
      const b = {
        set: (r, d, o) => (ops.push(op.set(r.path, d, o)), b),
        update: (r, d) => (ops.push(op.update(r.path, d)), b),
        delete: r => (ops.push(op.delete(r.path)), b),
        commit: () => send(ops)
      };
      return b;
    }
  };
  const firestore = () => fs;
  firestore.FieldValue = { delete: () => DEL, serverTimestamp: () => NOW, increment: v => ({ __op: 'inc', v }) };

  /* fausse connexion Google : le compte choisi dans la « fenêtre » vient de base.js */
  const user = email => (email ? { email, emailVerified: true } : null);
  const au = {
    onAuthStateChanged: cb => { let on = true; window.__fbAuth('etat').then(e => on && cb(user(e))); return () => { on = false; }; },
    signInWithPopup: async () => {
      const e = await window.__fbAuth('entrer');
      if (!e) throw Object.assign(new Error('fenêtre fermée'), { code: 'auth/popup-closed-by-user' });
      return { user: user(e) };
    },
    signOut: async () => { await window.__fbAuth('sortir'); }
  };
  const auth = () => au;
  auth.GoogleAuthProvider = class { setCustomParameters() {} };
  window.firebase = { initializeApp() {}, firestore, auth };
})();
