/* Contratuerca: red. Solo usa «presence» (estado absoluto), así cualquiera con acceso puede jugar.
   Un jugador simula la partida (anfitrión); si se va, otro la retoma desde el último estado. */
const Net = (() => {
  let lobby = null, room = null, code = null, own = false, state = 'wait', cb = () => {}, seenAt = new Map(), joinT = 0, epoch = 0, maxEp = 0, lead = false;
  const fresh = p => p.sameTab || Date.now() - p.updatedAt < 3500;
  async function start(onChange) {
    cb = onChange; const slow = setTimeout(() => { if (state === 'wait') { state = 'slow'; cb(); } }, 9000);
    try { lobby = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch { lobby = null; }
    clearTimeout(slow); state = lobby ? 'ok' : 'off'; if (lobby) { const dead = () => { state = 'off'; cb(); }; lobby.onPeers(() => cb(), dead); lobby.onConnection(() => cb(), dead); } cb();
  }
  const connected = () => state === 'ok' && !!lobby && lobby.connected();
  function counts() { const m = {}; if (lobby) for (const p of lobby.peers()) { const g = p.presence && p.presence.g; if (p.kind === 'viewer' && typeof g === 'string' && /^[a-z0-9]{2,12}$/.test(g)) m[g] = (m[g] || 0) + 1; } return m; }
  const here = () => lobby ? lobby.peers().filter(p => p.kind === 'viewer').length : 0;
  function quick() { const c = counts(); for (let i = 1; ; i++) if ((c['mesa' + i] || 0) < 8) return 'mesa' + i; }
  async function join(c) {
    code = c; own = false; epoch = 0; maxEp = 0; joinT = performance.now();
    try { room = await lobby.join('ct-' + c); own = true; } catch (e) { if (e && (e.code === 'not_permitted' || e.code === 'capability_removed')) room = lobby; else { code = null; throw e; } }
    lead = false; const r = room; r.onPeers(() => { if (r === room) cb(); });
    lobby.presence({ g: own && !/^mesa\d+$/.test(c) ? null : c }).catch(() => {}); joinT = performance.now();
  }
  function leave() { if (!room) return; const r = room; room = null; code = null; epoch = 0; const z = { g: null, h: null, s: null, r: null, i: null, b: null, n: null }; if (own) { r.leave().catch(() => {}); lobby.presence({ g: null }).catch(() => {}); } else lobby.presence(z).catch(() => {}); }
  const peers = () => room ? room.peers().filter(p => p.kind === 'viewer' && (own || p.presence.g === code || p.sameTab)) : [];
  const send = o => { if (room) room.presence(o).catch(() => {}); };
  /* Sala de espera: el servidor dice quién la creó y si ya empezó. */
  const meta = () => room && room.meta ? room.meta() : { started: true, bots: true };
  const isOwner = () => { const o = meta().owner; return !!o && peers().some(p => p.sameTab && p.peer === o); };
  const begin = () => { joinT = performance.now(); seenAt.delete(code); lead = isOwner(); };
  const start_ = () => room.start(), stop = () => room.stop(), bots = on => room.bots(on);
  /* ¿Quién simula? Gana la época más alta; en empate, la etiqueta menor. */
  function host() {
    let best = null; const ps = peers(); for (const p of ps) { const h = p.sameTab ? epoch : p.presence.h; if (!Number.isInteger(h) || h <= 0 || h > 1e6) continue; maxEp = Math.max(maxEp, h); if (!fresh(p)) continue; if (!best || h > best.h || (h === best.h && p.peer < best.p.peer)) best = { h, p }; }
    if (best) { seenAt.set(code, performance.now()); return best.p; }
    const wait = Math.max(joinT + (lead ? 200 : 1600), (seenAt.get(code) || 0) + 300); if (performance.now() < wait) return null;
    const alive = ps.filter(fresh).map(p => p.peer).sort(); const me = ps.find(p => p.sameTab); if (me && (lead || alive[0] === me.peer || performance.now() > wait + 4000)) { epoch = maxEp + 1; return me; } return null;
  }
  const claim = () => { epoch = maxEp + 1; };
  const yieldHost = () => { epoch = 0; send({ h: null, s: null, r: null }); };
  return { start, connected, counts, here, quick, join, leave, peers, send, host, claim, yieldHost, meta, isOwner, begin, startGame: start_, stop, bots, get state() { return state; }, get code() { return code; }, get epoch() { return epoch; } };
})();
