/* Contratuerca: taller, controles, partida y HUD. */
{
  const S = Sim, $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const IC = ['M12 3l7 9-7 9-7-9zM9 13l5-6', 'M12 9a3 3 0 1 0 .01 0M12 3a9 9 0 1 0 .01 0', 'M12 3v9M4 12h16M7 16h10M10 20h4', 'M9 3h8M13 3v10a5 5 0 1 1-10 0l-1 3M3 13l4 2', 'M9 5a3 3 0 1 0 .01 0M3 20c0-8 12-8 12 0M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6', 'M4 20l9-9M13 11l7-7-2 8zM13 11l-1-5M4 13l4-4M11 20l4-4', 'M12 12a2 2 0 1 1 2 2 4 4 0 1 1 2-6 7 7 0 1 1-9 9', 'M4 5l7 7-7 7M12 5l7 7-7 7', 'M4 12a8 8 0 1 0 3-6M4 3v5h5M12 8v4l3 2', 'M8 7l-5 5 5 5M16 7l5 5-5 5M13 5l-2 14'];
  const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const saved = store.get('contratuerca') || {};
  let build = S.cleanBuild(saved.b || { c: 0, a: 0, e: [0, 3], h: [0, 6, 7], p: Math.floor(Math.random() * S.COLS.length) }), tab = 0, foc = build.h[0], mode = null, muted = !!saved.m, inRoom = false, ready8 = false, note = '', noteT = 0;
  $('nick').value = saved.n || ''; if (saved.d !== undefined) $('dif').value = saved.d;
  const save = () => store.set('contratuerca', { b: build, n: $('nick').value, d: +$('dif').value, m: muted, g: gfx }), told = () => { if (inRoom) Net.send({ n: nick(), b: build, rd: ready8 }); else if (mode === 'net') Net.send({ n: nick(), b: build }); };

  /* ---------- Sonido ---------- */
  let ac = null; const snd = (f, f2, t, v = .08, ty = 'square', dl = 0) => { if (!ac || muted) return; const n = ac.currentTime + dl, o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + t); };
  let nb = null; const noise = (t, v, fr) => { if (!ac || muted) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(), n = ac.currentTime; s.buffer = nb; l.type = 'lowpass'; l.frequency.value = fr; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(l).connect(g).connect(ac.destination); s.start(n, Math.random() * .4, t); };
  addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume().catch(() => {}); } catch {} });

  /* ---------- Gráficos: se ajustan solos a la computadora ---------- */
  let gfx = saved.g === 'low' || saved.g === 'high' ? saved.g : 'auto', lvl = gfx === 'low' ? 0 : gfx === 'high' ? 3 : [0, 1, 2, 3].includes(store.get('ct-lvl')) ? store.get('ct-lvl') : 3, cap = 3, fps = 0, fN = 0, fT = 0, good = 0, prev = 0, dull = 0, skip = 1;
  const setLvl = n => { lvl = n; View.level(n); resize(); document.body.classList.toggle('low', n < 2); store.set('ct-lvl', n); skip = 1; };
  function gauge(now) { // cada 2 s de partida: baja un nivel si no llega a 48 fps, y lo recupera si va sobrado
    if (!fT || now - fT > 6000) { fT = now; fN = 0; return; } fN++; if (now - fT < 2000) return; fps = Math.round(fN / (now - fT) * 1000); fT = now; fN = 0; if (gfx !== 'auto' || !mode || document.hidden) return; if (skip-- > 0) return; skip = 0;
    if (fps < 48) { good = 0; if (lvl > 0 && dull < 2) { dull = prev && fps < prev * 1.06 ? dull + 1 : 0; prev = fps; cap = lvl - 1; setLvl(lvl - 1); } } else { prev = 0; if (fps >= 57 && lvl < cap && ++good > 8) { good = 0; setLvl(lvl + 1); } }
  }
  const GFX = [['auto', 'Automáticos', 'Se ajustan a tu computadora mientras juegas.'], ['low', 'Rápidos', 'Sin sombras y con menos resolución. Si te va lento, elige esto.'], ['high', 'Completos', 'Sombras y máxima nitidez.']];

  /* ---------- Taller ---------- */
  const TABS = ['Chasis', 'Arma', 'Equipo', 'Habilidades', 'Perfil'];
  const toggle = (a, v, n) => a.includes(v) ? a : [...a, v].slice(-n);
  function spec() {
    const s = S.stats(build), over = s.w > s.cap, row = (n, p, t, c = '') => `<div class="${c}"><span>${n}</span><i><b style="width:${Math.min(100, p)}%"></b></i><span>${t}</span></div>`;
    $('spec').innerHTML = row('Vida', s.max / 2.4, s.max) + row('Velocidad', s.v / 3.9, Math.round(s.v)) + row('Peso', s.w / s.cap * 100, s.w + ' de ' + s.cap, over ? 'over' : '') + (over ? `<span style="font-size:14px">Sobrepeso: pierdes ${Math.min(40, (s.w - s.cap) * 5)}% de velocidad.</span>` : '');
  }
  function wheel() {
    const pos = k => { const a = k / 10 * S.TAU - Math.PI / 2; return [190 + Math.cos(a) * 138, 176 + Math.sin(a) * 138]; }, ln = (a, b, c, d) => { const [x, y] = pos(a), [u, v] = pos(b), l = Math.hypot(u - x, v - y), q = 31 / l; return `<path d="M${x + (u - x) * q} ${y + (v - y) * q}L${u - (u - x) * (q + 8 / l)} ${v - (v - y) * (q + 8 / l)}" stroke="${c}" stroke-width="${d ? 3 : 4}" ${d ? 'stroke-dasharray="7 6"' : ''} fill="none" marker-end="url(#${d ? 'mr' : 'mb'})"/>`; };
    let e = ''; for (const h of build.h) for (const x in S.VENCE[h]) e += ln(h, +x, '#2450d6'); for (let k = 0; k < 10; k++) if (S.VENCE[k][foc] && !build.h.includes(k)) e += ln(k, foc, '#e23a1c', 1);
    const cov = new Set(build.h.flatMap(h => Object.keys(S.VENCE[h]).map(Number))), H = S.HAB[foc], w = Object.keys(S.VENCE[foc]).map(Number), l = S.HAB.map((_, i) => i).filter(i => S.VENCE[i][foc]);
    return `<p>Elige tres. Cada una vence a dos y cae ante dos. Tu trío responde a ${cov.size} de las 10.</p><svg id="wheel" viewBox="0 0 380 364" role="group" aria-label="Rueda de contras"><defs>${[['mb', '#2450d6'], ['mr', '#e23a1c']].map(([i, c]) => `<marker id="${i}" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="${c}"/></marker>`).join('')}</defs>${e}${S.HAB.map((q, k) => { const [x, y] = pos(k), on = build.h.includes(k), f = k === foc; return `<g class="n" data-h="${k}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${q.n}"><circle cx="${x}" cy="${y}" r="27" fill="${on ? '#2450d6' : '#e9ebf6'}" stroke="${f ? '#17204a' : 'none'}" stroke-width="4"/><g transform="translate(${x - 13} ${y - 13}) scale(1.08)" fill="none" stroke="${on ? '#fff' : '#17204a'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></g><text x="${x}" y="${y + 43}" stroke="#fffdf6" stroke-width="4" paint-order="stroke">${q.n}</text></g>`; }).join('')}</svg>
    <div id="det"><b>${H.n}</b><span>${H.d} Recarga: ${H.cd} s.</span>${w.map(x => `<span class="w">${S.HAB[x].n}. ${S.VENCE[foc][x]}</span>`).join('')}${l.map(x => `<span class="l">${S.HAB[x].n}. ${S.VENCE[x][foc]}</span>`).join('')}</div>`;
  }
  function panel() {
    $('panel').classList.toggle('perfil', tab === 4);
    $('tabs').innerHTML = TABS.map((t, i) => `<button role="tab" id="t${i}" aria-selected="${i === tab}">${t}</button>`).join('');
    const op = (L, on, ex) => L.map((o, i) => `<button class="op" data-v="${i}" aria-pressed="${on(i)}"><b>${o.n}</b><span>${o.d}</span><em>${ex(o)}</em></button>`).join('');
    $('body').innerHTML = [() => op(S.CHASIS, i => i === build.c, o => 'Carga ' + o.cap), () => op(S.ARMAS, i => i === build.a, o => 'Peso ' + o.w), () => '<p>Dos piezas. Elegir otra cambia la más antigua.</p>' + op(S.EQUIPO, i => build.e.includes(i), o => 'Peso ' + o.w), wheel, () => '<p>Color de la carrocería. El nombre es el que verán los demás.</p><div id="pal">' + S.COLS.map((c, i) => `<button data-v="${i}" style="background:${c}" aria-pressed="${i === build.p}" aria-label="Color ${i + 1}"></button>`).join('') + '</div><p>Gráficos</p>' + GFX.map(([k, n, d]) => `<button class="op" data-g="${k}" aria-pressed="${k === gfx}"><b>${n}</b><span>${d}</span></button>`).join('')][tab]();
    spec();
  }
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = +b.id[1]; panel(); $('body').scrollTop = 0; $('t' + tab).focus({ preventScroll: true }); } };
  const choose = el => {
    if (el.dataset.g) { gfx = el.dataset.g; cap = 3; dull = prev = good = 0; setLvl(gfx === 'low' ? 0 : 3); save(); panel(); $('body').querySelector(`[data-g="${gfx}"]`).focus({ preventScroll: true }); return; }
    if (el.dataset.h !== undefined) { foc = +el.dataset.h; build = { ...build, h: toggle(build.h, foc, 3) }; } else { const v = +el.dataset.v; if (tab === 0) build = { ...build, c: v }; if (tab === 1) build = { ...build, a: v }; if (tab === 2) build = { ...build, e: toggle(build.e, v, 2) }; if (tab === 4) build = { ...build, p: v }; }
    const q = el.dataset.h !== undefined ? `[data-h="${el.dataset.h}"]` : `[data-v="${el.dataset.v}"]`; snd(320, 620, .09, .05); save(); told(); panel(); $('body').querySelector(q)?.focus({ preventScroll: true });
  };
  $('body').onclick = e => { const b = e.target.closest('[data-v],[data-h],[data-g]'); if (b) choose(b); }; $('body').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.h !== undefined) { e.preventDefault(); choose(e.target); } };
  $('nick').oninput = () => { save(); told(); }; $('dif').onchange = save; const nick = () => S.cleanName($('nick').value || 'Robot ' + pid.slice(0, 3)); const pid = Math.random().toString(36).slice(2, 8);
  function netUi() {
    const ok = Net.connected(), c = Net.counts(), rooms = Object.entries(c).sort((a, b) => b[1] - a[1]); $('on').disabled = $('new').disabled = $('joinInv').disabled = !ok; $('enter').disabled = !ok || !/^[a-z0-9]{2,12}$/.test($('code').value.trim().toLowerCase());
    $('net').textContent = mode ? '' : performance.now() < noteT ? note : Net.state === 'off' ? 'Sin conexión con el servidor. Contra robots funciona igual.' : !ok ? 'Conectando…' : rooms.length ? 'Mesas públicas: ' + rooms.slice(0, 4).map(([k, n]) => `${k} (${n})`).join(', ') + '.' : Net.here() > 1 ? `${Net.here()} personas conectadas. Nadie en las mesas públicas.` : 'En línea. Los puestos libres los ocupan robots.';
  }
  $('code').oninput = netUi;
  const fromHash = () => { const m = /^#sala-([a-z0-9]{2,12})$/.exec(location.hash); if (inRoom) return; if (m && !mode) { $('code').value = m[1]; $('joinInv').textContent = 'Entrar en la sala ' + m[1]; $('joinInv').hidden = false; $('play').classList.add('invited'); netUi(); } else if (!mode) { $('joinInv').hidden = true; $('play').classList.remove('invited'); } }; addEventListener('hashchange', fromHash);

  /* ---------- Entrada ---------- */
  const key = {}, inp = { q: 0, mx: 0, my: 0, a: 0, d: 200, f: 0, c: [0, 0, 0, 0], u: null }; let mouse = null, down = false, stL = null, stR = null;
  const use = s => { if (!mode) return; inp.c[s] = (inp.c[s] + 1) % 1000; }, pickUp = i => { const b = me(); if (b && b.off.length > i) { inp.u = [b.picks, i]; snd(500, 1000, .15, .07, 'triangle'); } };
  addEventListener('keydown', e => { if (!mode || e.target.closest?.('input')) return; if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); if (e.repeat) return; key[k] = 1; const s = { KeyQ: 0, KeyE: 1, KeyR: 2, KeyF: 3 }[k]; if (s !== undefined) use(s); const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[k]; if (n !== undefined) pickUp(n); });
  addEventListener('keyup', e => { key[e.code] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; down = false; });
  const gl = $('gl'); gl.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') mouse = [e.clientX, e.clientY]; else for (const s of [stL, stR]) if (s && s.id === e.pointerId) { s.dx = S.clamp((e.clientX - s.x) / 46, -1, 1); s.dy = S.clamp((e.clientY - s.y) / 46, -1, 1); s.el.firstElementChild.style.transform = `translate(${s.dx * 34}px,${s.dy * 34}px)`; } });
  gl.addEventListener('pointerdown', e => { if (!mode) return; if (e.pointerType === 'touch') { document.body.classList.add('touch'); const L = e.clientX < innerWidth / 2, el = $(L ? 'sl' : 'sr'), r = el.getBoundingClientRect(), s = { id: e.pointerId, x: r.x + 60, y: r.y + 60, dx: 0, dy: 0, el }; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 80) { s.x = e.clientX; s.y = e.clientY; } if (L) stL = s; else stR = s; } else { mouse = [e.clientX, e.clientY]; if (e.button === 0) down = true; } });
  const up = e => { if (e.pointerType !== 'touch') down = false; for (const s of [stL, stR]) if (s && s.id === e.pointerId) s.el.firstElementChild.style.transform = ''; if (stL && stL.id === e.pointerId) stL = null; if (stR && stR.id === e.pointerId) stR = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  function readInput(b) {
    let mx = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), my = (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); if (stL) { mx = stL.dx; my = stL.dy; } const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    inp.mx = Math.round(mx * 100) / 100; inp.my = Math.round(my * 100) / 100; inp.f = down || key.Space ? 1 : 0;
    if (stR) { const l = Math.hypot(stR.dx, stR.dy); if (l > .25) { inp.a = Math.atan2(stR.dy, stR.dx); inp.d = 120 + l * 330; inp.f = 1; } } else if (document.body.classList.contains('touch')) { if (m > .3) inp.a = Math.atan2(my, mx); } else if (mouse && b && isFinite(b.rx)) { const g = View.ground(...mouse); if (g && isFinite(g.x + g.y)) { inp.a = Math.atan2(g.y - b.ry, g.x - b.rx); inp.d = Math.min(900, Math.hypot(g.x - b.rx, g.y - b.ry)); } }
    inp.a = Math.round(inp.a * 1000) / 1000; inp.d = Math.round(inp.d);
  }

  /* ---------- Partida ---------- */
  let w = null, hosting = false, myId = 'yo', acc = 0, lastT = 0, sendT = 0, seenFx = new Map(), cl = null, dc = store.get('ct-dc') || 0;
  const me = () => w && w.bots.find(b => b.id === myId);
  const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? S.clamp(v, a, b) : d;
  const packI = () => [inp.q, inp.mx, inp.my, inp.a, inp.d, inp.f, ...inp.c, ...(inp.u || [])];

  function begin(m) { humans = null; $('invite').hidden = true; mode = m; w = null; hosting = false; cl = null; seenFx.clear(); feedEl.textContent = ''; inp.u = null; View.clear(); $('garage').hidden = true; $('hud').hidden = false; $('dead').hidden = $('end').hidden = $('ban').hidden = true; document.activeElement?.blur(); lastSlots = lastOff = ''; }
  const say = t => { note = t; noteT = performance.now() + 7000; netUi(); };
  function solo() { save(); begin('solo'); myId = 'yo'; hosting = true; w = S.mk(); w.dif = +$('dif').value; S.mkBot(w, myId, nick(), build); S.fill(w, 6); }
  let busy = false;
  async function online(code, invite) {
    if (busy) return; busy = true;
    save(); say('Entrando en la sala ' + code + '…');
    try { await Net.join(code); if (mode) return Net.leave(); noteT = 0; try { history.replaceState(null, '', '#sala-' + code); } catch {} if (Net.meta().started) { Net.send({ n: nick(), b: build }); begin('net'); } else { toRoom(); if (invite) openInvite(); } } catch (e) { quit(); say(e && e.code === 'limit_reached' ? 'La sala está llena: ya hay 8 jugadores.' : 'No se pudo entrar en la sala. Prueba otra vez en unos segundos.'); } finally { busy = false; }
  }

  /* ---------- Sala de espera ---------- */
  let roomSig = '', goT = 0; const seats = () => Net.meta().bots === false ? 0 : 6;
  function toRoom() { mode = null; w = null; hosting = false; cl = null; inRoom = true; ready8 = false; roomSig = ''; goT = 0; $('hud').hidden = $('invite').hidden = true; $('garage').hidden = false; document.body.classList.add('sala-on'); $('play').classList.add('sala'); $('room').hidden = false; Net.send({ n: nick(), b: build, rd: false }); panel(); roomUi(); }
  function offRoom() { inRoom = false; ready8 = false; $('body').inert = $('nick').disabled = false; document.body.classList.remove('sala-on'); $('play').classList.remove('sala', 'guest'); $('room').hidden = true; }
  function crew() { const o = Net.meta().owner; return Net.peers().map(p => ({ id: p.peer, me: p.sameTab, boss: p.peer === o, name: p.sameTab ? nick() : S.cleanName(p.presence.n), b: S.cleanBuild(p.sameTab ? build : p.presence.b), ok: p.peer === o || (p.sameTab ? ready8 : p.presence.rd === true) })).sort((a, b) => b.boss - a.boss || (a.id < b.id ? -1 : 1)).slice(0, 8); }
  function roomUi() {
    const c = crew(), boss = Net.isOwner(), bots = seats() > 0, left = c.filter(p => !p.ok).length, up = Net.connected(); if (boss) ready8 = false;
    const armed = performance.now() < goT, sig = JSON.stringify([c, boss, bots, up, armed, Net.code]); if (sig === roomSig) return; roomSig = sig;
    $('play').classList.toggle('guest', !boss); $('rname').textContent = `Sala ${Net.code}, ${c.length} de 8`;
    $('slots8').innerHTML = Array.from({ length: 8 }, (_, i) => { const p = c[i]; return p ? `<li class="${p.ok ? 'ok' : ''}${p.me ? ' me' : ''}" style="border-bottom-color:${S.COLS[p.b.p]}"><b>${esc(p.name)}</b><span>${p.boss ? 'Creador' : p.ok ? 'Listo' : 'Armando…'}</span></li>` : '<li class="free">Libre</li>'; }).join('');
    $('fillbots').checked = bots; $('fillbots').disabled = !boss; $('body').inert = $('nick').disabled = !boss && ready8;
    $('rgo').disabled = !up; $('rgo').className = 'go a' + (!boss && ready8 ? ' set' : ''); $('rgo').textContent = boss ? armed && left ? 'Empezar igual' : 'Empezar partida' : ready8 ? 'Cambiar mi robot' : 'Listo';
    $('rmsg').textContent = !up ? 'Reconectando…' : boss ? left ? armed ? `Falta${left > 1 ? 'n' : ''} ${left} por estar listo${left > 1 ? 's' : ''}. Pulsa otra vez para empezar igual.` : `Esperando a ${left} jugador${left > 1 ? 'es' : ''}.` : c.length > 1 ? 'Todos están listos.' : 'Invita a tus amigos. Tú decides cuándo empezar.' : ready8 ? 'Esperando a que el creador empiece.' : 'Arma tu robot y pulsa Listo.';
    if (!$('invite').hidden) whoIn();
  }
  $('rgo').onclick = () => { if (!Net.isOwner()) { ready8 = !ready8; told(); snd(ready8 ? 500 : 400, ready8 ? 900 : 260, .15, .07, 'triangle'); } else if (crew().some(p => !p.ok) && performance.now() > goT) { goT = performance.now() + 4000; setTimeout(() => { if (inRoom) roomUi(); }, 4050); } else Net.startGame(+$('dif').value); roomUi(); };
  $('fillbots').onchange = e => Net.bots(e.target.checked); $('rinv').onclick = () => { if ($('invite').hidden) openInvite(); else $('invite').hidden = true; }; $('rout').onclick = () => quit(); $('back').onclick = () => Net.stop();
  /* Cada aviso de la red pasa por aquí: el inicio y el regreso a la sala los manda el servidor. */
  function onNet() {
    if (inRoom) { if (Net.meta().started) { offRoom(); Net.send({ rd: null }); begin('net'); $('wait').hidden = false; $('wait').textContent = 'Empezando…'; } else roomUi(); }
    else if (mode === 'net') { if (Net.code && Net.meta().started === false && performance.now() - fresh8 > 3000) toRoom(); } else if (!mode) netUi();
  }
  function quit() { offRoom(); Net.leave(); mode = null; w = null; hosting = false; $('hud').hidden = true; $('garage').hidden = false; $('wait').hidden = $('invite').hidden = true; try { if (/^#sala-/.test(location.hash)) history.replaceState(null, '', '#taller'); } catch {} panel(); netUi(); fromHash(); }

  /* ---------- Salas e invitaciones ---------- */
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join('');
  const linkOf = c => location.origin + location.pathname + '#sala-' + c;
  function openInvite() {
    const c = Net.code; if (!c) return; const u = linkOf(c); $('invite').querySelector('h2').textContent = 'Sala ' + c; $('link').value = u; $('copy').textContent = 'Copiar enlace';
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent('Únete a mi partida de Contratuerca: ' + u);
    try { const q = qrcode(0, 'M'); q.addData(u); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); } catch { $('qr').hidden = true; }
    $('invite').hidden = false; whoIn();
  }
  const whoIn = () => { if ($('invite').hidden || (!w && !inRoom)) return; const h = inRoom ? Net.peers().length : w.bots.filter(b => !b.ai).length; $('who').textContent = h > 1 ? `${h} de 8 jugadores en la sala.` : 'Envía el enlace. Aún estás tú solo.'; };
  /* Abre al público una partida ya empezada contra robots, sin reiniciarla. */
  let opening = false, fresh8 = -1e9;
  async function soloToRoom() {
    if (opening) return; if (!Net.connected()) return feed('Sin conexión con el servidor'); opening = true; const world = w, code = newCode();
    try {
      await Net.join(code); if (mode !== 'solo' || w !== world) { if (!mode || mode === 'solo') Net.leave(); return; }
      const p = Net.peers().find(p => p.sameTab), b = me(); b.id = myId = p.peer; Net.send({ n: nick(), b: build }); Net.startGame(+$('dif').value, { s: S.enc(w), r: S.roster(w), f: w.fid }); fresh8 = performance.now(); mode = 'net'; hosting = false; cl = null; try { history.replaceState(null, '', '#sala-' + code); } catch {} openInvite();
    } catch { feed('No se pudo abrir la sala. Prueba otra vez.'); } finally { opening = false; }
  }
  $('share').onclick = () => { $('share').blur(); if (!$('invite').hidden) $('invite').hidden = true; else if (mode === 'solo') soloToRoom(); else openInvite(); };
  $('closeInv').onclick = () => { $('invite').hidden = true; $('closeInv').blur(); }; addEventListener('keydown', e => { if (e.key === 'Escape') $('invite').hidden = true; });
  $('link').onclick = () => $('link').select();
  $('copy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText($('link').value); ok = true; } catch { $('link').select(); try { ok = document.execCommand('copy'); } catch {} } $('copy').textContent = ok ? 'Copiado' : 'Copia el enlace'; if (ok) { $('link').blur(); setTimeout(() => { $('copy').textContent = 'Copiar enlace'; }, 2000); } $('copy').blur(); };
  $('new').onclick = () => online(newCode(), true); $('joinInv').onclick = () => $('enter').onclick();
  $('solo').onclick = solo; $('on').onclick = () => online(Net.quick()); $('enter').onclick = () => online($('code').value.trim().toLowerCase()); $('exit').onclick = quit; const mt = () => { $('mute').textContent = muted ? 'Con sonido' : 'Silenciar'; }; $('mute').onclick = () => { muted = !muted; mt(); save(); $('mute').blur(); }; mt();

  function hostTick(dt) {
    const ins = { [myId]: { ...inp, c: [...inp.c] } };
    sync(me(), build);
    acc = Math.min(.25, acc + dt); while (acc >= 1 / 60) { S.step(w, 1 / 60, ins); acc -= 1 / 60; }
    for (const b of w.bots) { const l = Math.min(1, dt * 30); b.rx = b.rx === undefined || Math.hypot(b.x - b.rx, b.y - b.ry) > 260 ? b.x : b.rx + (b.x - b.rx) * l; b.ry = b.ry === undefined || Math.hypot(b.x - b.rx, b.y - b.ry) > 260 ? b.y : b.ry + (b.y - b.ry) * l; b.ra = b.a; }
  }
  const sync = (b, nb) => { if (!b || !nb) return; const c = S.cleanBuild(nb), k = JSON.stringify(c); if (k === JSON.stringify(b.b)) b.next = null; else if (b.nk !== k || !b.next) { b.next = c; b.nk = k; } };

  /* Cliente: interpola a los demás y predice el movimiento propio. */
  function clientTick(dt, hp) {
    const s = hp.s; if (!cl) cl = { s: null, r: null, ro: {}, bots: new Map(), off: null, hist: [], P: null, proj: new Map(), sc: [] };
    const now = performance.now() / 1000;
    if (s && s !== cl.s) {
      cl.s = s; if (hp.r !== cl.r) { cl.r = hp.r; cl.ro = S.unroster(hp.r); } const d = S.dec(s);
      if (d && cl.raw && d.t < cl.raw.t - 1) { cl.bots.clear(); cl.proj.clear(); cl.P = null; cl.off = null; } // el servidor se reinició
      if (d) {
        cl.raw = d; const of = now - d.t; cl.off = cl.off === null || Math.abs(of - cl.off) > 1 ? of : of < cl.off ? cl.off + (of - cl.off) * .3 : cl.off + (of - cl.off) * .03; w = w || S.mk(); const vb = [];
        for (const q of d.bots) { const ro = cl.ro[q.n]; if (!ro) continue; let b = cl.bots.get(q.n); if (!b || b.id !== ro.id) { b = { buf: [] }; cl.bots.set(q.n, b); } const kv = b.ra; Object.assign(b, q, ro); b.ra = kv ?? q.a; b.s = S.stats(ro.b, ro.ups); b.buf.push([d.t, q.x, q.y, q.a]); if (b.buf.length > 12) b.buf.shift(); vb.push(b); }
        const pm = new Map(); for (const p of d.proj) { const o = cl.proj.get(p.i); const age = Math.max(0, now - cl.off - d.t); if (o && o.k === p.k) { const tx = p.x, ty = p.y; Object.assign(o, p, { x: o.x, y: o.y, ex: tx - o.x, ey: ty - o.y }); pm.set(p.i, o); } else { p.ex = p.ey = 0; p.x += Math.cos(p.a) * p.v * age; p.y += Math.sin(p.a) * p.v * age; pm.set(p.i, p); } } cl.proj = pm;
        Object.assign(w, { t: d.t, phase: d.phase, left: d.left, bots: vb, dec: d.dec, wells: d.wells, rings: d.rings, scrap: d.scrap, fx: d.fx, proj: [...pm.values()] });
        const m = me(); if (m && cl.P) { const h = cl.hist.findIndex(q => q[0] === m.seq); if (h >= 0) { const ex = m.x - cl.hist[h][1], ey = m.y - cl.hist[h][2]; if (Math.hypot(ex, ey) > 220) { cl.P = null; cl.hist = []; } else { cl.P.x += ex * .35; cl.P.y += ey * .35; for (const q of cl.hist) { q[1] += ex * .35; q[2] += ey * .35; } cl.hist.splice(0, h); } } }
      }
    }
    if (!w) return; const rt = now - cl.off - .11; w.left = Math.max(0, w.left - dt);
    for (const b of w.bots) {
      const B = b.buf; let i = B.length - 1; while (i > 0 && B[i][0] > rt) i--; const p = B[i], q = B[i + 1]; if (q && Math.hypot(q[1] - p[1], q[2] - p[2]) < 260) { const k = S.clamp((rt - p[0]) / (q[0] - p[0] || 1), 0, 1); b.rx = p[1] + (q[1] - p[1]) * k; b.ry = p[2] + (q[2] - p[2]) * k; b.ra = p[3] + S.angd(p[3], q[3]) * k; } else { const e = S.clamp(rt - p[0], 0, .12); b.rx = p[1] + b.vx * e; b.ry = p[2] + b.vy * e; b.ra = p[3]; }
      if (b.id === myId) {
        if (b.dead > 0) { cl.P = null; } else {
          let P = cl.P; if (!P) { P = cl.P = { x: b.x, y: b.y, vx: 0, vy: 0, kx: 0, ky: 0 }; cl.hist = []; } Object.assign(P, { s: b.s, b: b.b, stun: b.stun, root: b.root, hk: b.hk, jam: b.jam, rw: b.rw, sil: b.sil, boost: 0, fire: inp.f });
          if (b.dash > 0 || b.hk > 0) { const l = Math.min(1, dt * 16); P.x += (b.x + b.vx * .02 - P.x) * l; P.y += (b.y - P.y) * l; cl.hist = []; } else { S.move(P, inp, dt); cl.hist.push([inp.q, P.x, P.y]); if (cl.hist.length > 90) cl.hist.shift(); } b.rx = P.x; b.ry = P.y; b.ra = inp.a; b.vx = P.vx; b.vy = P.vy;
        }
      }
    }
    for (const p of w.proj) { const l = Math.min(1, dt * 12), cx = p.ex * l, cy = p.ey * l; p.x += Math.cos(p.a) * p.v * dt + cx; p.y += Math.sin(p.a) * p.v * dt + cy; p.ex -= cx; p.ey -= cy; p.life -= dt; if (p.life < -.1) { p.y = -9e4; } }
    for (const r of w.rings) r.r += 620 * dt;
  }

  function tick(now) {
    const dt = Math.min(.25, (now - lastT) / 1000 || 0); lastT = now; if (!mode) return dt;
    inp.q = (inp.q + 1) % 8100;
    if (mode === 'net') {
      const h = Net.snap(), mineP = Net.peers().find(p => p.sameTab); if (mineP) myId = mineP.peer; if (h) clientTick(dt, h);
      if (now - sendT > 32) { sendT = now; Net.input(packI()); }
      const m = me(); $('wait').hidden = !!m; if (!m) $('wait').textContent = 'Entrando en la sala ' + Net.code + '…';
    } else hostTick(dt);
    if (w) for (const f of w.fx) { const k = f.i % 8100, p = seenFx.get(k); if (p !== undefined && now - p < 4000) { seenFx.set(k, now); continue; } seenFx.set(k, now); onFx(f); }
    if (seenFx.size > 400) for (const [k, t] of seenFx) if (now - t > 4000) seenFx.delete(k);
    return dt;
  }

  /* ---------- HUD ---------- */
  const feedEl = $('feed'), nums = []; const nm = n => { const b = w.bots.find(b => b.n === n); return b ? b.name : 'Alguien'; };
  const feed = t => { const d = document.createElement('div'); d.textContent = t; feedEl.append(d); while (feedEl.children.length > 5) feedEl.firstChild.remove(); setTimeout(() => d.remove(), 4700); };
  let banT = 0; const banner = (a, b, bad) => { const e = $('ban'); e.hidden = true; e.className = bad ? 'bad' : ''; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; void e.offsetWidth; e.hidden = false; clearTimeout(banT); banT = setTimeout(() => { e.hidden = true; }, 2300); };
  let shotT = 0;
  function onFx(f) {
    View.onFx(f, w); const m = me(), K = S.FX, d = m ? Math.hypot(f.x - m.rx, f.y - m.ry) : 999, near = S.clamp(1 - d / 900, 0, 1);
    if (f.k === K.DMG) { const b = w.bots.find(b => b.n === f.q); if (b && !(b.inv > 0)) nums.push({ x: f.x + Math.random() * 30 - 15, y: f.y, v: f.p, t: 0, me: b === m }); if (b === m) snd(130, 60, .08, .06, 'sawtooth'); }
    if (f.k === K.BOOM) noise(.4, .28 * near, 900); if (f.k === K.HIT && performance.now() - shotT > 60) { shotT = performance.now(); noise(.05, .07 * near, 3000); } if (f.k === K.ARC && near) snd(1500, 500, .05, .018 * near);
    if (f.k === K.CAST) snd(240 + f.q * 40, 760 + f.q * 40, .18, .06 * near, 'triangle'); if (f.k === K.PICK && m && f.p === m.n) snd(880, 1320, .08, .05, 'triangle'); if (f.k === K.LVL && m && f.p === m.n) [523, 659, 784].forEach((q, i) => snd(q, q, .14, .06, 'triangle', i * .08));
    if (f.k === K.KILL) { const a = f.p === 88 ? null : nm(f.p); feed(a ? `${a} desarmó a ${nm(f.q)}` : `${nm(f.q)} se desarmó`); if (m && f.p === m.n) { snd(300, 900, .25, .09); } if (m && f.q === m.n) killer = f.p === 88 ? null : w.bots.find(b => b.n === f.p); }
    if (f.k === K.CONTRA) {
      const a = f.r, safe = f.s >= 10, b = f.s % 10, W = S.HAB[a], L = S.HAB[b]; if (!W || !L) return; const why = (S.VENCE[a][b] || '');
      if (m && f.p === m.n) { banner(`${W.n} vence a ${L.n}`, why + (safe ? ' Su antirrobo la protege.' : ` Has robado ${L.n}: pulsa ${document.body.classList.contains('touch') ? 'el botón rojo' : 'F'}.`)); [440, 660, 880, 1320].forEach((q, i) => snd(q, q * 1.01, .16, .08, 'square', i * .06)); dc++; store.set('ct-dc', dc); }
      else if (m && f.q === m.n) { banner(`${W.n} vence a tu ${L.n}`, why + (safe ? ' Tu antirrobo la salvó.' : ` ${nm(f.p)} te la ha robado.`), true); [440, 330, 220].forEach((q, i) => snd(q, q * .9, .2, .08, 'sawtooth', i * .08)); } else feed(`${nm(f.p)} robó ${L.n} a ${nm(f.q)}`);
    }
  }
  const put = (el, h) => { if (el.__h !== h) { el.__h = h; el.innerHTML = h; } }; // no tocar la página si nada cambió
  let lastSlots = '', lastOff = '', hudT = 0, killer = null, chipK = '';
  $('slots').onclick = e => { const b = e.target.closest('.sl'); if (b) use(+b.dataset.s); }; $('slots').onpointerdown = e => { if (e.pointerType === 'touch') { const b = e.target.closest('.sl'); if (b) { e.preventDefault(); use(+b.dataset.s); b.dataset.t = 1; } } }; $('slots').addEventListener('click', e => { const b = e.target.closest('.sl'); if (b && b.dataset.t) { delete b.dataset.t; e.stopImmediatePropagation(); } }, true);
  $('off').onclick = e => { const b = e.target.closest('button'); if (b) { pickUp(+b.dataset.i); b.blur(); } };
  $('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; build = { ...build, h: toggle(build.h, +b.dataset.h, 3) }; save(); told(); chipK = ''; hud(performance.now(), true); };
  let humans = null; // avisa quién entra y quién sale
  function arrivals() { const n = new Map(w.bots.filter(b => !b.ai && b.name).map(b => [b.id, b.name])); if (humans) { for (const [i, x] of n) if (!humans.has(i) && i !== myId && !humans.has('yo')) feed(`${x} entró en la sala`); for (const [i, x] of humans) if (!n.has(i) && i !== myId && i !== 'yo') feed(`${x} salió`); } humans = n; whoIn(); }
  function hud(now, force) {
    if (!force && now - hudT < 100) return; hudT = now; if (!w) return; arrivals(); const m = me(), t = Math.max(0, Math.ceil(w.left));
    put($('time'), `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}<small>${mode === 'net' ? 'Sala ' + esc(Net.code) : 'Contra robots'}</small>`); $('perf').textContent = fps ? `${fps} fps${mode === 'net' && Net.ping() ? `, ${Net.ping()} ms` : ''}` : '';
    const rk = [...w.bots].filter(b => b.b).sort((a, b) => b.score - a.score); put($('rank'), rk.slice(0, innerWidth < 600 ? 4 : 8).map(b => `<div class="${b === m ? 'me' : ''}"><i style="background:${S.COLS[b.b.p]}"></i><span>${esc(b.name)}</span><b>${b.score}</b></div>`).join(''));
    const ended = w.phase === 1; $('end').hidden = !ended; $('dock').hidden = ended || !m;
    $('back').hidden = !(ended && mode === 'net' && !/^mesa\d+$/.test(Net.code) && Net.isOwner());
    if (ended) { $('end').querySelector('h2').textContent = rk[0] === m ? 'Ganaste la mesa' : `Gana ${rk[0]?.name || ''}`; $('end').querySelector('p').textContent = `Siguiente ronda en ${t} s. Las mejoras se reinician.`; $('end').querySelector('table').innerHTML = '<tr><th>Robot</th><th>Contras</th><th>Bajas</th><th>Puntos</th></tr>' + rk.map(b => `<tr class="${b === m ? 'me' : ''}"><td>${esc(b.name)}</td><td>${b.contras}</td><td>${b.kills}</td><td>${b.score}</td></tr>`).join(''); }
    const dead = m && m.dead > 0 && !ended; $('dead').hidden = !dead; if (!m || ended) return;
    if (dead) {
      $('dead').querySelector('h2').textContent = `${killer ? killer.name + ' te desarmó. ' : ''}Vuelves en ${Math.ceil(m.dead)}`;
      const ks = JSON.stringify([build.h, killer && killer.b.h]); if (ks !== chipK) { chipK = ks; $('chips').innerHTML = S.HAB.map((q, i) => { const v = killer ? killer.b.h.filter(x => S.VENCE[i][x]) : []; return `<button data-h="${i}" aria-pressed="${build.h.includes(i)}">${ico(i)}<span>${q.n}${v.length ? `<small>vence a su ${S.HAB[v[0]].n}</small>` : ''}</span></button>`; }).join(''); }
    } else chipK = '';
    const hint = S.hints(w, { ...m, x: m.rx, y: m.ry }), sk = [...m.b.h, m.st], sig = sk.join(); if (sig !== lastSlots) { lastSlots = sig; $('slots').innerHTML = sk.map((k, i) => `<button class="sl" data-s="${i}" aria-label="${k < 0 ? 'Sin habilidad robada' : S.HAB[k].n}">${k < 0 ? '<span>Roba una</span>' : ico(k) + `<span>${S.HAB[k].n}</span>`}<u>${'QERF'[i]}</u><i></i><s></s></button>`).join(''); }
    [...$('slots').children].forEach((e, i) => { const k = sk[i], cd = i < 3 ? m.cds[i] : 0, rdy = k >= 0 && cd <= 0 && !(m.sil > 0), now = rdy && [...hint].some(x => S.VENCE[k][x]); e.className = 'sl' + (i === 3 ? k < 0 ? ' rob no' : ' rob' : '') + (now ? ' now' : ''); const mx = k < 0 ? 1 : S.HAB[k].cd * m.s.cd; e.children[e.children.length - 2].style.height = (m.sil > 0 ? 100 : Math.min(100, cd / mx * 100)) + '%'; e.lastElementChild.textContent = i === 3 && k >= 0 ? '' : cd > 0 ? Math.ceil(cd) : ''; });
    $('life').firstElementChild.style.width = S.clamp(m.hp / m.s.max * 100, 0, 100) + '%'; $('life').lastElementChild.textContent = `${Math.max(0, Math.ceil(m.hp))} de ${m.s.max}`; $('xp').firstElementChild.style.width = Math.min(100, m.sc / S.need(m.lvl) * 100) + '%';
    const os = m.off.join() + '.' + m.picks; $('off').hidden = !m.off.length || dead; if (os !== lastOff) { lastOff = os; $('off').innerHTML = m.off.map((k, i) => `<button data-i="${i}"><b>${i + 1}. ${S.MEJ[k].n}</b>${S.MEJ[k].d}</button>`).join(''); }
  }
  const ov = $('ov'), cx = ov.getContext('2d'); let VW = 0, VH = 0, DP = 1;
  function overlay(dt) {
    cx.setTransform(DP, 0, 0, DP, 0, 0); cx.clearRect(0, 0, VW, VH); if (!w) return; const m = me(); cx.textAlign = 'center'; cx.lineJoin = 'round';
    for (const b of w.bots) { if (!b.b || b.dead > 0 || (b.inv > 0 && b !== m)) continue; const [x, y] = View.project(b.rx, b.ry, 4.6); if (x < -60 || y < -20 || x > VW + 60 || y > VH + 40) continue; const q = 60, h = S.clamp(b.hp / b.s.max, 0, 1); cx.fillStyle = '#17204a'; cx.fillRect(x - q / 2 - 2, y - 2, q + 4, 10); cx.fillStyle = b === m ? '#ffc21a' : '#ff4a2b'; cx.fillRect(x - q / 2, y, q * h, 6); cx.font = '700 14px Barlow, sans-serif'; cx.strokeStyle = '#17204a'; cx.lineWidth = 4; cx.strokeText(b.name, x, y - 7); cx.fillStyle = '#fff'; cx.fillText(b.name, x, y - 7);
      const st = b.stun > 0 ? 'Aturdido' : b.jam > 0 ? 'Hackeado' : b.sil > 0 ? 'Sin habilidades' : b.up > 0 ? 'Hackeando' : ''; if (st) { cx.strokeText(st, x, y + 24); cx.fillStyle = '#ffc21a'; cx.fillText(st, x, y + 24); } }
    for (const n of nums) { n.t += dt; const [x, y] = View.project(n.x, n.y, 4 + n.t * 4); cx.globalAlpha = Math.max(0, 1 - n.t / .8); cx.font = `700 ${Math.min(34, 15 + n.v * .5)}px Barlow, sans-serif`; cx.strokeStyle = '#17204a'; cx.lineWidth = 4; cx.strokeText(n.v, x, y); cx.fillStyle = n.me ? '#ff8a73' : '#fff'; cx.fillText(n.v, x, y); } cx.globalAlpha = 1; while (nums.length && nums[0].t > .8) nums.shift();
    if (mouse && m && !(m.dead > 0) && !w.phase && !document.body.classList.contains('touch')) { const [x, y] = mouse; cx.strokeStyle = '#17204a'; cx.lineWidth = 6; const c = () => { cx.beginPath(); cx.arc(x, y, 11, 0, 7); cx.moveTo(x - 17, y); cx.lineTo(x - 6, y); cx.moveTo(x + 17, y); cx.lineTo(x + 6, y); cx.moveTo(x, y - 17); cx.lineTo(x, y - 6); cx.moveTo(x, y + 17); cx.lineTo(x, y + 6); cx.stroke(); }; c(); cx.strokeStyle = '#fff'; cx.lineWidth = 2.5; c(); }
  }

  /* ---------- Bucle ---------- */
  let ready = false, nT = 0;
  function resize() { VW = innerWidth; VH = innerHeight; DP = Math.min(lvl > 1 ? 1.5 : 1, devicePixelRatio || 1); ov.width = VW * DP; ov.height = VH * DP; if (ready) View.size(VW, VH); } addEventListener('resize', resize);
  function frame(now) {
    requestAnimationFrame(frame); gauge(now); const b0 = me(); if (mode) readInput(b0); const dt = tick(now) || 0, vd = Math.min(.05, dt); if (!ready) return;
    if (mode) { gl.style.cursor = 'none'; if (w) { View.drawArena(w, me()?.n ?? -1, vd, inp); hud(now); } overlay(vd); }
    else { gl.style.cursor = 'grab'; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, ov.width, ov.height); const p = $('panel').getBoundingClientRect(), side = p.x > 40; View.drawGarage(build, vd, side ? { x: 0, y: 70, w: p.x, h: VH - 150 } : { x: 0, y: 16, w: VW, h: Math.max(120, p.y - 40) }, inRoom ? crew().filter(q => !q.me) : null); if (inRoom) { cx.setTransform(DP, 0, 0, DP, 0, 0); cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.font = '700 15px Barlow, sans-serif'; for (const q of View.guests()) {  cx.strokeStyle = '#17204a'; cx.lineWidth = 4; const t = q.name + (q.ok ? ', listo' : ''); cx.strokeText(t, q.x, q.y); cx.fillStyle = q.ok ? '#ffc21a' : '#fff'; cx.fillText(t, q.x, q.y); } }
      if (now - nT > 1000) { nT = now; onNet(); } }
  }
  // Si la pestaña queda oculta, un Worker mantiene viva la simulación para los demás
  try { const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); wk.onmessage = () => { if (document.hidden && mode === 'net') { inp.mx = inp.my = inp.f = 0; tick(performance.now()); } }; } catch {}
  panel(); netUi(); resize(); fromHash(); Net.start(onNet);
  const boot = () => { try { View.init(gl, lvl); ready = true; setLvl(lvl); resize(); } catch (e) { $('net').textContent = 'Este navegador no puede mostrar gráficos 3D (WebGL). Prueba con otro.'; $('solo').disabled = true; } requestAnimationFrame(frame); };
  Promise.race([document.fonts ? document.fonts.load('400 40px "Dela Gothic One"').catch(() => {}) : 0, new Promise(r => setTimeout(r, 1500))]).then(boot);
  window.__ct = { get w() { return w; }, get hosting() { return hosting; }, me, inp };
}
