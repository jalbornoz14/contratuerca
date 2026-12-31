/* Contratuerca: reglas y simulación. Sin DOM: corre igual en el anfitrión, en solitario y en pruebas. */
const Sim = (() => {
  const W = 2000, H = 1400, R = 30, MATCH = 240, TAU = Math.PI * 2;

  const CHASIS = [
    { n: 'Escarabajo', d: 'Ruedas. Equilibrado, recoge el doble de tuercas en las cajas.', hp: 150, v: 290, cap: 10 },
    { n: 'Búnker', d: 'Orugas. Recibe 15% menos daño y carga con todo.', hp: 195, v: 215, cap: 16 },
    { n: 'Araña', d: 'Patas. Los aturdimientos y tirones le duran la mitad.', hp: 142, v: 265, cap: 11 },
    { n: 'Libélula', d: 'Flota. Acelera 30% un segundo tras usar una habilidad.', hp: 122, v: 325, cap: 8 }
  ];
  const ARMAS = [
    { n: 'Ametralladora', d: 'Ráfaga constante, fiable a media distancia.', w: 3, rate: 8, dmg: 5.4, r: 480 },
    { n: 'Escopeta', d: 'Seis perdigones. Brutal de cerca.', w: 4, rate: 1.4, dmg: 8, r: 230 },
    { n: 'Riel', d: 'Un disparo lento que atraviesa robots.', w: 6, rate: .85, dmg: 34, r: 760 },
    { n: 'Tesla', d: 'Arco que busca solo y salta a un segundo rival.', w: 4, rate: 6, dmg: 8.6, r: 250 },
    { n: 'Soplete', d: 'Cono de fuego que deja quemadura.', w: 5, rate: 10, dmg: 8, r: 205 },
    { n: 'Sierra', d: 'Cuerpo a cuerpo. El mayor daño por segundo.', w: 3, rate: 10, dmg: 18, r: 108 },
    { n: 'Mortero', d: 'Cae donde apuntas y pasa sobre los obstáculos.', w: 6, rate: .95, dmg: 40, r: 620 }
  ];
  const EQUIPO = [
    { n: 'Blindaje', d: '+45 de vida.', w: 4 },
    { n: 'Nitro', d: '+14% de velocidad.', w: 1 },
    { n: 'Refrigerante', d: 'Habilidades 18% más rápidas.', w: 2 },
    { n: 'Reparador', d: 'Cura 6 por segundo si no te golpean durante 3 s.', w: 2 },
    { n: 'Imán', d: 'Atrae tuercas desde lejos.', w: 1 },
    { n: 'Púas', d: 'Devuelve 30% del daño cercano.', w: 2 },
    { n: 'Condensador', d: 'Tus habilidades golpean 30% más.', w: 3 },
    { n: 'Antirrobo', d: 'Si te hacen una contra, no te roban la habilidad.', w: 2 }
  ];
  // Orden: Espejo, PEM, Tierra, Gancho, Señuelo, Misiles, Agujero, Embestida, Rebobinar, Hackeo
  const E = 0, P = 1, T = 2, G = 3, S = 4, M = 5, N = 6, B = 7, V = 8, K = 9;
  const HAB = [
    { n: 'Espejo', cd: 6, d: 'Durante 1,2 s devuelve todo proyectil a quien lo lanzó.' },
    { n: 'Pulso PEM', cd: 9, d: 'Onda que daña y deja sin habilidades 2 s.' },
    { n: 'Toma a tierra', cd: 8, d: 'Te clavas 1,4 s: 65% menos daño y nada te mueve.' },
    { n: 'Gancho', cd: 7, d: 'Arrastra al rival hasta tu arma.' },
    { n: 'Señuelo', cd: 10, d: 'Te vuelves invisible y dejas un doble explosivo.' },
    { n: 'Misiles', cd: 8, d: 'Cinco misiles que persiguen al rival.' },
    { n: 'Agujero', cd: 11, d: 'Pozo de gravedad que atrapa y tritura.' },
    { n: 'Embestida', cd: 5, d: 'Carga que atropella y empuja.' },
    { n: 'Rebobinar', cd: 12, d: 'Vuelves a donde estabas hace 3 s, con aquella vida.' },
    { n: 'Hackeo', cd: 9, d: 'Virus que bloquea su arma e invierte su dirección.' }
  ];
  // VENCE[a] = {b: porqué}
  const VENCE = [
    { [M]: 'Los misiles rebotan y vuelven a casa.', [K]: 'El virus rebota e infecta al hacker.' },
    { [E]: 'La onda hace añicos el espejo.', [V]: 'Fríe la memoria a mitad del salto.' },
    { [P]: 'El pulso baja a tierra y regresa por el suelo.', [N]: 'Anclado, el pozo colapsa sobre su dueño.' },
    { [T]: 'Lo arranca de cuajo.', [B]: 'Lo caza al vuelo.' },
    { [G]: 'El gancho muerde el doble y arrastra una bomba.', [M]: 'Persiguen al doble equivocado.' },
    { [V]: 'Ya conocen el destino y viajan con él.', [K]: 'La antena encendida es el blanco perfecto.' },
    { [P]: 'El pozo se traga la onda.', [B]: 'La carga queda atrapada en órbita.' },
    { [E]: 'Nada refleja dos toneladas.', [S]: 'Atraviesa el holograma y delata al real.' },
    { [N]: 'El tiempo al revés le devuelve el pozo a su dueño.', [G]: 'La cadena tira al revés.' },
    { [S]: 'El virus ve la señal, no la imagen.', [T]: 'Conectado a tierra es conectado a la red.' }
  ];
  const MEJ = [
    { n: 'Calibre', d: '+12% de daño', m: 3 }, { n: 'Gatillo', d: '+12% de cadencia', m: 3 },
    { n: 'Pistones', d: '+8% de velocidad', m: 3 }, { n: 'Placas', d: '+25 de vida y cura', m: 3 },
    { n: 'Relojería', d: 'Habilidades 12% más rápidas', m: 3 }, { n: 'Punto débil', d: '+12% de golpe doble', m: 3 },
    { n: 'Vampiro', d: 'Curas 8% del daño que haces', m: 3 }, { n: 'Eco', d: 'Cada contra recarga tus habilidades', m: 1 },
    { n: 'Doble botín', d: 'La habilidad robada tiene 2 usos', m: 1 }, { n: 'Rencor', d: 'Si te hacen contra: +50% de daño 5 s', m: 1 },
    { n: 'Última palabra', d: 'Al caer, explotas', m: 1 }
  ];
  // Obstáculos de la mesa: c = círculo, r = rectángulo (centro, ancho, alto)
  const OBS = [
    { k: 'cinta', c: 1, x: 1000, y: 700, r: 95 }, { k: 'taza', c: 1, x: 430, y: 330, r: 78 }, { k: 'bote', c: 1, x: 1590, y: 1080, r: 52, col: 0 },
    { k: 'bote', c: 1, x: 1690, y: 990, r: 52, col: 1 }, { k: 'regla', x: 1000, y: 270, w: 480, h: 46 }, { k: 'lapiz', x: 1000, y: 1140, w: 460, h: 36 },
    { k: 'goma', x: 470, y: 760, w: 90, h: 210 }, { k: 'goma', x: 1530, y: 640, w: 90, h: 210 }, { k: 'caja', x: 390, y: 1130, w: 210, h: 120 }, { k: 'caja', x: 1620, y: 300, w: 210, h: 120 }
  ];
  const SPAWN = [[180, 180], [1820, 1220], [1820, 160], [180, 1240], [1000, 130], [1000, 1290], [150, 700], [1850, 700], [720, 520], [1280, 880]];
  const NOMBRES = ['Tornillete', 'Chispa', 'Doña Biela', 'Óxido', 'Remache', 'Pinza', 'Cobre', 'Don Pistón', 'Arandela', 'Bujía'];
  const COLS = ['#ffc21a', '#ff5a36', '#f4f1ea', '#19c3a6', '#ff8fc0', '#a4e04a', '#8f6bff', '#2a2d38'];

  const FX = { HIT: 0, BOOM: 1, ARC: 2, CONTRA: 3, KILL: 4, CAST: 5, DMG: 6, LVL: 7, STUN: 8, PICK: 9, WARP: 10, CHAIN: 11 };
  const F = { mir: 1, root: 2, dash: 4, inv: 8, up: 16, rw: 32, emp: 64, sil: 128, stun: 256, jam: 512, hk: 1024, fire: 2048, dead: 4096, burn: 8192, crit: 16384 };

  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angd = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const int = (v, max, def = 0) => Number.isInteger(v) && v >= 0 && v < max ? v : def;

  /* Todo lo que llega de otros jugadores pasa por aquí. */
  function cleanBuild(b) {
    b = b && typeof b === 'object' ? b : {};
    const uniq = (a, n, max) => { const o = []; for (const v of Array.isArray(a) ? a : []) if (Number.isInteger(v) && v >= 0 && v < max && !o.includes(v)) o.push(v); for (let i = 0; o.length < n; i++) if (!o.includes(i)) o.push(i); return o.slice(0, n); };
    return { c: int(b.c, CHASIS.length), a: int(b.a, ARMAS.length), e: uniq(b.e, 2, EQUIPO.length), h: uniq(b.h, 3, HAB.length), p: int(b.p, COLS.length) };
  }
  const cleanName = s => (String(s ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14)) || 'Robot';

  function stats(b, u = []) {
    const c = CHASIS[b.c], g = i => b.e.includes(i), q = i => u[i] || 0;
    const w = ARMAS[b.a].w + EQUIPO[b.e[0]].w + EQUIPO[b.e[1]].w, over = w - c.cap;
    return {
      w, cap: c.cap, max: c.hp + (g(0) ? 45 : 0) + 25 * q(3),
      v: c.v * (g(1) ? 1.14 : 1) * (1 + .08 * q(2)) * (over > 0 ? Math.max(.6, 1 - .05 * over) : 1 + .01 * -over),
      cd: (g(2) ? .82 : 1) * Math.pow(.88, q(4)), dmg: 1 + .12 * q(0), rate: 1 + .12 * q(1), crit: .12 * q(5), vamp: .08 * q(6), pow: g(6) ? 1.3 : 1
    };
  }

  const mk = () => ({ t: 0, bots: [], proj: [], dec: [], wells: [], rings: [], scrap: [], fx: [], fid: 1, pid: 1, phase: 0, left: MATCH, ctr: {}, scT: 0, dif: 1 });

  function mkBot(w, id, name, build, ai) {
    let n = 0; while (w.bots.some(b => b.n === n)) n++;
    const b = {
      n, id, name, ai: !!ai, b: cleanBuild(build), next: null, x: 0, y: 0, a: 0, vx: 0, vy: 0, kx: 0, ky: 0, hp: 1, cds: [0, 0, 0], st: -1, stT: 0, stN: 0,
      mir: 0, root: 0, dash: 0, dA: 0, inv: 0, up: 0, rw: 0, emp: 0, sil: 0, stun: 0, jam: 0, hk: 0, hkBy: -1, fire: 0, dead: 0, burn: 0, burnBy: -1, rage: 0, boost: 0,
      gun: 0, lvl: 0, sc: 0, ups: Array(MEJ.length).fill(0), off: [], picks: 0, score: 0, kills: 0, deaths: 0, contras: 0, hist: [], hT: 0, hurt: 0, by: -1, seq: 0, c: null, foe: null, ai_: {}, dn: 0, dnT: 0
    };
    w.bots.push(b); spawn(w, b); return b;
  }
  function spawn(w, b) {
    if (b.next) { b.b = b.next; b.next = null; }
    b.s = stats(b.b, b.ups);
    let best = SPAWN[0], bd = -1;
    for (const s of SPAWN) { let m = 1e9; for (const o of w.bots) if (o !== b && !o.dead) m = Math.min(m, Math.hypot(o.x - s[0], o.y - s[1])); m += rnd(200); if (m > bd) { bd = m; best = s; } }
    Object.assign(b, { x: best[0], y: best[1], vx: 0, vy: 0, kx: 0, ky: 0, hp: b.s.max, cds: [0, 0, 0], st: -1, stT: 0, dead: 0, mir: 0, root: 0, dash: 0, inv: 0, up: 0, rw: 0, emp: 0, sil: 0, stun: 0, jam: 0, hk: 0, burn: 0, rage: 0, hist: [], by: -1, hurt: 0 });
    b.a = Math.atan2(H / 2 - b.y, W / 2 - b.x);
  }
  const fx = (w, k, x, y, p = 0, q = 0, r = 0, s = 0) => { w.fx.push({ i: w.fid++, k, x, y, p, q, r, s, t: w.t }); };
  const get = (w, n) => w.bots.find(b => b.n === n);

  function collide(b, r) {
    b.x = clamp(b.x, r, W - r); b.y = clamp(b.y, r, H - r);
    for (const o of OBS) {
      if (o.c) { const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + r; if (d < m) { b.x = o.x + dx / d * m; b.y = o.y + dy / d * m; } }
      else {
        const hx = o.w / 2, hy = o.h / 2, cx = clamp(b.x, o.x - hx, o.x + hx), cy = clamp(b.y, o.y - hy, o.y + hy), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
        if (d === 0) { const l = b.x - o.x + hx, rr = o.x + hx - b.x, t = b.y - o.y + hy, bb = o.y + hy - b.y, m = Math.min(l, rr, t, bb); if (m === l) b.x = o.x - hx - r; else if (m === rr) b.x = o.x + hx + r; else if (m === t) b.y = o.y - hy - r; else b.y = o.y + hy + r; }
        else if (d < r) { b.x = cx + dx / d * r; b.y = cy + dy / d * r; }
      }
    }
  }
  const inObs = (x, y, r = 0) => OBS.some(o => o.c ? Math.hypot(x - o.x, y - o.y) < o.r + r : Math.abs(x - o.x) < o.w / 2 + r && Math.abs(y - o.y) < o.h / 2 + r);
  function los(a, b) { const n = Math.ceil(d2(a, b) / 24); for (let i = 1; i < n; i++) if (inObs(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }

  /* Movimiento compartido: lo usa el anfitrión y también la predicción de cada jugador. */
  function move(b, i, dt) {
    let mx = i.mx, my = i.my; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    let v = b.s.v; if (b.jam > 0) { mx = -mx; my = -my; } if (b.stun > 0 || b.root > 0 || b.hk > 0) v = 0; if (b.boost > 0) v *= 1.3; if (b.rw > 0) v *= .4; if (b.sil > 0) v *= .8;
    if (b.b.a === 5 && b.fire) v *= 1.2;
    const f = Math.min(1, dt * (b.b.c === 3 ? 5 : 10));
    b.vx += (mx * v - b.vx) * f; b.vy += (my * v - b.vy) * f;
    b.x += (b.vx + b.kx) * dt; b.y += (b.vy + b.ky) * dt;
    const k = Math.exp(-dt * 6); b.kx *= k; b.ky *= k;
    collide(b, R);
  }

  function hurt(w, v, src, amt, near) {
    if (!v || v.dead || w.phase) return 0;
    const s = src && src !== v ? src : null;
    if (s) { amt *= s.s.dmg * (s.rage > 0 ? 1.5 : 1); if (s.s.crit && Math.random() < s.s.crit) amt *= 2; }
    if (v.root > 0) amt *= .35; if (v.b.c === 1) amt *= .85; if (v.prot > w.t) amt = 0;
    v.hp -= amt; v.hurt = 0; v.dn += amt; if (s) { v.by = s.n; if (s.s.vamp) s.hp = Math.min(s.s.max, s.hp + amt * s.s.vamp); if (near && v.b.e.includes(5) && amt > 0) { s.hp -= amt * .3; s.dn += amt * .3; s.by = v.n; s.hurt = 0; } }
    return amt;
  }
  const stun = (w, v, t) => { v.stun = Math.max(v.stun, v.b.c === 2 ? t / 2 : t); v.dash = 0; fx(w, FX.STUN, v.x, v.y, v.n); };
  function boom(w, x, y, r, dmg, o, big = 0) { fx(w, FX.BOOM, x, y, r, big); for (const v of w.bots) if (v.n !== o && !v.dead) { const d = Math.hypot(v.x - x, v.y - y); if (d < r + R) { hurt(w, v, get(w, o), dmg * (d < r * .5 ? 1 : .65)); knock(v, Math.atan2(v.y - y, v.x - x), 260); } } }
  const knock = (v, a, f) => { if (v.root > 0) return; v.kx += Math.cos(a) * f; v.ky += Math.sin(a) * f; };

  /* La contra: el que contrarresta le arranca la habilidad al otro. */
  function contra(w, win, lose, a, b) {
    if (!win || !lose || win === lose) return false;
    const key = win.n + '.' + lose.n + '.' + a + '.' + b; if (w.ctr[key] > w.t) return false; w.ctr[key] = w.t + 2;
    win.score += 50; win.contras++; win.lastC = [a, b];
    const safe = lose.b.e.includes(7), i = lose.b.h.indexOf(b);
    if (i >= 0) lose.cds[i] = Math.max(lose.cds[i], safe ? 0 : HAB[b].cd + 4);
    if (!safe) { win.st = b; win.stT = 14; win.stN = win.ups[8] ? 2 : 1; }
    if (win.ups[7]) win.cds = [0, 0, 0];
    if (lose.ups[9]) lose.rage = 5;
    fx(w, FX.CONTRA, (win.x + lose.x) / 2, (win.y + lose.y) / 2, win.n, lose.n, a, b + (safe ? 10 : 0));
    return true;
  }

  function aimTarget(w, b, range, cone, seeInv) {
    let best = null, bs = 1e9;
    for (const v of w.bots) { if (v === b || v.dead || (v.inv > 0 && !seeInv)) continue; const d = d2(b, v); if (d > range) continue; const da = Math.abs(angd(b.a, Math.atan2(v.y - b.y, v.x - b.x))); if (da > cone) continue; const s = d + da * 300; if (s < bs) { bs = s; best = v; } }
    return best;
  }
  const shot = (w, k, b, a, v, life, dmg, ex) => { const p = { i: w.pid = w.pid % 8000 + 1, k, o: b.n, x: b.x + Math.cos(a) * 34, y: b.y + Math.sin(a) * 34, a, v, life, dmg, tg: -1, hit: [], ...ex }; w.proj.push(p); return p; };

  function cast(w, b, k) {
    const pw = b.s.pow; fx(w, FX.CAST, b.x, b.y, b.n, k); if (b.b.c === 3) b.boost = 1; if (k !== S) b.inv = 0;
    switch (k) {
      case E: b.mir = 1.2; break;
      case P: b.emp = .38; break;
      case T: b.root = 1.4; b.hk = 0; b.vx = b.vy = b.kx = b.ky = 0; break;
      case G: shot(w, 5, b, b.a, 1050, .5, 12 * pw); break;
      case S: w.dec = w.dec.filter(d => d.o !== b.n); w.dec.push({ o: b.n, x: b.x, y: b.y, a: b.a, hp: 45, t: 4.5 }); b.inv = 2.6; break;
      case M: { const t = aimTarget(w, b, 900, 3.2); for (let i = 0; i < 5; i++) shot(w, 4, b, b.a + (i - 2) * .38, 330, 3.4, 9 * pw, { tg: t ? t.n : -1 }); break; }
      case N: { const d = clamp(b.dist || 220, 60, 320); w.wells.push({ o: b.n, x: clamp(b.x + Math.cos(b.a) * d, 40, W - 40), y: clamp(b.y + Math.sin(b.a) * d, 40, H - 40), t: 2.7 }); break; }
      case B: b.dash = .34; b.dA = b.vx * b.vx + b.vy * b.vy > 4000 ? Math.atan2(b.vy, b.vx) : b.a; b.dHit = []; break;
      case V: {
        const o = b.hk > 0 && get(w, b.hkBy);
        if (o && !o.dead) { b.hk = 0; o.hk = .5; o.hkBy = b.n; hurt(w, o, b, 16 * pw); contra(w, b, o, V, G); } else b.rw = .5; break;
      }
      case K: { const t = aimTarget(w, b, 800, 3.2, true); b.up = 1.8; shot(w, 6, b, b.a, 430, 1.9, 8 * pw, { tg: t ? t.n : -1 }); break; }
    }
  }
  function tryUse(w, b, s) {
    if (b.dead || b.stun > 0 || b.sil > 0 || b.rw > 0 || w.phase) return false;
    if (s === 3) { if (b.st < 0) return false; const k = b.st; if (--b.stN <= 0) b.st = -1; cast(w, b, k); return true; }
    if (b.cds[s] > 0) return false; const k = b.b.h[s]; b.cds[s] = HAB[k].cd * b.s.cd; cast(w, b, k); return true;
  }

  function shoot(w, b, dt) {
    b.gun -= dt; const A = ARMAS[b.b.a];
    if (!b.fire || b.gun > 0 || b.jam > 0 || b.stun > 0 || b.rw > 0 || b.dash > 0) return;
    b.gun = 1 / (A.rate * b.s.rate); if (b.inv > 0) b.inv = Math.min(b.inv, .15);
    switch (b.b.a) {
      case 0: shot(w, 0, b, b.a + rnd(-.05, .05), 760, .72, A.dmg); break;
      case 1: for (let i = 0; i < 6; i++) shot(w, 1, b, b.a + (i - 2.5) * .085 + rnd(-.02, .02), 720, .34, A.dmg); knock(b, b.a + Math.PI, 90); break;
      case 2: shot(w, 2, b, b.a, 1700, .5, A.dmg); knock(b, b.a + Math.PI, 160); break;
      case 3: {
        const t = aimTarget(w, b, A.r, .9), dc = w.dec.find(d => d.o !== b.n && d2(b, d) < A.r && Math.abs(angd(b.a, Math.atan2(d.y - b.y, d.x - b.x))) < .7);
        if (t && los(b, t)) { fx(w, FX.ARC, b.x, b.y, 0, 0, t.x, t.y); if (t.mir > 0) hurt(w, b, t, A.dmg); else hurt(w, t, b, A.dmg); let u = null; for (const v of w.bots) if (v !== b && v !== t && !v.dead && v.inv <= 0 && d2(v, t) < 170) { u = v; break; } if (u) { fx(w, FX.ARC, t.x, t.y, 0, 0, u.x, u.y); hurt(w, u, b, A.dmg * .6); } }
        else if (dc) { fx(w, FX.ARC, b.x, b.y, 0, 0, dc.x, dc.y); dc.hp -= A.dmg; } break;
      }
      case 4: case 5: {
        const cone = b.b.a === 4 ? .38 : .8;
        for (const v of [...w.bots, ...w.dec]) { if (v === b || v.dead || v.o === b.n) continue; const d = d2(b, v); if (d > A.r || Math.abs(angd(b.a, Math.atan2(v.y - b.y, v.x - b.x))) > cone + 20 / d) continue; if (v.n === undefined) { v.hp -= A.dmg; continue; } if (!los(b, v)) continue; hurt(w, v, b, A.dmg, true); if (b.b.a === 4) { v.burn = 2; v.burnBy = b.n; } else if (Math.random() < .5) fx(w, FX.HIT, v.x, v.y, 0); }
        break;
      }
      case 6: { const d = clamp(b.dist || 300, 90, A.r); shot(w, 3, b, b.a, d / .75, .75, A.dmg, { L: .75 }); break; }
    }
  }

  function hitBot(w, p, v) {
    const o = get(w, p.o), pw = o ? o.s.pow : 1;
    if (v.mir > 0) {
      p.o = v.n; p.a = p.k >= 4 && o ? Math.atan2(o.y - v.y, o.x - v.x) + rnd(-.5, .5) : p.a + Math.PI + rnd(-.1, .1); p.life = Math.max(p.life, p.k >= 4 ? 1.8 : .4); p.hit = [v.n]; p.tg = o ? o.n : -1; p.dmg *= p.k === 4 ? 1.4 : 1; fx(w, FX.HIT, p.x, p.y, 1);
      if (o) { if (p.k === 4) contra(w, v, o, E, M); if (p.k === 6) contra(w, v, o, E, K); } return false;
    }
    fx(w, FX.HIT, p.x, p.y, p.k);
    if (p.k <= 2) { hurt(w, v, o, p.dmg); if (p.k === 2) { p.hit.push(v.n); knock(v, p.a, 220); return false; } return true; }
    if (p.k === 4) { if (v.up > 0 && o) { v.up = 0; stun(w, v, .7); w.proj = w.proj.filter(q => !(q.k === 6 && q.o === v.n)); hurt(w, v, o, p.dmg * 2); contra(w, o, v, M, K); } else hurt(w, v, o, p.dmg); return true; }
    if (p.k === 5) {
      if (!o) return true; fx(w, FX.CHAIN, o.x, o.y, 0, 0, v.x, v.y);
      if (v.root > 0) { v.root = 0; hurt(w, v, o, 22 * pw); stun(w, v, .7); contra(w, o, v, G, T); } else if (v.dash > 0) { v.dash = 0; hurt(w, v, o, 22 * pw); stun(w, v, .8); contra(w, o, v, G, B); } else hurt(w, v, o, p.dmg);
      v.hk = v.b.c === 2 ? .3 : .55; v.hkBy = o.n; return true;
    }
    if (p.k === 6) {
      if (!o) return true; let t = 1.7;
      if (v.root > 0) { v.root = 0; t = 2.8; hurt(w, v, o, 14 * pw); contra(w, o, v, K, T); } else if (v.inv > 0) { v.inv = 0; t = 2.6; hurt(w, v, o, 14 * pw); contra(w, o, v, K, S); }
      hurt(w, v, o, p.dmg); v.jam = Math.max(v.jam, t); return true;
    }
    return true;
  }

  function stepProj(w, dt) {
    for (const p of [...w.proj]) {
      if (!w.proj.includes(p)) continue; const o = get(w, p.o);
      p.life -= dt;
      if (p.k === 4 || p.k === 6) {
        let t = p.tg >= 0 ? get(w, p.tg) : null; if (t && t.dead) t = null;
        if (t && p.k === 4 && t.inv > 0) t = w.dec.find(d => d.o === t.n) || t;
        if (t) p.a += clamp(angd(p.a, Math.atan2(t.y - p.y, t.x - p.x)), -(p.k === 4 ? 3.6 : 4.5) * dt, (p.k === 4 ? 3.6 : 4.5) * dt);
        if (p.k === 4) p.v = Math.min(560, p.v + 240 * dt);
      }
      let dead = false; const n = Math.ceil(p.v * dt / 22), sx = Math.cos(p.a) * p.v * dt / n, sy = Math.sin(p.a) * p.v * dt / n;
      for (let i = 0; i < n && !dead; i++) {
        p.x += sx; p.y += sy; if (p.k === 3) continue;
        if (p.x < 0 || p.y < 0 || p.x > W || p.y > H || inObs(p.x, p.y)) { dead = true; if (p.k !== 5) fx(w, FX.HIT, p.x, p.y, 0); break; }
        for (const d of w.dec) if (d.o !== p.o && Math.hypot(d.x - p.x, d.y - p.y) < R + 8) {
          const dw = get(w, d.o); if (p.k === 5 && o && dw) { d.hp = 0; d.t = 99; d.gone = 1; fx(w, FX.CHAIN, o.x, o.y, 0, 0, d.x, d.y); boom(w, o.x + 1, o.y, 110, 28 * dw.s.pow, dw.n, 1); contra(w, dw, o, S, G); dead = true; }
          else if (p.k === 4 && o && dw) { contra(w, dw, o, S, M); fx(w, FX.HIT, p.x, p.y, 4); dead = true; } else if (p.k < 3) { d.hp -= p.dmg; fx(w, FX.HIT, p.x, p.y, 0); dead = true; } if (dead) break;
        }
        if (dead) break; const a0 = p.a, o0 = p.o;
        for (const v of w.bots) if (v.n !== p.o && !v.dead && !p.hit.includes(v.n) && Math.hypot(v.x - p.x, v.y - p.y) < R + 6) { if (v.dash > 0 && p.k < 3) continue; dead = hitBot(w, p, v); break; }
        if (p.a !== a0 || p.o !== o0) break;
      }
      if (p.life <= 0) { if (p.k === 3) boom(w, p.x, p.y, 100, p.dmg, p.o); dead = true; }
      if (dead) { const i = w.proj.indexOf(p); if (i >= 0) w.proj.splice(i, 1); }
    }
  }

  function stepWorld(w, dt) {
    for (const r of [...w.rings]) {
      const o = get(w, r.o); r.r += 620 * dt; let end = r.r > 270 || !o;
      if (o) {
        const wl = w.wells.find(q => q.o !== r.o && Math.hypot(q.x - r.x, q.y - r.y) < r.r + 70);
        if (wl) { const wo = get(w, wl.o); wl.t += 1.2; hurt(w, o, wo, 18); if (wo) contra(w, wo, o, N, P); end = true; }
        else for (const v of w.bots) if (v !== o && !v.dead && !r.hit.includes(v.n) && Math.hypot(v.x - r.x, v.y - r.y) < r.r + R) {
          r.hit.push(v.n); const pw = o.s.pow;
          if (v.root > 0) { fx(w, FX.ARC, v.x, v.y, 0, 0, o.x, o.y); hurt(w, o, v, 24 * v.s.pow); stun(w, o, .8); contra(w, v, o, T, P); end = true; break; }
          if (v.mir > 0) { v.mir = 0; hurt(w, v, o, 24 * pw); stun(w, v, .9); contra(w, o, v, P, E); }
          else if (v.rw > 0) { v.rw = 0; hurt(w, v, o, 20 * pw); stun(w, v, .9); contra(w, o, v, P, V); }
          else { hurt(w, v, o, 13 * pw); v.sil = 2; v.up = 0; }
        }
      }
      if (end) w.rings.splice(w.rings.indexOf(r), 1);
    }
    for (const q of [...w.wells]) {
      q.t -= dt; const o = get(w, q.o); let end = q.t <= 0 || !o;
      if (!end) for (const v of w.bots) {
        if (v.n === q.o || v.dead) continue; const d = Math.hypot(v.x - q.x, v.y - q.y); if (d > 200) continue;
        if (v.root > 0) { hurt(w, o, v, 22 * v.s.pow); stun(w, o, .6); contra(w, v, o, T, N); boom(w, o.x + 1, o.y, 60, 0, v.n); end = true; break; }
        if (v.dash > 0) { v.dash = 0; stun(w, v, 1); hurt(w, v, o, 20 * o.s.pow); contra(w, o, v, N, B); }
        const a = Math.atan2(q.y - v.y, q.x - v.x), f = (v.b.c === 2 ? 110 : 215) * (1.2 - d / 260); v.x += Math.cos(a) * Math.min(f * dt, d); v.y += Math.sin(a) * Math.min(f * dt, d); collide(v, R); v.pt = (v.pt || 0) + dt; if (v.pt > .25) { v.pt = 0; hurt(w, v, o, 3.2 * o.s.pow); }
      }
      if (end) w.wells.splice(w.wells.indexOf(q), 1);
    }
    for (const d of [...w.dec]) { d.t -= dt; if (d.gone || d.t <= 0 || d.hp <= 0) { w.dec.splice(w.dec.indexOf(d), 1); if (!d.gone) boom(w, d.x, d.y, 115, 24, d.o); } }
    w.scT -= dt; if (w.scT <= 0 && w.scrap.length < 26) { w.scT = 1.5; let x, y; do { x = rnd(60, W - 60); y = rnd(60, H - 60); } while (inObs(x, y, 30)); w.scrap.push({ x, y, v: Math.random() < .14 ? 4 : 1 }); }
  }
  const need = l => 4 + l * 3;
  const UPS = u => u.map((v, i) => i).filter(i => u[i] < MEJ[i].m);
  function pick(b, i) { const k = b.off[i]; if (k === undefined) return; b.ups[k]++; const m = b.s.max; b.s = stats(b.b, b.ups); if (b.s.max > m) b.hp += b.s.max - m + 20; b.hp = Math.min(b.hp, b.s.max); b.off = []; b.picks++; b.lvl++; offer(b); }
  function offer(b) { if (b.off.length || b.sc < need(b.lvl)) return false; b.sc -= need(b.lvl); const p = UPS(b.ups); while (b.off.length < 3 && p.length) b.off.push(p.splice(Math.floor(rnd(p.length)), 1)[0]); return true; }

  function die(w, b) {
    const k = get(w, b.by); b.dead = 6; b.deaths++; b.hp = 0; b.st = -1; boom(w, b.x, b.y, b.ups[10] ? 170 : 40, b.ups[10] ? 45 : 0, b.n, 2);
    if (k && k !== b) { k.score += 100; k.kills++; k.hp = Math.min(k.s.max, k.hp + 25); b.foe = k; }
    fx(w, FX.KILL, b.x, b.y, k && k !== b ? k.n : 88, b.n);
    for (let i = 0; i < 4 + Math.min(4, b.lvl); i++) { const s = { x: b.x + rnd(-60, 60), y: b.y + rnd(-60, 60), v: 1 }; collide(s, 14); w.scrap.push(s); }
    if (b.ai) { // Los robots eligen solos: vuelven con contras para lo que los destruyó
      const h = []; if (k) for (const x of k.b.h) { const c = HAB.map((_, i) => i).filter(i => VENCE[i][x] && !h.includes(i)); if (c.length) h.push(c[Math.floor(rnd(c.length))]); }
      if (k && h.length === 3) { const nb = { ...b.b, h }; if (!k.b.h.some(x => b.b.h.some(y => VENCE[y][x])) || Math.random() < .5) b.next = cleanBuild(nb); }
    }
  }

  /* Habilidades que un robot tiene «en el aire» ahora mismo y se pueden contrarrestar. */
  function active(w, v, me) {
    const o = []; if (v.mir > 0) o.push(E); if (v.root > 0) o.push(T); if (v.dash > 0) o.push(B); if (v.rw > 0) o.push(V); if (v.up > 0) o.push(K); if (v.emp > 0 || w.rings.some(r => r.o === v.n)) o.push(P);
    if (w.dec.some(d => d.o === v.n && Math.hypot(d.x - me.x, d.y - me.y) < 420)) o.push(S); if (w.wells.some(q => q.o === v.n && Math.hypot(q.x - me.x, q.y - me.y) < 260)) o.push(N);
    for (const p of w.proj) if (p.o === v.n && Math.hypot(p.x - me.x, p.y - me.y) < 380) { if (p.k === 4 && !o.includes(M)) o.push(M); if (p.k === 5 && !o.includes(G)) o.push(G); if (p.k === 6 && !o.includes(K)) o.push(K); }
    if (me.hk > 0 && me.hkBy === v.n && !o.includes(G)) o.push(G); return o;
  }
  function hints(w, me) { const s = new Set(); for (const v of w.bots) if (v.n !== me.n && !v.dead && d2(v, me) < 480) for (const k of active(w, v, me)) s.add(k); return s; }

  function think(w, b, dt) {
    const m = b.ai_, i = m.i || (m.i = { mx: 0, my: 0, a: 0, f: 0, d: 200 }), dif = w.dif;
    m.t = (m.t || 0) - dt; m.r = (m.r ?? 1) - dt; m.u = (m.u ?? rnd(2)) - dt; if (b.off.length) { m.p = (m.p || 0) + dt; if (m.p > 1.2) { m.p = 0; pick(b, Math.floor(rnd(b.off.length))); } }
    let t = null, bd = 1e9; for (const v of w.bots) if (v !== b && !v.dead) { let d = d2(b, v); if (v.inv > 0) { const q = w.dec.find(x => x.o === v.n); if (!q) continue; d = d2(b, q); } if (v.n === m.last) d -= 120; if (d < bd) { bd = d; t = v; } }
    m.last = t ? t.n : -1; const see = t && t.inv > 0 ? w.dec.find(x => x.o === t.n) : t, A = ARMAS[b.b.a], vis = see && los(b, see);
    if (m.t <= 0) {
      m.t = rnd(.25, .6); if (Math.random() < .35) m.s = Math.random() < .5 ? 1 : -1; m.s = m.s || 1; if (m.px !== undefined && Math.hypot(b.x - m.px, b.y - m.py) < 12) { m.s = -m.s; m.stuck = .7; } m.px = b.x; m.py = b.y; m.e = rnd(-1, 1) * [.26, .13, .05][dif];
      let near = null, nd = b.hp < b.s.max * .4 ? 500 : 260; for (const s of w.scrap) { const d = d2(b, s); if (d < nd) { nd = d; near = s; } } m.g = near;
    }
    m.stuck = (m.stuck || 0) - dt; let a = 0, go = 1;
    if (see) {
      const ta = Math.atan2(see.y - b.y, see.x - b.x), want = [330, 150, 480, 190, 130, 45, 400][b.b.a], lead = b.b.a === 0 || b.b.a === 6 ? bd / 900 : bd / 2200;
      i.a += clamp(angd(i.a, Math.atan2(see.y + (see.vy || 0) * lead - b.y, see.x + (see.vx || 0) * lead - b.x) + m.e), -9 * dt, 9 * dt); i.d = bd;
      const off = !vis ? 0 : bd > want * 1.2 ? .45 : bd < want * .7 ? 2.5 : 1.5; a = ta + off * m.s; if (m.g && (bd > 260 || b.hp < b.s.max * .4)) a = Math.atan2(m.g.y - b.y, m.g.x - b.x);
      i.f = (vis || b.b.a === 6) && bd < A.r * 1.05 && Math.abs(angd(b.a, ta)) < .5 && !(t.mir > 0 && dif > 0 && b.b.a < 3) ? 1 : 0;
    } else { i.f = 0; if (m.g) a = Math.atan2(m.g.y - b.y, m.g.x - b.x); else go = 0; }
    for (const q of w.wells) if (q.o !== b.n && Math.hypot(q.x - b.x, q.y - b.y) < 230) a = Math.atan2(b.y - q.y, b.x - q.x);
    if (m.stuck > 0) a += 1.8 * m.s; for (let k = 0; k < 6; k++) { const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .5 * m.s; if (!inObs(b.x + Math.cos(a + s) * 70, b.y + Math.sin(a + s) * 70, 26)) { a += s; break; } }
    i.mx = Math.cos(a) * go; i.my = Math.sin(a) * go; b.a = i.a;
    if (m.r <= 0) { // reaccionar con una contra
      m.r = [.5, .28, .14][dif]; const h = hints(w, b); if (h.size && Math.random() < [.18, .42, .75][dif]) for (let s = 0; s < 4; s++) { const k = s < 3 ? b.b.h[s] : b.st; if (k >= 0 && (s === 3 || b.cds[s] <= 0) && [...h].some(x => VENCE[k][x]) && !(k === B && h.has(N))) { const c = [...w.bots].filter(v => v !== b && !v.dead).sort((p, q) => d2(p, b) - d2(q, b)).find(v => active(w, v, b).some(x => VENCE[k][x])); if (c && k !== S && k !== T) b.a = i.a = Math.atan2(c.y - b.y, c.x - b.x); if (tryUse(w, b, s)) { m.u = rnd(.8, 1.6); break; } } }
    }
    if (m.u <= 0 && t) {
      m.u = rnd(1.1, 2.6) * [1.6, 1, .75][dif]; const ok = [bd < 420 && t.fire && vis, bd < 230, bd < 300 && b.hp < b.s.max * .6, bd < 460 && vis, bd < 380 && b.hp < b.s.max * .7, bd < 700, bd < 330, bd < 330 && vis, b.hp < b.s.max * .45, bd < 520 && vis];
      for (let s = 3; s >= 0; s--) { const k = s < 3 ? b.b.h[s] : b.st; if (k >= 0 && ok[k] && (s === 3 || b.cds[s] <= 0)) { b.dist = bd; if (tryUse(w, b, s)) break; } }
    }
    return i;
  }

  const IDLE = { mx: 0, my: 0, a: 0, f: 0, d: 200 };
  function step(w, dt, inputs) {
    w.t += dt; w.fx = w.fx.filter(f => w.t - f.t < .7);
    if (w.phase) { w.left -= dt; if (w.left <= 0) reset(w); for (const b of w.bots) { b.fire = 0; b.dn = 0; } return; }
    w.left -= dt; if (w.left <= 0) { w.phase = 1; w.left = 12; return; }
    for (const b of w.bots) {
      if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0) { b.dead = 0; spawn(w, b); b.prot = w.t + 1.2; } b.c = b.ai ? null : (inputs[b.id] || {}).c || b.c; continue; }
      for (const k of ['mir', 'root', 'dash', 'inv', 'up', 'sil', 'stun', 'jam', 'hk', 'burn', 'rage', 'boost']) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
      for (let i = 0; i < 3; i++) if (b.cds[i] > 0) b.cds[i] = Math.max(0, b.cds[i] - dt);
      if (b.st >= 0 && (b.stT -= dt) <= 0) b.st = -1;
      b.hT -= dt; if (b.hT <= 0) { b.hT = .1; b.hist.push([b.x, b.y, b.hp]); if (b.hist.length > 30) b.hist.shift(); }
      b.hurt += dt; if (b.hurt > 3 && b.b.e.includes(3)) b.hp = Math.min(b.s.max, b.hp + 6 * dt);
      if (b.burn > 0) { b.bt = (b.bt || 0) + dt; if (b.bt > .3) { b.bt = 0; hurt(w, b, get(w, b.burnBy), 1.8); } }
      let i = IDLE;
      if (b.ai) i = think(w, b, dt); else {
        i = inputs[b.id] || IDLE; b.a = i.a; b.dist = i.d; b.seq = i.q || 0;
        const c = i.c; if (c) { if (b.c) for (let s = 0; s < 4; s++) if (c[s] !== b.c[s]) tryUse(w, b, s); b.c = [...c]; }
        if (i.u && b.off.length && i.u[0] === b.picks) pick(b, i.u[1]);
      }
      b.fire = i.f ? 1 : 0;
      if (b.emp > 0) { b.emp -= dt; if (b.emp <= 0) { b.emp = 0; w.rings.push({ o: b.n, x: b.x, y: b.y, r: 20, hit: [] }); } }
      if (b.rw > 0) {
        b.rw -= dt; if (b.rw <= 0) {
          b.rw = 0; const h = b.hist[0] || [b.x, b.y, b.hp], q = w.wells.find(q => q.o !== b.n && Math.hypot(q.x - b.x, q.y - b.y) < 210); fx(w, FX.WARP, b.x, b.y, 0, 0, h[0], h[1]);
          b.x = h[0]; b.y = h[1]; b.hp = Math.max(b.hp, Math.min(h[2], b.hp + 50 * b.s.pow, b.s.max)); b.burn = 0;
          if (q) { const o = get(w, q.o); if (o) { q.x = o.x; q.y = o.y; q.o = b.n; q.t = 1.8; contra(w, b, o, V, N); } }
          const ms = w.proj.filter(p => p.k === 4 && p.tg === b.n); if (ms.length) { ms.forEach((p, j) => { const a = j / ms.length * TAU; p.x = b.x + Math.cos(a) * 95; p.y = b.y + Math.sin(a) * 95; p.a = a + Math.PI; p.v = 520; p.life = 1.5; }); const o = get(w, ms[0].o); if (o) contra(w, o, b, M, V); }
        }
      }
      if (b.dash > 0) {
        const v = 980; b.x += Math.cos(b.dA) * v * dt; b.y += Math.sin(b.dA) * v * dt; collide(b, R);
        for (const v of w.bots) if (v !== b && !v.dead && !b.dHit.includes(v.n) && d2(b, v) < R * 2 + 10) {
          b.dHit.push(v.n); if (v.mir > 0) { v.mir = 0; hurt(w, v, b, 32 * b.s.pow, true); stun(w, v, .9); contra(w, b, v, B, E); } else hurt(w, v, b, 21 * b.s.pow, true); knock(v, b.dA, 620); fx(w, FX.HIT, v.x, v.y, 7);
        }
        for (const d of w.dec) if (d.o !== b.n && !d.gone && d2(b, d) < R * 2 + 6) { d.gone = 1; const o = get(w, d.o); fx(w, FX.WARP, d.x, d.y, 0, 0, d.x, d.y); if (o) { o.inv = 0; hurt(w, o, b, 18 * b.s.pow); contra(w, b, o, B, S); } }
      } else if (b.hk > 0) {
        const o = get(w, b.hkBy); if (!o || o.dead || d2(b, o) < 85) b.hk = 0; else { const a = Math.atan2(o.y - b.y, o.x - b.x); b.x += Math.cos(a) * 900 * dt; b.y += Math.sin(a) * 900 * dt; collide(b, R); if (Math.random() < .5) fx(w, FX.CHAIN, o.x, o.y, 0, 0, b.x, b.y); }
      } else move(b, i, dt);
      shoot(w, b, dt);
      const mag = b.b.e.includes(4) ? 230 : 80; for (const s of [...w.scrap]) { const d = d2(b, s); if (d < mag) { const f = Math.min(d, 520 * dt); s.x += (b.x - s.x) / (d || 1) * f; s.y += (b.y - s.y) / (d || 1) * f; } if (d < 40) { w.scrap.splice(w.scrap.indexOf(s), 1); b.sc += s.v * (s.v > 1 && b.b.c === 0 ? 2 : 1); b.score += s.v; b.hp = Math.min(b.s.max, b.hp + 3 * s.v); fx(w, FX.PICK, s.x, s.y, b.n); if (offer(b)) fx(w, FX.LVL, b.x, b.y, b.n); } }
    }
    for (let i = 0; i < w.bots.length; i++) for (let j = i + 1; j < w.bots.length; j++) { const a = w.bots[i], b = w.bots[j]; if (a.dead || b.dead || a.dash > 0 || b.dash > 0) continue; const d = d2(a, b); if (d < R * 2 && d > 0) { const m = (R * 2 - d) / 2, x = (a.x - b.x) / d * m, y = (a.y - b.y) / d * m; if (!a.root) { a.x += x; a.y += y; } if (!b.root) { b.x -= x; b.y -= y; } } }
    stepProj(w, dt); stepWorld(w, dt);
    for (const b of w.bots) { b.dnT -= dt; if (b.dn > 0 && b.dnT <= 0) { fx(w, FX.DMG, b.x, b.y, Math.max(1, Math.round(b.dn)), b.n); b.dn = 0; b.dnT = .22; } if (!b.dead && b.hp <= 0) die(w, b); }
  }
  function reset(w) { const f = w.fid, t = w.t, d = w.dif, p = w.pid, bots = w.bots; Object.assign(w, mk(), { fid: f, t, dif: d, pid: p, bots }); for (const b of bots) { Object.assign(b, { lvl: 0, sc: 0, ups: Array(MEJ.length).fill(0), off: [], picks: 0, score: 0, kills: 0, deaths: 0, contras: 0 }); b.x = b.y = -999; } for (const b of bots) spawn(w, b); }
  function rndBuild() { const r = n => Math.floor(rnd(n)), s = (n, m) => { const o = []; while (o.length < n) { const v = r(m); if (!o.includes(v)) o.push(v); } return o; }; return { c: r(4), a: r(7), e: s(2, 8), h: s(3, 10), p: r(COLS.length) }; }
  function fill(w, total) {
    const hum = w.bots.filter(b => !b.ai).length, ais = w.bots.filter(b => b.ai), want = clamp(total - hum, 0, 7);
    while (ais.length > want) { const b = ais.pop(); w.bots.splice(w.bots.indexOf(b), 1); }
    for (let i = ais.length; i < want; i++) { const nm = NOMBRES.filter(n => !w.bots.some(b => b.name === n)), b = rndBuild(), used = w.bots.map(x => x.b.p); const free = COLS.map((_, i) => i).filter(i => !used.includes(i)); if (free.length) b.p = free[Math.floor(rnd(free.length))]; mkBot(w, 'ai' + Math.floor(rnd(1e6)), nm[Math.floor(rnd(nm.length))] || 'Robot', b, true); }
  }

  /* ---- Red: el mundo entero cabe en menos de 4 KB de texto ---- */
  const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\' && c !== '<').join(''), IX = {}; for (let i = 0; i < 90; i++) IX[AB[i]] = i;
  function enc(w) {
    let s = ''; const a = v => { s += AB[clamp(Math.round(v) || 0, 0, 89)]; }, b = v => { v = clamp(Math.round(v) || 0, 0, 8099); s += AB[Math.floor(v / 90)] + AB[v % 90]; }, an = v => b(((v % TAU) + TAU) % TAU / TAU * 8099);
    const t = Math.floor(w.t * 100); b(Math.floor(t / 8100)); b(t % 8100); a(w.phase); b(w.left * 10); a(w.bots.length);
    for (const o of w.bots) {
      a(o.n); b(o.x); b(o.y); an(o.a); b(o.hp > 0 ? Math.max(1, o.hp) : 0); let f = 0; for (const k in F) if (o[k] > 0) f |= F[k]; b(f & 4095); b(f >> 12);
      for (const c of o.cds) a(c * 4); a(o.st + 1); a(o.stT * 4); a(o.lvl); a(o.sc); a(o.picks); a(o.dead * 10); b(o.seq); a(o.off.length); for (const k of o.off) a(k); a(o.hkBy < 0 ? 89 : o.hkBy); b(o.vx + 1000); b(o.vy + 1000);
    }
    a(w.dec.length); for (const d of w.dec) { a(d.o); b(d.x); b(d.y); an(d.a); a(d.t * 10); a(d.hp); }
    a(w.wells.length); for (const q of w.wells) { a(q.o); b(q.x); b(q.y); a(q.t * 10); }
    a(w.rings.length); for (const r of w.rings) { a(r.o); b(r.x); b(r.y); b(r.r); }
    const sc = w.scrap.slice(0, 45); a(sc.length); for (const q of sc) { b(q.x); b(q.y); a(q.v); }
    const pr = w.proj.slice(-75); a(pr.length); for (const p of pr) { b(p.i); a(p.k); a(p.o); b(p.x); b(p.y); an(p.a); a(p.v / 20); a(p.life * 20); a(p.tg + 1); }
    const fz = w.fx.filter(f => f.k !== FX.ARC && f.k !== FX.CHAIN || w.t - f.t < .15).slice(-40); a(fz.length); for (const f of fz) { b(f.i % 8100); a(f.k); b(f.x); b(f.y); b(f.p); a(f.q); if (f.k === FX.ARC || f.k === FX.CHAIN || f.k === FX.WARP) { b(f.r); b(f.s); } else { a(f.r); a(f.s); } }
    return s;
  }
  function dec(s) {
    if (typeof s !== 'string') return null; let i = 0; const a = () => { const v = IX[s[i++]]; if (v === undefined) throw 0; return v; }, b = () => a() * 90 + a(), an = () => b() / 8099 * TAU;
    try {
      const w = mk(); w.t = (b() * 8100 + b()) / 100; w.phase = a(); w.left = b() / 10;
      for (let n = a(); n--;) { const o = { n: a(), x: b(), y: b(), a: an(), hp: b() }, f = b() | b() << 12; for (const k in F) o[k] = f & F[k] ? .3 : 0; o.cds = [a() / 4, a() / 4, a() / 4]; o.st = a() - 1; o.stT = a() / 4; o.lvl = a(); o.sc = a(); o.picks = a(); o.dead = a() / 10; o.seq = b(); o.off = []; for (let k = a(); k--;) o.off.push(a() % MEJ.length); o.hkBy = a(); if (o.hkBy === 89) o.hkBy = -1; o.vx = b() - 1000; o.vy = b() - 1000; if (o.st >= HAB.length) o.st = -1; w.bots.push(o); }
      for (let n = a(); n--;) w.dec.push({ o: a(), x: b(), y: b(), a: an(), t: a() / 10, hp: a() });
      for (let n = a(); n--;) w.wells.push({ o: a(), x: b(), y: b(), t: a() / 10 });
      for (let n = a(); n--;) w.rings.push({ o: a(), x: b(), y: b(), r: b(), hit: [] });
      for (let n = a(); n--;) w.scrap.push({ x: b(), y: b(), v: a() });
      for (let n = a(); n--;) w.proj.push({ i: b(), k: a() % 7, o: a(), x: b(), y: b(), a: an(), v: a() * 20, life: a() / 20, tg: a() - 1, hit: [], dmg: 8 });
      for (let n = a(); n--;) { const f = { i: b(), k: a(), x: b(), y: b(), p: b(), q: a() }; const l = f.k === FX.ARC || f.k === FX.CHAIN || f.k === FX.WARP; f.r = l ? b() : a(); f.s = l ? b() : a(); f.t = w.t; w.fx.push(f); }
      return w;
    } catch { return null; }
  }
  const roster = w => w.bots.map(b => [b.n, b.id, b.name, b.ai ? 1 : 0, [b.b.c, b.b.a, ...b.b.e, ...b.b.h, b.b.p].join(''), b.score, b.kills, b.contras, b.deaths, b.ups.join('')]);
  function unroster(r) {
    const o = {}; if (!Array.isArray(r)) return o;
    for (const q of r.slice(0, 12)) { if (!Array.isArray(q)) continue; const d = String(q[4]).split('').map(Number), n = v => Number.isFinite(v) ? v : 0; o[q[0]] = { n: q[0], id: String(q[1]), name: cleanName(q[2]), ai: !!q[3], b: cleanBuild({ c: d[0], a: d[1], e: [d[2], d[3]], h: [d[4], d[5], d[6]], p: d[7] }), score: n(q[5]), kills: n(q[6]), contras: n(q[7]), deaths: n(q[8]), ups: MEJ.map((m, i) => clamp(+String(q[9])[i] || 0, 0, m.m)) }; }
    return o;
  }
  /* Convierte lo último que se vio en un mundo jugable: relevo de anfitrión sin cortar la partida. */
  function hydrate(sn, ro, fidBase) {
    const w = sn; w.bots = w.bots.filter(b => ro[b.n]).map(b => { const q = ro[b.n], z = mk(), nb = mkBot(z, q.id, q.name, q.b, q.ai); return Object.assign(nb, { a: 0 }, b, q, { s: stats(q.b, q.ups), hist: [], dHit: [], dA: b.a, burnBy: -1, stN: 1, by: -1, c: null, ai_: {} }); });
    w.scT = 0; w.fid = fidBase + 50; w.pid = Math.floor(rnd(8000)); w.fx = []; w.dif = 1; return w;
  }

  return { W, H, R, MATCH, TAU, CHASIS, ARMAS, EQUIPO, HAB, VENCE, MEJ, OBS, COLS, FX, F, clamp, angd, d2, cleanBuild, cleanName, stats, mk, mkBot, step, move, need, fill, enc, dec, roster, unroster, hydrate, hints, rndBuild, cast, contra, spawn };
})();
if (typeof module !== 'undefined') module.exports = Sim;
