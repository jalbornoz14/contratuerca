/* Contratuerca: red. La partida corre en el servidor; aquí solo se envían los controles y se recibe el estado. */
const Net = (() => {
  let lobby = null, room = null, code = null, state = 'wait', cb = () => {};
  async function start(onChange) { cb = onChange; lobby = Wire.lobby; state = 'ok'; lobby.onPeers(() => cb()); lobby.onConnection(() => cb()); cb(); }
  const connected = () => state === 'ok' && lobby.connected();
  const PUB = /^mesa\d+$/;
  function counts() { const m = {}; if (lobby) for (const p of lobby.peers()) { const g = p.presence.g; if (typeof g === 'string' && PUB.test(g)) m[g] = (m[g] || 0) + 1; } return m; }
  const here = () => lobby ? lobby.peers().length : 0;
  function quick() { const c = counts(); for (let i = 1; ; i++) if ((c['mesa' + i] || 0) < 8) return 'mesa' + i; }
  async function join(c) { const r = await Wire.join('ct-' + c); room = r; code = c; r.onPeers(() => { if (r === room) cb(); }); lobby.presence({ g: PUB.test(c) ? c : null }); } // las salas privadas no se anuncian
  function leave() { if (!room) return; const r = room; room = null; code = null; r.leave(); lobby.presence({ g: null }); }
  const peers = () => room ? room.peers() : [], meta = () => room ? room.meta() : {};
  const isOwner = () => { const o = meta().owner; return !!o && peers().some(p => p.sameTab && p.peer === o); };
  return {
    start, connected, counts, here, quick, join, leave, peers, meta, isOwner, send: o => { if (room) room.presence(o); },
    snap: () => room ? room.snap() : null, input: i => { if (room) room.tx({ t: 'i', i }); }, ping: () => Wire.ping,
    startGame: (dif, w) => room.tx({ t: 'start', dif, w }), stop: () => room.tx({ t: 'stop' }), bots: on => room.tx({ t: 'bots', on }),
    get state() { return state; }, get code() { return code; }
  };
})();
