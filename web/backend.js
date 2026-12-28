/* Connects the game to Supabase: email accounts, saved progress, ratings, and live rooms.
   The game asks for window.claude.use('room'); here that room is a Supabase Realtime channel. */
(() => {
  const C = window.GAME_CONFIG || {};
  if (!C.url || !C.key || !window.supabase) return; // no server set: the game still works against the computer
  const sb = supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }, realtime: { params: { eventsPerSecond: 20 } } });
  const me = Math.random().toString(36).slice(2, 12).padEnd(10, '0');
  const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
  const quiet = p => p.catch(e => console.warn('server', e && e.message));

  // Set once the player has come through the door (auth.js). Everything below waits for it.
  let letIn, uid = null, recovery = /type=recovery/.test(location.hash);
  const signedIn = new Promise(r => letIn = r);
  sb.auth.onAuthStateChange((ev, ses) => { if (ev === 'PASSWORD_RECOVERY') recovery = true; if (ses && ses.access_token) setTimeout(() => sb.realtime.setAuth(ses.access_token), 0); });
  const come = async ses => { uid = ses.user.id; await sb.realtime.setAuth(ses.access_token); letIn(uid); return uid; };
  const home = C.link || location.origin + location.pathname;

  // One channel. The lobby keeps its state in presence (slow, survives late joiners);
  // a match sends its whole state by broadcast (fast) and answers "who is here?" when someone arrives.
  function open(topic, fast) {
    let mine = {}, snap = [], timer = 0, lastSent = 0, gone = false, hello = false;
    const others = new Map(), subs = [];
    const peer = (p, o) => Object.freeze({ peer: p, by: null, isMe: p === me, sameTab: p === me, kind: 'viewer', guest: false, presence: Object.freeze(o), updatedAt: Date.now() });
    let self = peer(me, {});
    const tell = () => { snap = Object.freeze([self, ...others.values()]); const c = { peers: snap, joined: [], left: [], updated: [] }; subs.forEach(f => f(c)); };
    const ch = sb.channel(topic, { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: me } } });
    const gap = fast ? 110 : 400;
    const send = () => {
      if (gone || timer || !hello) return;
      timer = setTimeout(() => { timer = 0; lastSent = Date.now(); if (gone) return;
        fast ? ch.send({ type: 'broadcast', event: 's', payload: { p: me, o: mine } }) : quiet(ch.track(mine)); }, Math.max(0, gap - (Date.now() - lastSent)));
    };
    if (fast) ch.on('broadcast', { event: 's' }, ({ payload: m }) => { if (!m || typeof m.p !== 'string' || m.p === me || !m.o || typeof m.o !== 'object') return; if (others.size > 4 && !others.has(m.p)) return; others.set(m.p, peer(m.p, m.o)); tell(); })
      .on('broadcast', { event: 'q' }, send);
    else ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(), seen = new Set();
      for (const p in st) { if (p === me) continue; const m = st[p][st[p].length - 1]; seen.add(p); const old = others.get(p); if (!old || old.ref !== JSON.stringify(m)) { const n = { ...peer(p, m), ref: JSON.stringify(m) }; others.set(p, n); } }
      for (const p of [...others.keys()]) if (!seen.has(p)) others.delete(p);
      tell();
    });
    const api = {
      name: topic,
      presence: async patch => { const n = { ...mine }; for (const k in patch) patch[k] === null ? delete n[k] : n[k] = patch[k]; mine = n; self = peer(me, mine); tell(); send(); },
      peers: () => snap,
      onPeers: f => { subs.push(f); setTimeout(() => f({ peers: snap, joined: snap, left: [], updated: [] }), 0); return () => subs.splice(subs.indexOf(f), 1); },
      connected: () => hello,
      join: n => open(n, true),
      leave: async () => { if (gone) return; if (hello && fast) ch.send({ type: 'broadcast', event: 's', payload: { p: me, o: mine } }); gone = true; clearTimeout(timer); await sb.removeChannel(ch); }
    };
    tell();
    return new Promise((res, rej) => {
      const t = setTimeout(() => { gone = true; sb.removeChannel(ch); rej(Error('timeout')); }, 12000);
      ch.subscribe(status => { if (status !== 'SUBSCRIBED') { if (status === 'CHANNEL_ERROR') console.warn('channel', topic, status); return; }
        clearTimeout(t); hello = true; if (fast) ch.send({ type: 'broadcast', event: 'q', payload: { p: me } }); send(); res(api); });
    });
  }

  let saveT = 0, prof = '', pend = null;
  const store = async () => { clearTimeout(saveT); const data = pend; pend = null; if (data) await ok(sb.from('saves').upsert({ user_id: await signedIn, data, updated_at: new Date().toISOString() })); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && pend) quiet(store()); });
  window.BACKEND = {
    link: C.link || (location.protocol.startsWith('http') && !window.Capacitor?.isNativePlatform?.() ? location.origin + location.pathname : ''),
    session: async () => {
      const { data: { session } } = await sb.auth.getSession();
      if (session && session.user.is_anonymous) { await sb.auth.signOut({ scope: 'local' }); return { id: null }; }
      if (!session) return { id: null };
      if (recovery) return { id: null, recovery: true };
      return { id: await come(session) };
    },
    signUp: async (email, password, name, avatar) => {
      const d = await ok(sb.auth.signUp({ email, password, options: { data: { name, avatar }, emailRedirectTo: home } }));
      if (!d.session && d.user && d.user.identities && !d.user.identities.length) throw { code: 'user_already_exists' };
      return d.session ? come(d.session) : null; // null: the emailed code is needed first
    },
    signIn: async (email, password) => come((await ok(sb.auth.signInWithPassword({ email, password }))).session),
    resend: email => ok(sb.auth.resend({ type: 'signup', email })),
    verify: async (email, token, type) => { const d = await ok(sb.auth.verifyOtp({ email, token, type })); return type === 'recovery' ? true : come(d.session); },
    forgot: email => ok(sb.auth.resetPasswordForEmail(email, { redirectTo: home })),
    setPassword: async password => { await ok(sb.auth.updateUser({ password })); recovery = false; history.replaceState(null, '', location.pathname); return come((await sb.auth.getSession()).data.session); },
    email: async () => (await sb.auth.getSession()).data.session?.user.email || '',
    signOut: async () => { try { await store(); } catch (e) {} await sb.auth.signOut({ scope: 'local' }); },
    load: async () => { const id = await signedIn; const [s, p] = await Promise.all([ok(sb.from('saves').select('data').eq('user_id', id).maybeSingle()), ok(sb.from('profiles').select('name,avatar').eq('id', id).maybeSingle())]); return { id, data: s && s.data, profile: p }; },
    save: data => { pend = data; clearTimeout(saveT); saveT = setTimeout(() => quiet(store()), 4000); },
    profile: (name, avatar) => { const k = name + '|' + avatar; if (k === prof) return; prof = k; quiet((async () => { const id = await signedIn; await ok(sb.from('profiles').update({ name: name.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 14) || 'یاریزان', avatar }).eq('id', id)); })()); },
    match: (id, role) => quiet(signedIn.then(() => ok(sb.rpc('join_match', { p_id: id, p_role: role })))),
    report: (id, r) => quiet(ok(sb.rpc('report_match', { p_id: id, p_r: r }))),
    top: async () => { await signedIn; return ok(sb.rpc('top_players', { p_n: 50 })); },
    erase: async () => { await signedIn; await ok(sb.rpc('delete_account')); await sb.auth.signOut({ scope: 'local' }); }
  };
  if (!window.claude) window.claude = { use: async n => { if (n !== 'room') return null; try { await signedIn; return await open('lobby', false); } catch (e) { console.warn('lobby', e && e.message); return null; } } };
})();
// installed app: Android back button; browser: offline copy
(() => {
  const N = window.Capacitor;
  if (N?.isNativePlatform?.()) N.Plugins?.App?.addListener?.('backButton', () => { if (!(window.gameBack && window.gameBack())) N.Plugins.App.exitApp(); });
  else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
