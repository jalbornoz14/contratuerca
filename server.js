/* Contratuerca: sirve el juego y reenvía mensajes entre jugadores.
   No guarda nada en disco ni en base de datos: todo está en memoria. */
const http = require('http'), fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 3000, DIR = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const files = new Map(fs.readdirSync(DIR).filter(f => TYPES[path.extname(f)]).map(f => ['/' + f, { body: fs.readFileSync(path.join(DIR, f)), type: TYPES[path.extname(f)] }]));
files.set('/', files.get('/index.html'));

const server = http.createServer((req, res) => {
  const f = files.get(req.url.split('?')[0]);
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('No existe'); }
  res.writeHead(200, { 'content-type': f.type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(f.body);
});

const MAX_ROOMS = 4, MAX_PLAYERS = 8, MAX_OPEN = 500, GRACE = 20000, MAX_CONN = 300, NAME = /^(lobby|ct-[a-z0-9]{2,12})$/, PUBLIC = /^(lobby|ct-mesa\d+)$/;
// sala -> { m: Map(conexión -> último estado en JSON), owner: id de quien la creó, started, bots }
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
  const g = rooms.get(r); if (!g || !g.m.delete(c)) return; c.rooms.delete(r); others(r, c, { t: 'bye', r, id: c.id });
  if (now || PUBLIC.test(r)) settle(r); else setTimeout(settle, GRACE, r).unref(); // margen para recargar o recuperar la señal
}

wss.on('connection', c => {
  c.rooms = new Set(); c.id = null; c.alive = true; c.budget = 120; c.at = Date.now();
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
    if (!c.id || !NAME.test(m.r)) return;
    let g = rooms.get(m.r); const mine = g && g.m.has(c);
    if (m.t === 'join') {
      if (!mine && (c.rooms.size >= MAX_ROOMS || (g ? m.r !== 'lobby' && g.m.size >= MAX_PLAYERS : rooms.size >= MAX_OPEN))) return send(c, { t: 'full', r: m.r });
      if (!g) rooms.set(m.r, g = { m: new Map(), owner: c.id, started: PUBLIC.test(m.r), bots: true });
      if (!mine) g.m.set(c, '{}'); c.rooms.add(m.r);
      const list = [...g.m].filter(([o]) => o !== c).map(([o, p]) => `[${JSON.stringify(o.id)},${p}]`).join(',');
      send(c, meta(m.r, g)); send(c, `{"t":"room","r":${JSON.stringify(m.r)},"l":[${list}]}`); return others(m.r, c, { t: 'p', r: m.r, id: c.id, p: {} });
    }
    if (!mine) return;
    if (m.t === 'leave') return leave(c, m.r, true);
    if (m.t === 'start' || m.t === 'stop' || m.t === 'bots') { // solo quien creó la sala
      if (PUBLIC.test(m.r) || c.id !== g.owner) return;
      if (m.t === 'bots') g.bots = m.on === true; else g.started = m.t === 'start';
      return others(m.r, null, meta(m.r, g));
    }
    if (m.t === 'p' && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) { const p = JSON.stringify(m.p); g.m.set(c, p); others(m.r, c, `{"t":"p","r":${JSON.stringify(m.r)},"id":"${c.id}","p":${p}}`); }
  });
});
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 20000);
server.listen(PORT, () => console.log('Contratuerca en http://localhost:' + PORT));
