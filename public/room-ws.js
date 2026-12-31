/* Conexión con server.js por WebSocket: salas, jugadores presentes y estado de la partida. */
const Wire = (() => {
  const mkKey = () => { const k = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('ct-key', k); } catch {} return k; };
  let key = null; try { key = sessionStorage.getItem('ct-key'); } catch {} key ||= mkKey(); // al recargar sigues siendo el mismo jugador
  let ws = null, id = null, up = false, wait = 500, ping = 0; const rooms = new Map(), conn = [];
  const tx = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const setUp = v => { if (up !== v) { up = v; conn.forEach(f => f(v)); } };
  function make(name) {
    const ps = new Map(), subs = []; let mine = {}, dirty = false, list = [], meta = {}, sn = null, ro = null, ok = null, bad = null;
    const peer = (i, p) => ({ peer: i, sameTab: i === id, presence: p }), tell = () => { list = [...ps.values()]; subs.forEach(f => f()); };
    const R = {
      ready: new Promise((a, b) => { ok = a; bad = b; }),
      open() { ps.clear(); ps.set(id, peer(id, mine)); tx({ t: 'join', r: name }); dirty = true; },
      got(m) {
        if (m.t === 's') { sn = m.s; return; } if (m.t === 'ro') { ro = m.l; return; }
        if (m.t === 'room') { for (const [i, p] of m.l) ps.set(i, peer(i, p)); ok(); } if (m.t === 'p') ps.set(m.id, peer(m.id, m.p)); if (m.t === 'bye') ps.delete(m.id); if (m.t === 'full') bad({ code: 'limit_reached' });
        if (m.t === 'meta') { meta = { owner: m.owner, started: m.started === true, bots: m.bots !== false }; if (!meta.started) sn = ro = null; } tell();
      },
      flush() { if (dirty && up) { dirty = false; tx({ t: 'p', r: name, p: mine }); } },
      api: {
        meta: () => meta, peers: () => list, connected: () => up, snap: () => sn && ro ? { s: sn, r: ro } : null, tx: o => tx({ ...o, r: name }),
        onPeers(f) { subs.push(f); }, onConnection(f) { conn.push(f); },
        presence(o) { mine = { ...mine }; for (const k in o) if (o[k] === null) delete mine[k]; else mine[k] = o[k]; if (id) { ps.set(id, peer(id, mine)); tell(); } dirty = true; },
        leave() { tx({ t: 'leave', r: name }); rooms.delete(name); }
      }
    };
    R.ready.catch(() => {}); rooms.set(name, R); if (up) R.open(); return R;
  }
  const lobby = make('lobby');
  async function join(n) { const R = rooms.get(n) || make(n); try { await Promise.race([R.ready, new Promise((_, b) => setTimeout(() => b({ code: 'upstream_error' }), 8000))]); } catch (e) { R.api.leave(); throw e; } return R.api; }
  function open() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => tx({ t: 'hi', k: key });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'pong') { const v = performance.now() - m.n; ping = ping ? ping + (v - ping) * .4 : v; } else if (m.t === 'hi') { id = m.id; wait = 500; setUp(true); for (const R of rooms.values()) R.open(); } else rooms.get(m.r)?.got(m); };
    ws.onclose = e => { setUp(false); if (e.code === 4001) key = mkKey(); // otra pestaña tomó este puesto
      setTimeout(open, wait); wait = Math.min(8000, wait * 1.7); };
  }
  open(); setInterval(() => { for (const R of rooms.values()) R.flush(); }, 40); setInterval(() => { if (up) tx({ t: 'ping', n: performance.now() }); }, 2000);
  return { lobby: lobby.api, join, get ping() { return Math.round(ping); } };
})();
