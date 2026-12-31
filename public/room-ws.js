/* Conexión con server.js por WebSocket. Ofrece al juego las llamadas que usa net.js. */
{
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  let ws = null, id = null, up = false, wait = 500; const rooms = new Map(), conn = [];
  const tx = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const setUp = v => { if (up !== v) { up = v; conn.forEach(f => f(v)); } };
  function make(name) {
    const ps = new Map(), subs = []; let mine = {}, dirty = false, snap = [], ok = null, bad = null;
    const peer = (i, p) => ({ peer: i, by: null, isMe: i === id, sameTab: i === id, kind: 'viewer', guest: false, presence: p, updatedAt: Date.now() });
    const tell = () => { snap = [...ps.values()]; subs.forEach(f => f({ peers: snap })); };
    const R = {
      ready: new Promise((a, b) => { ok = a; bad = b; }),
      open() { ps.clear(); ps.set(id, peer(id, mine)); tx({ t: 'join', r: name }); dirty = true; },
      got(m) { if (m.t === 'room') { for (const [i, p] of m.l) ps.set(i, peer(i, p)); ok(); } if (m.t === 'p') ps.set(m.id, peer(m.id, m.p)); if (m.t === 'bye') ps.delete(m.id); if (m.t === 'full') bad({ code: 'limit_reached' }); tell(); },
      flush() { if (dirty && up) { dirty = false; tx({ t: 'p', r: name, p: mine }); } },
      api: {
        peers: () => snap, connected: () => up, onPeers(f) { subs.push(f); f({ peers: snap }); }, onConnection(f) { conn.push(f); f(up); },
        async presence(o) { mine = { ...mine }; for (const k in o) if (o[k] === null) delete mine[k]; else mine[k] = o[k]; if (id) { ps.set(id, peer(id, mine)); tell(); } dirty = true; },
        async leave() { tx({ t: 'leave', r: name }); rooms.delete(name); }
      }
    };
    R.ready.catch(() => {}); rooms.set(name, R); if (up) R.open(); return R;
  }
  const lobby = make('lobby');
  lobby.api.join = async n => { const R = rooms.get(n) || make(n); try { await Promise.race([R.ready, new Promise((_, b) => setTimeout(() => b({ code: 'upstream_error' }), 8000))]); } catch (e) { R.api.leave(); throw e; } return R.api; };
  function open() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => tx({ t: 'hi', k: key });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'hi') { id = m.id; wait = 500; setUp(true); for (const R of rooms.values()) R.open(); } else rooms.get(m.r)?.got(m); };
    ws.onclose = () => { setUp(false); setTimeout(open, wait); wait = Math.min(8000, wait * 1.7); };
  }
  open(); setInterval(() => { for (const R of rooms.values()) R.flush(); }, 30);
  window.claude = { use: async n => n === 'room' ? lobby.api : null };

  // Invitar: crea una sala con código propio y copia el enlace
  document.getElementById('copy').onclick = async e => {
    const b = e.currentTarget, c = document.getElementById('code'); if (!/^[a-z0-9]{2,12}$/.test(c.value.trim().toLowerCase())) { c.value = Math.random().toString(36).slice(2, 7); c.dispatchEvent(new Event('input')); }
    const u = location.origin + '/#sala-' + c.value.trim().toLowerCase(); try { await navigator.clipboard.writeText(u); b.textContent = 'Enlace copiado'; setTimeout(() => { b.textContent = 'Invitar'; }, 2000); } catch { prompt('Copia este enlace y envíalo a tus amigos:', u); }
  };
}
