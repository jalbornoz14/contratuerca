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

const MAX_ROOMS = 4, MAX_IN_ROOM = 16, MAX_CONN = 300, NAME = /^(lobby|ct-[a-z0-9]{2,12})$/;
const rooms = new Map(); // sala -> Map(conexión -> último estado en JSON)
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 8192,
  verifyClient: ({ origin, req }) => { try { return wss.clients.size < MAX_CONN && (!origin || new URL(origin).host === req.headers.host); } catch { return false; } }
});
const send = (c, o) => { if (c.readyState === 1 && c.bufferedAmount < 262144) c.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const others = (r, me, msg) => { const m = rooms.get(r); if (m) for (const c of m.keys()) if (c !== me) send(c, msg); };
function leave(c, r) { const m = rooms.get(r); if (!m || !m.delete(c)) return; c.rooms.delete(r); if (!m.size) rooms.delete(r); others(r, c, { t: 'bye', r, id: c.id }); }

wss.on('connection', c => {
  c.rooms = new Set(); c.id = null; c.alive = true; c.budget = 120; c.at = Date.now();
  c.on('error', () => {}); c.on('pong', () => { c.alive = true; });
  c.on('close', () => { for (const r of [...c.rooms]) leave(c, r); });
  c.on('message', raw => {
    const now = Date.now(); c.budget = Math.min(120, c.budget + (now - c.at) * .09); c.at = now; if (c.budget < 1) return; c.budget--;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !c.id && typeof m.k === 'string' && m.k.length >= 16 && m.k.length <= 80) {
      c.id = createHash('sha256').update(m.k).digest('hex').slice(0, 16);
      for (const o of wss.clients) if (o !== c && o.id === c.id) { for (const r of [...o.rooms]) leave(o, r); o.terminate(); } // reconexión
      return send(c, { t: 'hi', id: c.id });
    }
    if (!c.id || !NAME.test(m.r)) return;
    if (m.t === 'join') {
      const g = rooms.get(m.r) || new Map();
      if (!c.rooms.has(m.r) && (c.rooms.size >= MAX_ROOMS || (m.r !== 'lobby' && g.size >= MAX_IN_ROOM))) return send(c, { t: 'full', r: m.r });
      rooms.set(m.r, g); if (!g.has(c)) g.set(c, '{}'); c.rooms.add(m.r);
      const list = [...g].filter(([o]) => o !== c).map(([o, p]) => `[${JSON.stringify(o.id)},${p}]`).join(',');
      send(c, `{"t":"room","r":${JSON.stringify(m.r)},"l":[${list}]}`); return others(m.r, c, { t: 'p', r: m.r, id: c.id, p: {} });
    }
    if (m.t === 'leave') return leave(c, m.r);
    if (m.t === 'p' && c.rooms.has(m.r) && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) { const p = JSON.stringify(m.p); rooms.get(m.r).set(c, p); others(m.r, c, `{"t":"p","r":${JSON.stringify(m.r)},"id":"${c.id}","p":${p}}`); }
  });
});
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 20000);
server.listen(PORT, () => console.log('Contratuerca en http://localhost:' + PORT));
