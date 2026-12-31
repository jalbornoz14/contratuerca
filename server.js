/* Contratuerca: sirve el juego y simula cada partida, así ningún jugador lento frena a los demás.
   No guarda nada en disco ni en base de datos: todo está en memoria. */
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), { createHash } = require('crypto');
const { WebSocketServer } = require('ws');
const S = require('./public/sim.js');
const PORT = process.env.PORT || 3000, DIR = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const files = new Map(fs.readdirSync(DIR).filter(f => TYPES[path.extname(f)]).map(f => { const body = fs.readFileSync(path.join(DIR, f)); return ['/' + f, { body, gz: zlib.gzipSync(body, { level: 9 }), tag: '"' + createHash('sha256').update(body).digest('hex').slice(0, 20) + '"', type: TYPES[path.extname(f)] }]; }));
files.set('/', files.get('/index.html'));

const server = http.createServer((req, res) => {
  const f = files.get(req.url.split('?')[0]);
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('No existe'); }
  const h = { 'content-type': f.type, 'cache-control': 'no-cache', etag: f.tag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
  if (req.headers['if-none-match'] && req.headers['if-none-match'].includes(f.tag)) { res.writeHead(304, h); return res.end(); } // ya lo tiene y no cambió
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || ''); if (gz) h['content-encoding'] = 'gzip'; res.writeHead(200, h); res.end(gz ? f.gz : f.body);
});

const MAX_ROOMS = 4, MAX_PLAYERS = 8, MAX_OPEN = 500, GRACE = 20000, MAX_CONN = 300, NAME = /^(lobby|ct-[a-z0-9]{2,12})$/, PUBLIC = /^(lobby|ct-mesa\d+)$/;
// sala -> { m: Map(conexión -> último estado en JSON), owner: id de quien la creó, started, bots, dif, w: mundo }
const rooms = new Map();
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 8192,
  verifyClient: ({ origin, req }) => { try { return wss.clients.size < MAX_CONN && (!origin || new URL(origin).host === req.headers.host); } catch { return false; } }
});
const send = (c, o) => { if (c.readyState === 1 && c.bufferedAmount < 262144) c.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const others = (r, me, msg) => { const g = rooms.get(r); if (g) for (const c of g.m.keys()) if (c !== me) send(c, msg); };
const meta = (r, g) => ({ t: 'meta', r, owner: g.owner, started: g.started, bots: g.bots });
/* Tras irse alguien: borra la sala vacía o pasa el mando a quien lleva más tiempo. */
function settle(r) {
  const g = rooms.get(r); if (!g) return; if (!g.m.size) return rooms.delete(r);
  if (PUBLIC.test(r) || [...g.m.keys()].some(c => c.id === g.owner)) return;
  g.owner = g.m.keys().next().value.id; others(r, null, meta(r, g));
}
function leave(c, r, now) {
  const g = rooms.get(r); if (!g || !g.m.delete(c)) return; c.rooms.delete(r); delete c.pl[r]; others(r, c, { t: 'bye', r, id: c.id });
  if (now || PUBLIC.test(r)) settle(r); else setTimeout(settle, GRACE, r).unref(); // margen para recargar o recuperar la señal
}

/* ---------- Partidas ---------- */
const num = (v, a, b, d = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const readInput = i => Array.isArray(i) ? { q: Math.round(num(i[0], 0, 8099)), mx: num(i[1], -1, 1), my: num(i[2], -1, 1), a: num(i[3], -7, 7), d: num(i[4], 0, 900, 200), f: i[5] ? 1 : 0, c: [6, 7, 8, 9].map(k => num(i[k], 0, 1000)), u: Number.isInteger(i[10]) && Number.isInteger(i[11]) ? [i[10], i[11]] : null } : null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function newWorld(g, from) { // from: partida contra robots que alguien convierte en sala
  let w = null; try { const d = from && typeof from === 'object' && S.dec(from.s); if (d && !d.phase) w = S.hydrate(d, S.unroster(from.r), num(from.f, 0, 1e9) | 0); } catch { w = null; }
  g.w = w || Object.assign(S.mk(), +process.env.DURACION ? { left: +process.env.DURACION } : {}); g.w.dif = g.dif; g.at = Date.now(); g.acc = 0; g.snap = 0; g.ro = '';
}
function play(r, g, now) {
  if (!g.w) newWorld(g); const w = g.w, dt = Math.min(.25, (now - g.at) / 1000), ins = {}, ids = new Set(); g.at = now;
  for (const c of g.m.keys()) {
    const pl = c.pl[r]; ids.add(c.id); if (!pl || !pl.b) continue; if (pl.i) ins[c.id] = pl.i; let b = w.bots.find(b => b.id === c.id);
    if (!b) { if (w.bots.filter(b => !b.ai).length < MAX_PLAYERS) { S.mkBot(w, c.id, pl.n, pl.b); S.fill(w, g.bots ? 6 : 0); } } else { b.name = pl.n; b.next = same(pl.b, b.b) ? null : pl.b; }
  }
  for (const b of [...w.bots]) if (!b.ai) { b.gone = ids.has(b.id) ? 0 : (b.gone || 0) + dt; if (b.gone > 3) { w.bots.splice(w.bots.indexOf(b), 1); S.fill(w, g.bots ? 6 : 0); } }
  g.acc = Math.min(.25, g.acc + dt); while (g.acc >= 1 / 60) { S.step(w, 1 / 60, ins); g.acc -= 1 / 60; }
  if (now < g.snap) return; g.snap = Math.max(g.snap + 50, now); // 20 fotos del mundo por segundo
  const ro = JSON.stringify(S.roster(w)), full = `{"t":"ro","r":${JSON.stringify(r)},"l":${ro}}`, s = `{"t":"s","r":${JSON.stringify(r)},"s":${JSON.stringify(S.enc(w))}}`;
  for (const c of g.m.keys()) { if (c.readyState !== 1 || c.bufferedAmount > 24000) continue; if (c.ro !== ro) { c.ro = ro; c.send(full); } c.send(s); } // quien va atrasado se salta fotos viejas
}
setInterval(() => { const now = Date.now(); for (const [r, g] of rooms) if (r !== 'lobby' && g.started && g.m.size) try { play(r, g, now); } catch (e) { console.error('Partida reiniciada:', e); g.w = null; } else g.at = now; }, 16);

wss.on('connection', c => {
  c.rooms = new Set(); c.pl = {}; c.ro = ''; c.id = null; c.alive = true; c.budget = 120; c.at = Date.now();
  c.on('error', () => {}); c.on('pong', () => { c.alive = true; });
  c.on('close', () => { for (const r of [...c.rooms]) leave(c, r); });
  c.on('message', raw => {
    const now = Date.now(); c.budget = Math.min(120, c.budget + (now - c.at) * .09); c.at = now; if (c.budget < 1) return; c.budget--;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !c.id && typeof m.k === 'string' && m.k.length >= 16 && m.k.length <= 80) {
      c.id = createHash('sha256').update(m.k).digest('hex').slice(0, 16);
      for (const o of wss.clients) if (o !== c && o.id === c.id) { for (const r of [...o.rooms]) leave(o, r); o.close(4001); } // reconexión
      return send(c, { t: 'hi', id: c.id });
    }
    if (m.t === 'ping') return send(c, { t: 'pong', n: num(m.n, 0, 1e12) });
    if (!c.id || !NAME.test(m.r)) return;
    let g = rooms.get(m.r); const mine = g && g.m.has(c);
    if (m.t === 'join') {
      if (!mine && (c.rooms.size >= MAX_ROOMS || (g ? m.r !== 'lobby' && g.m.size >= MAX_PLAYERS : rooms.size >= MAX_OPEN))) return send(c, { t: 'full', r: m.r });
      if (!g) rooms.set(m.r, g = { m: new Map(), owner: c.id, started: PUBLIC.test(m.r), bots: true, dif: 1, w: null, at: Date.now() });
      if (!mine) g.m.set(c, '{}'); c.rooms.add(m.r); c.pl[m.r] ||= {}; c.ro = '';
      const list = [...g.m].filter(([o]) => o !== c).map(([o, p]) => `[${JSON.stringify(o.id)},${p}]`).join(',');
      send(c, meta(m.r, g)); send(c, `{"t":"room","r":${JSON.stringify(m.r)},"l":[${list}]}`); return others(m.r, c, { t: 'p', r: m.r, id: c.id, p: {} });
    }
    if (!mine) return;
    if (m.t === 'i') { const i = readInput(m.i); if (i) c.pl[m.r].i = i; return; }
    if (m.t === 'leave') return leave(c, m.r, true);
    if (m.t === 'start' || m.t === 'stop' || m.t === 'bots') { // solo quien creó la sala
      if (PUBLIC.test(m.r) || c.id !== g.owner) return;
      if (m.t === 'bots') g.bots = m.on === true; else if (m.t === 'stop') { g.started = false; g.w = null; } else if (!g.started) { g.started = true; g.dif = [0, 1, 2].includes(m.dif) ? m.dif : 1; for (const o of g.m.keys()) { o.ro = ''; delete o.pl[m.r].i; } newWorld(g, m.w); }
      return others(m.r, null, meta(m.r, g));
    }
    if (m.t === 'p' && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) { const p = JSON.stringify(m.p); g.m.set(c, p); if (m.p.b) Object.assign(c.pl[m.r], { n: S.cleanName(m.p.n), b: S.cleanBuild(m.p.b) }); others(m.r, c, `{"t":"p","r":${JSON.stringify(m.r)},"id":"${c.id}","p":${p}}`); }
  });
});
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 20000);
server.listen(PORT, () => console.log('Contratuerca en http://localhost:' + PORT));
