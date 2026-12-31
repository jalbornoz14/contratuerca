/* Contratuerca: todo lo que se ve en 3D (three.js r128). 20 unidades del juego = 1 unidad 3D. */
const View = (() => {
  const T = THREE, S = Sim, U = .05, X = x => (x - S.W / 2) * U, Z = y => (y - S.H / 2) * U, PI = Math.PI;
  let gl, cam, arena, garage, parts, stage, clock = 0, shake = 0, GW = 1, GH = 1;
  const mats = {}, geos = {}, suns = [];
  // nivel: [resolución máxima, sombras, partículas]
  const LV = [[.65, false, .4], [1, false, .7], [1.25, true, 1], [2, true, 1]]; let lv = 3;
  const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new T.MeshPhongMaterial({ color: c, shininess: 38, specular: '#30343f', flatShading: true, ...o });
  const G = (k, ...a) => geos[k + a] ||= new T[k + 'BufferGeometry'](...a);
  const mesh = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, typeof m === 'string' ? M(m) : m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
  const box = (p, w, h, d, m, ...t) => mesh(p, G('Box', w, h, d), m, ...t);
  const cyl = (p, r, r2, h, n, m, ...t) => mesh(p, G('Cylinder', r, r2, h, n), m, ...t);
  const grp = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const DK = '#2a2d38', LT = '#f1ede2', MT = '#98a2b3', RD = '#ff4a2b', YL = '#ffc21a';
  const shade = (c, f) => '#' + new T.Color(c).multiplyScalar(f).getHexString();

  /* Funde las piezas que se mueven juntas en una sola malla: mismo aspecto, muchas menos órdenes de dibujo */
  const PH = { vertexColors: true, shininess: 38, specular: '#30343f', flatShading: true }, LIT = new T.MeshPhongMaterial(PH), LIT2 = new T.MeshPhongMaterial({ ...PH, side: T.DoubleSide }), GLOW = new T.MeshBasicMaterial({ vertexColors: true }), baked = new Map();
  function bake(root, live, key, st = { i: 0 }) {
    const has = o => live.has(o) || o.children.some(has), kind = m => Array.isArray(m) || m.map || m.transparent || !m.isMeshPhongMaterial ? null : m.emissive.getHex() ? GLOW : m.side === T.DoubleSide ? LIT2 : LIT, got = new Map(), drop = [], id = key && key + '#' + st.i++;
    const take = (o, mx) => { o.updateMatrix(); const m = mx.clone().multiply(o.matrix); if (o.isMesh) { const k = kind(o.material); if (k) { if (!got.has(k)) got.set(k, []); got.get(k).push([o, m]); drop.push(o); } } for (const c of o.children) take(c, m); };
    for (const c of [...root.children]) if (has(c)) bake(c, live, key, st); else take(c, new T.Matrix4());
    let gs = id && baked.get(id);
    if (!gs) {
      gs = []; const nm = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();
      for (const [mat, L] of got) {
        const pos = [], nor = [], col = [];
        for (const [o, m] of L) { const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count; nm.getNormalMatrix(m); c.copy(o.material.color); if (mat === GLOW) c.multiplyScalar(.6).add(o.material.emissive); for (let i = 0; i < n; i++) { const k = I ? I.getX(i) : i; v.fromBufferAttribute(P, k).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); gs.push([g, mat]);
      }
      if (id) { if (baked.size > 900) baked.clear(); baked.set(id, gs); }
    }
    for (const o of drop) o.parent.remove(o); for (const [g, m] of gs) mesh(root, g, m).castShadow = m !== GLOW; return root;
  }

  /* ---------- Robots pieza a pieza ---------- */
  function robot(b) { const g = assemble(b), u = g.userData; return bake(g, new Set([u.base, u.top, u.gun, u.saw, ...u.spin, ...u.fans, ...u.legs.map(l => l[0])].filter(Boolean)), u.key); }
  function assemble(b) {
    const g = new T.Group(), col = S.COLS[b.p], c2 = shade(col, .72), base = grp(g), top = grp(g), u = { base, top, spin: [], legs: [], fans: [], key: JSON.stringify(b) }; g.userData = u;
    let y = 1.05;
    if (b.c === 0) {
      box(base, 2.3, .5, 1.3, col, 0, .82); box(base, .7, .3, 1.5, c2, 1.05, .75); box(base, 1.2, .16, 1.5, DK, -.1, 1.1);
      for (const [x, z] of [[.85, .85], [.85, -.85], [-.85, .85], [-.85, -.85]]) { const w = grp(base, x, .52, z); cyl(w, .52, .52, .42, 12, DK, 0, 0, 0, PI / 2); cyl(w, .24, .24, .46, 6, YL, 0, 0, 0, PI / 2); u.spin.push(w); }
    } else if (b.c === 1) {
      box(base, 2.1, .6, 1.3, col, 0, .85); box(base, 2.3, .14, 1.5, c2, 0, 1.18); y = 1.18;
      for (const z of [-1, 1]) { box(base, 2.1, .85, .6, DK, 0, .5, z); for (const x of [-1.05, 1.05]) cyl(base, .43, .43, .6, 10, DK, x, .5, z, PI / 2); for (const x of [-.8, 0, .8]) { const w = grp(base, x, .45, z * 1.31); cyl(w, .24, .24, .1, 6, MT, 0, 0, 0, PI / 2); u.spin.push(w); } box(base, 2.4, .1, .72, col, 0, .98, z); }
    } else if (b.c === 2) {
      cyl(base, .95, .75, .5, 8, col, 0, 1.05); cyl(base, .6, .4, .3, 8, DK, 0, .72); y = 1.28;
      for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI * 2, l = grp(base, Math.cos(a) * .75, 1.05, Math.sin(a) * .75); l.rotation.y = -a; const k = grp(l); box(k, 1, .22, .26, c2, .42, .22, 0, 0, 0, .5); box(k, .2, 1.3, .22, DK, .98, -.12, 0, 0, 0, .22); mesh(k, G('Sphere', .19, 6, 5), YL, .88, .46, 0); u.legs.push([k, i]); }
    } else {
      cyl(base, 1.15, .8, .42, 10, col, 0, .95); cyl(base, .7, .5, .3, 10, DK, 0, .66); y = 1.15;
      for (const [x, z] of [[.95, .95], [.95, -.95], [-.95, .95], [-.95, -.95]]) { mesh(base, G('Torus', .46, .1, 6, 14), c2, x, .85, z, PI / 2); const f = grp(base, x, .85, z); box(f, .8, .05, .14, LT); box(f, .14, .05, .8, LT); u.fans.push(f); }
    }
    top.position.y = y; u.y = y;
    cyl(top, .5, .6, .25, 10, DK, 0, .1); box(top, 1.25, .8, 1.25, col, -.05, .6); box(top, .9, .5, 1.3, c2, -.05, .42);
    const head = grp(top, .05, 1.22, 0); box(head, .8, .5, .9, LT, 0, 0); box(head, .84, .14, .94, col, 0, .27);
    cyl(head, .27, .27, .16, 12, DK, .42, 0, 0, 0, 0, PI / 2); const eye = cyl(head, .17, .17, .2, 10, M('#7df0ff', { emissive: '#28b7d6' }), .44, 0, 0, 0, 0, PI / 2); eye.castShadow = false; u.eye = eye;
    box(head, .06, .5, .06, DK, -.25, .55, -.3); u.ant = mesh(head, G('Sphere', .1, 8, 6), M(RD, { emissive: '#7a1200' }), -.25, .84, -.3);
    // arma en el brazo derecho
    const w = grp(top, .1, .55, .92); box(w, .6, .5, .42, c2); u.gun = w;
    if (b.a === 0) { for (const [q, z] of [[.1, 0], [-.08, .1], [-.08, -.1]]) cyl(w, .06, .06, 1.1, 6, MT, .8, q, z, 0, 0, PI / 2); cyl(w, .2, .2, .16, 8, DK, 1.05, 0, 0, 0, 0, PI / 2); box(w, .4, .4, .3, YL, -.1, -.35); }
    if (b.a === 1) { for (const z of [-.12, .12]) cyl(w, .14, .11, .95, 8, DK, .7, .05, z, 0, 0, PI / 2); box(w, .5, .2, .5, '#a8622c', .5, -.12); }
    if (b.a === 2) { for (const z of [-.13, .13]) box(w, 1.9, .16, .1, MT, 1.05, .05, z); for (const x of [.5, 1, 1.5]) box(w, .16, .34, .44, DK, x, .05); box(w, .3, .1, .14, M('#7df0ff', { emissive: '#1fa3c4' }), .3, .3); }
    if (b.a === 3) { cyl(w, .1, .22, .9, 8, '#a8622c', .6, .1, 0, 0, 0, -PI / 2); for (const x of [.4, .6, .8]) mesh(w, G('Torus', .2, .05, 5, 10), YL, x, .1, 0, 0, PI / 2); mesh(w, G('Sphere', .22, 10, 8), M('#d9f7ff', { emissive: '#3aa9d8' }), 1.15, .1, 0); }
    if (b.a === 4) { cyl(w, .2, .11, .8, 8, DK, .7, 0, 0, 0, 0, -PI / 2); cyl(w, .25, .25, .8, 10, RD, -.25, .25, 0); mesh(w, G('Cone', .09, .28, 6), M('#ffd34a', { emissive: '#d97700' }), 1.24, 0, 0, 0, 0, -PI / 2); }
    if (b.a === 5) { box(w, .9, .14, .16, DK, .6, 0); const d = grp(w, 1.2, 0, 0); cyl(d, .56, .56, .07, 14, MT); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; mesh(d, G('Cone', .1, .2, 4), LT, Math.cos(a) * .62, 0, Math.sin(a) * .62, PI / 2, 0, -a - PI / 2 + .5); } cyl(d, .14, .14, .16, 6, RD); u.saw = d; }
    if (b.a === 6) { cyl(w, .3, .34, 1.1, 10, DK, .35, .35, 0, 0, 0, -.75); cyl(w, .34, .34, .14, 10, YL, .7, .72, 0, 0, 0, -.75); }
    // equipo, con un sitio propio cada pieza
    const has = i => b.e.includes(i);
    if (has(0)) for (const z of [-1, 1]) { box(top, 1.1, .85, .12, MT, 0, .62, z * (z > 0 ? .7 : .72)); box(top, .1, .7, 1.1, MT, .64, .55, 0); }
    if (has(1)) for (const z of [-.3, .3]) { cyl(top, .15, .2, .7, 8, MT, -.9, .35, z, 0, 0, PI / 2 - .2); cyl(top, .12, .12, .1, 8, M('#ffb02e', { emissive: '#d95700' }), -1.25, .28, z, 0, 0, PI / 2 - .2); }
    if (has(2)) for (let i = 0; i < 4; i++) box(top, .07, .6, .95, i % 2 ? '#6fc7f2' : LT, -.76 - i * .1, .72, 0);
    if (has(3)) { box(top, .45, .7, .8, LT, -.85, .72, 0); box(top, .4, .1, .16, RD, -.85, 1.1, 0); box(top, .14, .1, .5, RD, -.85, 1.1, 0); box(top, .05, .16, .5, RD, -1.09, .72, 0); box(top, .05, .5, .16, RD, -1.09, .72, 0); }
    if (has(4)) { const m = grp(top, .35, .72, -.95); mesh(m, G('Torus', .3, .11, 6, 10, PI), RD, 0, 0, 0, PI / 2, 0, PI / 2 + PI); for (const z of [-.3, .3]) box(m, .2, .22, .22, LT, .1, 0, z); }
    if (has(5)) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; mesh(base, G('Cone', .15, .55, 5), LT, Math.cos(a) * 1.32, .92, Math.sin(a) * 1.2, 0, -a, -PI / 2); }
    if (has(6)) { const m = grp(top, -.35, .8, -.85); cyl(m, .2, .2, .8, 8, '#3aa9d8'); for (const q of [-.25, 0, .25]) mesh(m, G('Torus', .22, .05, 5, 10), YL, 0, q, 0, PI / 2); }
    if (has(7)) { const m = grp(top, .66, .42, -.3); box(m, .12, .32, .36, YL); mesh(m, G('Torus', .12, .035, 5, 8, PI), MT, 0, .16, 0, 0, PI / 2); }
    return g;
  }
  function animate(g, dt, sp, fire) {
    const u = g.userData; u.ph = (u.ph || 0) + dt * (2 + sp * .05);
    for (const w of u.spin) w.rotation.z -= dt * sp * .06; for (const [l, i] of u.legs) { const a = u.ph * 2.2 + (i % 2) * PI; l.position.y = Math.max(0, Math.sin(a)) * .28 * Math.min(1, sp / 80); l.rotation.y = Math.cos(a) * .3 * Math.min(1, sp / 80); }
    for (const f of u.fans) f.rotation.y += dt * 26; if (u.fans.length) { u.base.position.y = .22 + Math.sin(u.ph * 1.4) * .08; } u.top.position.y = u.y + u.base.position.y + Math.sin(u.ph * 2) * .025;
    if (u.saw) u.saw.rotation.y += dt * (fire ? 34 : 4); u.gun.position.x += ((fire ? .1 - .16 * Math.random() : .1) - u.gun.position.x) * .5;
  }

  /* ---------- La mesa ---------- */
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  const font = (s, w = 700) => `${w} ${s}px Barlow, "Arial Narrow", sans-serif`;
  function table(sc, w, h, garage) {
    const wood = tex(512, 512, (c, a) => { c.fillStyle = '#d79a5c'; c.fillRect(0, 0, a, a); for (let i = 0; i < 4; i++) { c.fillStyle = ['#dca265', '#d09153', '#d99d60', '#cb8c4f'][i]; c.fillRect(0, i * 128, a, 126); } c.strokeStyle = 'rgba(120,66,24,.16)'; for (let i = 0; i < 70; i++) { const y = Math.random() * a; c.lineWidth = Math.random() * 2; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(150, y + 8, 340, y - 8, a, y); c.stroke(); } });
    wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(7, 7); const t = mesh(sc, G('Plane', 320, 320), new T.MeshLambertMaterial({ map: wood }), 0, -.32, 0, -PI / 2); t.castShadow = false;
    const mt = tex(2048, Math.round(2048 * h / w), (c, a, b) => {
      const u = a / (w + 5); c.fillStyle = '#2450d6'; c.fillRect(0, 0, a, b); const x0 = 2.5 * u, y0 = 2.5 * u, x1 = a - x0, y1 = b - y0; c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= w; i += 1) { c.moveTo(x0 + i * u, y0); c.lineTo(x0 + i * u, y1); } for (let i = 0; y0 + i * u <= y1 + 1; i++) { c.moveTo(x0, y0 + i * u); c.lineTo(x1, y0 + i * u); } c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= w; i += 5) { c.moveTo(x0 + i * u, y0); c.lineTo(x0 + i * u, y1); } for (let i = 0; y0 + i * u <= y1 + 1; i += 5) { c.moveTo(x0, y0 + i * u); c.lineTo(x1, y0 + i * u); } c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.fillStyle = '#fff'; c.font = font(u * 1.1); c.textAlign = 'center'; for (let i = 0; i <= w; i += 5) { c.fillText(i, x0 + i * u, y0 - u * .6); c.fillText(i, x0 + i * u, y1 + u * 1.5); }
      if (!garage) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (const r of [8, 11]) { c.beginPath(); c.arc(a / 2, b / 2, r * u, 0, 7); c.stroke(); } c.setLineDash([u * .6, u * .5]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.moveTo(x1, y0); c.lineTo(x0, y1); c.stroke(); c.setLineDash([]); c.font = `400 ${u * 3}px "Dela Gothic One", Impact, sans-serif`; c.fillStyle = 'rgba(255,255,255,.3)'; c.fillText('CONTRATUERCA', a * .27, b * .93); c.fillText('CONTRATUERCA', a * .73, b * .12); }
    });
    const m = box(sc, w + 5, .3, h + 5, [M('#173a9f'), M('#173a9f'), new T.MeshPhongMaterial({ map: mt, shininess: 12, specular: '#1b2b66' }), M('#173a9f'), M('#173a9f'), M('#173a9f')], 0, -.15); m.castShadow = false;
  }
  function lights(sc, s) { sc.add(new T.HemisphereLight('#ffffff', '#c9b6ad', .66)); const l = new T.DirectionalLight('#fff3df', .46); l.position.set(-32, 60, 30); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 5, far: 170 }); l.shadow.bias = -.0006; l.shadow.normalBias = .05; sc.add(l); suns.push(l); }
  const lathe = (p, pts, n, m, x, y, z) => mesh(p, new T.LatheBufferGeometry(pts.map(q => new T.Vector2(...q)), n), m, x, y, z);
  const still = g => { g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); return g; };
  function props(sc) {
    const DS = o => M(o, { side: T.DoubleSide });
    for (const o of S.OBS) {
      const x = X(o.x), z = Z(o.y), r = (o.r || 0) * U, w = (o.w || 0) * U, h = (o.h || 0) * U;
      if (o.k === 'cinta') { lathe(sc, [[r * .56, 0], [r, 0], [r, 2.6], [r * .56, 2.6], [r * .56, 0]], 32, DS('#ffd76b'), x, 0, z); lathe(sc, [[r * .5, 0], [r * .57, 0], [r * .57, 2.7], [r * .5, 2.7], [r * .5, 0]], 32, DS('#a8622c'), x, 0, z); }
      if (o.k === 'taza') { lathe(sc, [[0, .2], [r * .9, .2], [r, .8], [r, 4.6], [r * .9, 4.6], [r * .88, 1]], 28, DS(RD), x, 0, z); mesh(sc, G('Circle', r * .88, 24), '#5b2f16', x, 3.9, z, -PI / 2); mesh(sc, G('Torus', 1.3, .34, 8, 16, PI * 1.1), RD, x - r * .9, 2.5, z, 0, 0, PI / 2 - .1); }
      if (o.k === 'bote') { cyl(sc, r, r, 2.4, 20, LT, x, 1.2, z); cyl(sc, r * 1.02, r * 1.02, 1.2, 20, o.col ? '#19c3a6' : YL, x, 1.1, z); cyl(sc, r * 1.06, r * 1.06, .5, 20, o.col ? '#19c3a6' : YL, x, 2.6, z); }
      if (o.k === 'regla') { const t = tex(1024, 100, (c, a, b) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, a, b); c.fillStyle = '#1b2350'; c.font = font(34); c.textAlign = 'center'; for (let i = 0; i <= 100; i++) c.fillRect(12 + i * 10, 0, 2, i % 10 ? i % 5 ? 20 : 32 : 46); for (let i = 1; i < 10; i++) c.fillText(i, 12 + i * 100, 84); }); box(sc, w, 1, h, [M(YL), M(YL), new T.MeshPhongMaterial({ map: t }), M(YL), M(YL), M(YL)], x, .5, z); }
      if (o.k === 'lapiz') { const g = grp(sc, x, .9, z); cyl(g, .9, .9, w - 5, 6, '#19a58e', -.6, 0, 0, 0, 0, PI / 2); cyl(g, .92, .92, 1.2, 12, MT, -w / 2 + 1.4, 0, 0, 0, 0, PI / 2); cyl(g, .85, .85, 1, 12, '#ff8fa8', -w / 2 + .5, 0, 0, 0, 0, PI / 2); cyl(g, .26, .9, 2.4, 6, '#f0c795', w / 2 - 1.9, 0, 0, 0, 0, -PI / 2); mesh(g, G('Cone', .27, .8, 6), DK, w / 2 - .4, 0, 0, 0, 0, -PI / 2); }
      if (o.k === 'goma') { box(sc, w, 1.9, h * .42, '#ffffff', x, .95, z - h * .29); box(sc, w * 1.04, 2, h * .6, '#ff8fa8', x, 1, z + h * .2); }
      if (o.k === 'caja') { const t = tex(512, 300, (c, a, b) => { c.fillStyle = RD; c.fillRect(0, 0, a, b); c.fillStyle = YL; c.beginPath(); c.moveTo(0, b); c.lineTo(a * .62, 0); c.lineTo(a, 0); c.lineTo(a, b); c.fill(); c.fillStyle = '#fff'; c.font = '400 58px "Dela Gothic One", Impact, sans-serif'; c.fillText('KIT', 26, 78); c.fillStyle = '#1b2350'; c.font = font(30); c.fillText('Robot 1:20', a - 190, b - 28); c.fillRect(290, 90, 110, 90); c.fillRect(320, 50, 50, 34); c.fillRect(270, 190, 50, 40); c.fillRect(370, 190, 50, 40); }); box(sc, w, 2.8, h, [M('#d63a1f'), M('#d63a1f'), new T.MeshPhongMaterial({ map: t }), M('#d63a1f'), M('#d63a1f'), M('#d63a1f')], x, 1.4, z); }
    }
    for (const [x, z, a, c] of [[-60, -22, .3, LT], [60, 18, 1.4, YL], [-12, -45, .1, '#ff8fc0'], [34, 44, -.2, LT], [-58, 26, .8, '#19c3a6']]) sprue(sc, x, z, a, c);
    return sc;
  }
  function sprue(sc, x, z, a, c) { const g = grp(sc, x, .1, z); g.rotation.y = a; for (const q of [-4.5, 4.5]) { cyl(g, .22, .22, 16, 6, c, 0, 0, q, 0, 0, PI / 2); } for (const q of [-8, 0, 8]) cyl(g, .22, .22, 9, 6, c, q, 0, 0, PI / 2); box(g, 2.2, .4, 1.6, c, -5, 0, -2.4); cyl(g, 1, 1, .4, 12, c, -3.6, 0, 1.9); cyl(g, 1, 1, .4, 12, c, -6.1, 0, 1.9); box(g, 3.4, .4, .6, c, 4, 0, -2); mesh(g, G('Torus', .9, .25, 6, 12), c, 3, 0, 1.8, PI / 2); box(g, 1.2, .4, 1.8, c, 5.6, 0, 1.6); }

  /* ---------- Efectos ---------- */
  const NP = 520; let pm, pn = 0; const P = [], beams = [], rings = [], pj = new Map(), sm = [], dm = new Map(), wm = new Map(), em = new Map(), bots = new Map(), dummy = new T.Object3D(), tc = new T.Color();
  const puff = (x, y, z, n, c, sp, l = .6, s = .3, up = 6) => { n = Math.ceil(n * LV[lv][2]); for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = Math.random() * sp; P[pn = (pn + 1) % NP] = { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * up, l, m: l, s: s * (.5 + Math.random()), c: Array.isArray(c) ? c[i % c.length] : c }; } };
  function ring(x, z, r, c, t = .4) { let o = rings.find(q => q.l <= 0); if (!o) { o = { m: new T.Mesh(G('Ring', .86, 1, 40), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })) }; o.m.rotation.x = -PI / 2; arena.add(o.m); rings.push(o); } o.m.material.color.set(c); o.m.position.set(x, .25, z); Object.assign(o, { l: t, t, r }); }
  function beam(x, z, x2, z2, c, t = .1, y = 1.7, w = .1, zig) { const n = zig ? 5 : 1; let px = x, pz = z; for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? 1.1 : 0, qx = x + (x2 - x) * k + (Math.random() - .5) * j, qz = z + (z2 - z) * k + (Math.random() - .5) * j; let o = beams.find(q => q.l <= 0); if (!o) { o = { m: new T.Mesh(G('Box', 1, 1, 1), new T.MeshBasicMaterial()) }; arena.add(o.m); beams.push(o); } const l = Math.hypot(qx - px, qz - pz); o.m.material.color.set(c); o.m.position.set((px + qx) / 2, y, (pz + qz) / 2); o.m.rotation.y = -Math.atan2(qz - pz, qx - px); o.m.scale.set(l, w, w); o.l = t; px = qx; pz = qz; } }
  const PK = [
    () => { const g = new T.Group(); box(g, .8, .16, .16, M('#fff2b0', { emissive: '#d98f00' })); return g; }, () => { const g = new T.Group(); mesh(g, G('Sphere', .14, 6, 5), M('#fff2b0', { emissive: '#d98f00' })); return g; },
    () => { const g = new T.Group(); box(g, 2.6, .16, .16, M('#e8fdff', { emissive: '#34c4e8' })); return g; }, () => { const g = new T.Group(); mesh(g, G('Sphere', .42, 8, 7), DK); return g; },
    () => { const g = new T.Group(); cyl(g, .15, .15, .7, 7, LT, 0, 0, 0, 0, 0, PI / 2); mesh(g, G('Cone', .15, .32, 7), RD, .5, 0, 0, 0, 0, -PI / 2); return g; },
    () => { const g = new T.Group(); mesh(g, G('Torus', .4, .14, 6, 10, PI), RD, 0, 0, 0, PI / 2, 0, PI / 2); box(g, .3, .28, .28, LT, .1, 0, .4); box(g, .3, .28, .28, LT, .1, 0, -.4); return g; },
    () => { const g = new T.Group(); mesh(g, G('Octahedron', .42), M('#ff5cf0', { emissive: '#a3108f' })); return g; }];
  const pool = PK.map(() => []);
  const COLF = ['#7df0ff', '#fff27a', '#a8622c', RD, '#c9f0ff', '#ffb02e', '#8f6bff', YL, '#19c3a6', '#ff5cf0'];

  function onFx(f, w) {
    const x = X(f.x), z = Z(f.y), K = S.FX;
    if (f.k === K.HIT) puff(x, 1.5, z, f.p === 7 ? 14 : 5, f.p === 6 ? '#ff5cf0' : ['#fff2b0', '#ffb02e'], 9, .3, .22, 5);
    if (f.k === K.BOOM) { const r = f.p * U; puff(x, 1, z, f.q ? 44 : 26, ['#ffd34a', '#ff7a2b', '#5a5560', '#f1ede2'], r * 2.6, .75, .55, 11); ring(x, z, r, '#fff2b0', .35); if (f.p > 0) shake = Math.min(1, shake + (f.q ? .5 : .22)); }
    if (f.k === K.ARC) beam(x, z, X(f.r), Z(f.s), '#d9f7ff', .07, 1.7, .11, true);
    if (f.k === K.CHAIN) beam(x, z, X(f.r), Z(f.s), '#c4ccd8', .09, 1.4, .13);
    if (f.k === K.WARP) { puff(x, 1.4, z, 20, '#19e0bd', 6, .5, .3); puff(X(f.r), 1.4, Z(f.s), 20, '#19e0bd', 6, .5, .3); ring(X(f.r), Z(f.s), 3, '#19e0bd'); }
    if (f.k === K.CAST) ring(x, z, 2.6, COLF[f.q] || '#fff', .3);
    if (f.k === K.STUN) puff(x, 3, z, 7, YL, 4, .6, .25, 4);
    if (f.k === K.CONTRA) { for (const n of [f.p, f.q]) { const b = w.bots.find(b => b.n === n); if (b) { const bx = X(b.rx ?? b.x), bz = Z(b.ry ?? b.y); ring(bx, bz, n === f.p ? 5.5 : 4, n === f.p ? YL : RD, .6); puff(bx, 2, bz, 26, n === f.p ? [YL, '#fff'] : [RD, DK], 12, .7, .32, 9); } } const a = w.bots.find(b => b.n === f.p), b = w.bots.find(b => b.n === f.q); if (a && b) beam(X(b.rx ?? b.x), Z(b.ry ?? b.y), X(a.rx ?? a.x), Z(a.ry ?? a.y), YL, .35, 2.4, .22); shake = Math.min(1, shake + .3); }
    if (f.k === K.PICK) puff(x, 1, z, 4, YL, 3, .3, .16, 5);
    if (f.k === K.LVL) { ring(x, z, 4, YL, .7); puff(x, 1, z, 18, [YL, '#fff'], 4, .9, .22, 12); }
  }

  const stateMesh = () => {
    const g = new T.Group(), tr = (c, o, x = {}) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, ...x }), q = {};
    q.mir = new T.Mesh(G('Icosahedron', 2.3, 1), new T.MeshPhongMaterial({ color: '#bff6ff', transparent: true, opacity: .42, shininess: 120, specular: '#fff', flatShading: true, depthWrite: false })); q.mir.position.y = 1.5;
    q.root = new T.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; mesh(q.root, G('Cone', .28, 1.3, 5), '#a8622c', Math.cos(a) * 1.9, .5, Math.sin(a) * 1.9, 0, 0, PI); } q.root.add(Object.assign(new T.Mesh(G('Ring', 1.6, 2.3, 6), tr('#ffb02e', .7, { side: 2 })), {})); q.root.children[6].rotation.x = -PI / 2; q.root.children[6].position.y = .2;
    q.up = new T.Mesh(G('Cone', .8, 3, 8, 1, true), tr('#ff5cf0', .45, { side: 2 })); q.up.position.y = 4.4; q.up.rotation.x = PI;
    q.rw = new T.Mesh(G('Torus', 2, .12, 5, 20), tr('#19e0bd', .95)); q.rw.position.y = 1.4;
    q.emp = new T.Mesh(G('Sphere', 1, 12, 9), tr('#fff27a', .6)); q.emp.position.y = 1.4;
    q.jam = new T.Group(); for (let i = 0; i < 7; i++) q.jam.add(new T.Mesh(G('Box', .35, .35, .35), tr('#ff5cf0', .95)));
    q.stun = new T.Group(); for (let i = 0; i < 3; i++) mesh(q.stun, G('Octahedron', .28), M(YL, { emissive: '#8a5c00' }), Math.cos(i * 2.1) * 1.1, 0, Math.sin(i * 2.1) * 1.1); q.stun.position.y = 3.6;
    q.sil = new T.Mesh(G('Torus', 1.3, .09, 4, 6), tr('#5a5560', .9)); q.sil.rotation.x = PI / 2; q.sil.position.y = 2.9;
    q.ghost = new T.Mesh(G('Icosahedron', 1.7, 1), tr('#ffffff', .5, { wireframe: true })); q.ghost.position.y = 1.4;
    q.dash = new T.Mesh(G('Cone', 1.6, 3.4, 10, 1, true), tr(YL, .55, { side: 2 })); q.dash.position.y = 1.2; q.dash.rotation.z = -PI / 2;
    q.me = new T.Mesh(G('Ring', 1.75, 2, 28), tr('#ffffff', .85, { side: 2 })); q.me.rotation.x = -PI / 2; q.me.position.y = .06;
    q.blob = new T.Mesh(G('Circle', 1.7, 18), tr('#0b1a55', .38)); q.blob.rotation.x = -PI / 2; q.blob.position.y = .04;
    for (const k in q) { q[k].visible = false; g.add(q[k]); } g.userData = q; return g;
  };

  function sync(map, list, key, make) { const seen = new Set(); for (const o of list) { const k = key(o); seen.add(k); let m = map.get(k); if (!m) { m = make(o); map.set(k, m); arena.add(m); } m.userData.o = o; } for (const [k, m] of map) if (!seen.has(k)) { arena.remove(m); map.delete(k); m.userData.free?.(); } }

  const keys = new WeakMap(), keyOf = b => { let k = keys.get(b); if (!k) keys.set(b, k = JSON.stringify(b)); return k; };
  function drawArena(w, me, dt, aim) {
    clock += dt; const mine = w.bots.find(b => b.n === me);
    const seen = new Set();
    for (const b of w.bots) {
      if (!b.b) continue; seen.add(b.n); let q = bots.get(b.n); const key = keyOf(b.b); if (q && q.r.userData.key !== key) { arena.remove(q.r, q.s); q = null; }
      if (!q) { q = { r: robot(b.b), s: stateMesh(), ba: 0 }; arena.add(q.r, q.s); bots.set(b.n, q); }
      const x = X(b.rx), z = Z(b.ry), sp = Math.hypot(b.vx, b.vy), s = q.s.userData, inv = b.inv > 0; q.r.visible = !(b.dead > 0) && !inv; q.s.visible = !(b.dead > 0);
      q.r.position.set(x, 0, z); q.s.position.set(x, 0, z); if (sp > 25) q.ba += S.angd(q.ba, Math.atan2(b.vy, b.vx)) * Math.min(1, dt * 10);
      q.r.userData.base.rotation.y = -q.ba; q.r.userData.top.rotation.y = -b.ra; animate(q.r, dt, sp, b.fire > 0); q.r.rotation.z = b.stun > 0 ? Math.sin(clock * 30) * .06 : 0;
      for (const k of ['mir', 'root', 'up', 'rw', 'emp', 'jam', 'stun', 'sil', 'dash']) s[k].visible = b[k] > 0 && (!inv || b.n === me); s.me.visible = b.n === me; s.blob.visible = !LV[lv][1] && !inv; s.ghost.visible = inv && b.n === me;
      s.mir.rotation.y += dt * 2; s.rw.rotation.set(clock * 5, clock * 7, 0); s.emp.scale.setScalar(1 + (clock * 6 % 1) * 1.3); s.stun.rotation.y += dt * 6; s.sil.rotation.z += dt * 3; s.dash.rotation.y = -Math.atan2(b.vy, b.vx); s.ghost.rotation.y += dt * 2; if (b.jam > 0) for (const c of s.jam.children) c.position.set(Math.random() * 3 - 1.5, Math.random() * 3 + .3, Math.random() * 3 - 1.5);
      if (b.fire > 0 && b.b.a === 4 && !(b.jam > 0) && !(b.dead > 0)) for (let i = 0; i < 3; i++) { const a = b.ra + (Math.random() - .5) * .5, v = 14 + Math.random() * 10; P[pn = (pn + 1) % NP] = { x: x + Math.cos(a) * 1.7, y: 1.6, z: z + Math.sin(a) * 1.7, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.5, l: .42, m: .42, s: .6, c: ['#ffd34a', '#ff7a2b', '#ff4a2b'][i], g: 0 }; }
      if (b.burn > 0 && Math.random() < .4) puff(x, 2, z, 1, '#ff7a2b', 2, .4, .4, 6);
    }
    for (const [n, q] of bots) if (!seen.has(n)) { arena.remove(q.r, q.s); bots.delete(n); }
    sync(pj, w.proj, p => p.i + '.' + p.k, p => { const m = pool[p.k].pop() || PK[p.k](); m.userData.free = () => pool[p.k].push(m); return m; });
    for (const m of pj.values()) { const p = m.userData.o; let y = 1.6; if (p.k === 3) { const k = S.clamp(1 - p.life / .75, 0, 1); y = 1.6 + Math.sin(k * PI) * 7 - k * 1.2; } if (p.k === 6) y += Math.sin(clock * 12) * .3; m.position.set(X(p.x), y, Z(p.y)); m.rotation.y = -p.a; if (p.k === 4 && Math.random() < .7) puff(X(p.x), y, Z(p.y), 1, '#f1ede2', 1, .35, .28, 1); if (p.k === 6 && Math.random() < .5) puff(X(p.x), y, Z(p.y), 1, '#ff5cf0', 1, .3, .2, 1); if (p.k === 5) { const o = w.bots.find(b => b.n === p.o); if (o) beam(X(o.rx), Z(o.ry), X(p.x), Z(p.y), '#c4ccd8', .02, 1.5, .12); } }
    sync(dm, w.dec, d => d.o, d => { const o = w.bots.find(b => b.n === d.o), g = new T.Group(), r = robot(o && o.b ? o.b : S.cleanBuild()); g.add(r); g.userData.r = r; return g; });
    for (const m of dm.values()) { const d = m.userData.o, r = m.userData.r; m.position.set(X(d.x), 0, Z(d.y)); r.userData.top.rotation.y = r.userData.base.rotation.y = -d.a; m.visible = !(d.o === me && Math.sin(clock * 24) > .3); }
    sync(wm, w.wells, q => q.o + '.' + Math.round(q.x), () => { const g = new T.Group(); g.add(new T.Mesh(G('Circle', 1.4, 24), new T.MeshBasicMaterial({ color: '#0d0b2b' }))); for (let i = 1; i < 6; i++) { const m = new T.Mesh(G('Ring', i * 1.9 - .25, i * 1.9, 30, 1, 0, 4.6), new T.MeshBasicMaterial({ color: ['#c9b8ff', '#8f6bff', '#6a45ec'][i % 3], transparent: true, opacity: 1 - i * .14, side: 2, depthWrite: false })); m.position.z = .02 * i; g.add(m); } g.rotation.x = -PI / 2; return g; });
    for (const m of wm.values()) { const q = m.userData.o; m.position.set(X(q.x), .12, Z(q.y)); m.children.forEach((c, i) => { c.rotation.z += dt * (8 - i); }); m.scale.setScalar(Math.min(1, q.t * 3)); if (Math.random() < .6) { const a = Math.random() * 7; P[pn = (pn + 1) % NP] = { x: X(q.x) + Math.cos(a) * 9, y: .6, z: Z(q.y) + Math.sin(a) * 9, vx: -Math.cos(a) * 18, vz: -Math.sin(a) * 18, vy: 0, l: .5, m: .5, s: .25, c: '#c9b8ff', g: 0 }; } }
    sync(em, w.rings, r => r.o, () => { const m = new T.Mesh(G('Torus', 1, .05, 5, 44), new T.MeshBasicMaterial({ color: '#fff27a' })); m.rotation.x = PI / 2; return m; });
    for (const m of em.values()) { const r = m.userData.o; m.position.set(X(r.x), 1, Z(r.y)); m.scale.set(r.r * U, r.r * U, 9); }
    while (sm.length < w.scrap.length) { const g = new T.Group(); cyl(g, .42, .42, .26, 6, YL); cyl(g, .2, .2, .28, 8, DK); arena.add(g); sm.push(g); }
    sm.forEach((m, i) => { const q = w.scrap[i]; m.visible = !!q; if (q) { m.position.set(X(q.x), .55 + Math.sin(clock * 3 + i) * .12, Z(q.y)); m.rotation.set(.5, clock * 2 + i, 0); m.scale.setScalar(q.v > 1 ? 1.9 : 1); } });
    let live = 0; for (let i = 0; i < NP; i++) { const p = P[i]; if (!p || p.l <= 0) continue; p.l -= dt; if (p.g !== 0) p.vy -= 24 * dt; p.x += p.vx * dt; p.y = Math.max(.1, p.y + p.vy * dt); p.z += p.vz * dt; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.l * 9, p.l * 7, 0); dummy.scale.setScalar(p.s * Math.max(0, p.l / p.m)); dummy.updateMatrix(); pm.setMatrixAt(live, dummy.matrix); pm.setColorAt(live, tc.set(p.c)); live++; }
    pm.count = live; pm.visible = live > 0; if (live) { pm.instanceMatrix.updateRange.count = live * 16; pm.instanceColor.updateRange.count = live * 3; pm.instanceMatrix.needsUpdate = pm.instanceColor.needsUpdate = true; }
    for (const o of beams) { o.l -= dt; o.m.visible = o.l > 0; } for (const o of rings) { o.l -= dt; o.m.visible = o.l > 0; const k = 1 - Math.max(0, o.l) / o.t; o.m.scale.setScalar(o.r * (.3 + .7 * k) + .01); o.m.material.opacity = 1 - k; }
    const asp = GW / GH, far = asp < .8 ? 1.35 : asp < 1.2 ? 1.12 : 1; let cx = 0, cz = 0; if (mine && isFinite(mine.rx)) { cx = X(mine.rx); cz = Z(mine.ry); if (aim && !(mine.dead > 0)) { cx += Math.cos(aim.a) * Math.min(aim.d, 400) * U * .16; cz += Math.sin(aim.a) * Math.min(aim.d, 400) * U * .16; } }
    cx = S.clamp(cx, -40, 40); cz = S.clamp(cz, -27, 29); drawArena.x = (drawArena.x ?? cx) + (cx - (drawArena.x ?? cx)) * Math.min(1, dt * 7); drawArena.z = (drawArena.z ?? cz) + (cz - (drawArena.z ?? cz)) * Math.min(1, dt * 7);
    shake = Math.max(0, shake - dt * 2.4); const k = calm ? 0 : shake * shake * 1.1, jx = (Math.random() - .5) * k, jz = (Math.random() - .5) * k; cam.clearViewOffset(); cam.fov = 38; cam.position.set(drawArena.x + jx, 33 * far, drawArena.z + 21 * far + jz); cam.lookAt(drawArena.x + jx, 0, drawArena.z + jz); cam.updateProjectionMatrix(); gl.render(arena, cam);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let gR = null, gA = -1.15, gDrag = 0;
  /* Escuadrón: tu robot delante y los amigos detrás, en gradas, cada uno en su pedestal */
  const crowd = new Map(), SPOT = [[-4.5, -4.2, 1.1], [4.5, -4.2, 1.1], [-6.6, -9.5, 3], [6.6, -9.5, 3], [0, -9.5, 3.6], [-3.6, -14.5, 5.8], [3.6, -14.5, 5.8]];
  function others(L, dt) {
    const seen = new Set();
    for (const p of L.slice(0, 7)) {
      seen.add(p.id); const key = JSON.stringify(p.b); let q = crowd.get(p.id);
      if (!q) { // entra cayendo sobre su pedestal
        const used = [...crowd.values()].map(o => o.s), s = Math.max(0, SPOT.findIndex((_, i) => !used.includes(i))), [x, z, h] = SPOT[s], g = grp(garage, x, 0, z);
        cyl(g, 1.95, 2.15, h, 28, LT, 0, h / 2); q = { s, g, h, t: 0, ring: null, bot: null }; crowd.set(p.id, q);
      }
      if (q.col !== p.b.p) { if (q.ring) q.g.remove(q.ring); q.ring = cyl(q.g, 1.75, 1.75, .3, 28, S.COLS[p.b.p], 0, q.h + .1); q.col = p.b.p; }
      if (q.key !== key) { if (q.bot) q.g.remove(q.bot); q.bot = robot(p.b); q.g.add(q.bot); q.key = key; q.pop = 1; }
      q.p = p; q.t += dt; q.pop = Math.max(0, q.pop - dt * 4); const k = calm ? 1 : Math.min(1, q.t / .45), sq = calm ? 0 : Math.sin(q.pop * PI) * .09 + (q.t > .45 && q.t < .75 ? Math.sin((q.t - .45) / .3 * PI) * .2 : 0);
      q.g.position.y = -(1 - k) * (q.h + .4); q.bot.position.y = q.h + .25 + (1 - k * k) * 12 + (p.ok && !calm && q.t > 1 ? Math.max(0, Math.sin(clock * 5 + q.s * 1.7)) * .4 : 0); q.bot.scale.set(1 + sq, 1 - sq, 1 + sq);
      q.bot.rotation.y = -PI / 2 + q.g.position.x * .05; animate(q.bot, dt, 10, false);
    }
    for (const [k, q] of crowd) if (!seen.has(k)) { garage.remove(q.g); crowd.delete(k); }
  }
  const guests = () => [...crowd.values()].filter(q => q.t > .4).map(q => { v3.set(q.g.position.x, q.h + 4.15, q.g.position.z).project(cam); return { name: q.p.name, ok: q.p.ok, x: (v3.x + 1) / 2 * GW, y: (1 - v3.y) / 2 * GH }; });
  function drawGarage(b, dt, box, crew = null) {
    others(crew || [], dt); const n = crowd.size, far = crew ? Math.max(0, ...[...crowd.values()].map(q => q.s)) : 0;
    clock += dt; const key = JSON.stringify(b); if (!gR || gR.userData.key !== key) { if (gR) stage.remove(gR); gR = robot(b); gR.position.y = 1.02; stage.add(gR); drawGarage.pop = 1; }
    if (!gDrag && crew) gA += S.angd(gA, -PI / 2 + (calm ? 0 : Math.sin(clock * .8) * .22)) * Math.min(1, dt * 3); else if (!gDrag && !calm) gA += dt * .22; drawGarage.pop = Math.max(0, (drawGarage.pop || 0) - dt * 4); const p = 1 + Math.sin(drawGarage.pop * PI) * .09; gR.scale.set(p, 2 - p, p); stage.rotation.y = gA; animate(gR, dt, 26, false);
    // centra el robot en el hueco que deja el panel
    const asp = box.w / box.h, [hw, up] = !n ? [3.3, 0] : far < 2 ? [6.6, .5] : far < 5 ? [8, 1.5] : [8, 2.4], ease = Math.min(1, dt * 4), c = drawGarage.c ||= [1, 0];
    const want = n ? Math.max(1.15 + up * .16, hw / asp / (n > 2 ? 5 : 4.3)) : Math.max(1, .95 / asp); c[0] += (want - c[0]) * ease; c[1] += (up - c[1]) * ease;
    cam.fov = 30; cam.position.set(0, 5.6 * c[0] + c[1] * .8, 13.5 * c[0]); cam.lookAt(0, 2.1 + c[1], 0); const k = GH / box.h; cam.setViewOffset(GW, GH, GW / 2 - (box.x + box.w / 2), GH / 2 - (box.y + box.h / 2), GW, GH); cam.fov = 2 * Math.atan(Math.tan(15 * PI / 180) * k) * 180 / PI; cam.updateProjectionMatrix(); gl.render(garage, cam);
  }

  function init(cv, first = 3) {
    lv = first;
    gl = new T.WebGLRenderer({ canvas: cv, antialias: first > 1, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.outputEncoding = T.LinearEncoding; cam = new T.PerspectiveCamera(38, 1, 1, 400);
    arena = new T.Scene(); arena.background = new T.Color('#c98d52'); lights(arena, 62); table(arena, 100, 70); still(bake(props(grp(arena)), new Set()));
    pm = new T.InstancedMesh(G('Box', 1, 1, 1), new T.MeshBasicMaterial(), NP); pm.frustumCulled = false; for (let i = 0; i < NP; i++) pm.setColorAt(i, tc.set('#fff')); arena.add(pm);
    garage = new T.Scene(); garage.background = new T.Color('#f3c890'); garage.fog = new T.Fog('#f3c890', 26, 74); lights(garage, 26); table(garage, 60, 40, true); stage = grp(garage); cyl(stage, 2.9, 3.1, .7, 36, LT, 0, .35); cyl(stage, 2.6, 2.6, .34, 36, YL, 0, .85); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; cyl(stage, .1, .1, .1, 6, DK, Math.cos(a) * 2.75, .74, Math.sin(a) * 2.75); }
    sprue(garage, -13, -7, .5, YL); sprue(garage, 12, -10, -.4, RD); sprue(garage, -2, -19, .1, '#19c3a6'); const pc = grp(garage, -8, .7, 4.5); pc.rotation.y = .7; cyl(pc, .6, .6, 9, 6, '#19a58e', 0, 0, 0, 0, 0, PI / 2); cyl(pc, .15, .6, 1.6, 6, '#f0c795', 5.3, 0, 0, 0, 0, -PI / 2); for (const [x, z] of [[6, 3.4], [7.4, 2], [5, 5.2]]) { cyl(garage, .55, .55, .35, 6, MT, x, .2, z); cyl(garage, .27, .27, .37, 10, DK, x, .2, z); }
    let px = 0; cv.addEventListener('pointerdown', e => { gDrag = 1; px = e.clientX; }); addEventListener('pointermove', e => { if (gDrag) { gA += (e.clientX - px) * .01; px = e.clientX; } }); addEventListener('pointerup', () => { gDrag = 0; });
  }
  const level = n => { lv = n; for (const l of suns) l.castShadow = LV[n][1]; };
  function size(w, h) { GW = w; GH = h; const d = devicePixelRatio || 1; gl.setPixelRatio(lv ? Math.min(d, LV[lv][0]) : Math.min(d, 1) * LV[0][0]); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const v3 = new T.Vector3(), ray = new T.Raycaster(), pl = new T.Plane(new T.Vector3(0, 1, 0), -1.4), hit = new T.Vector3();
  const project = (x, y, h) => { v3.set(X(x), h, Z(y)).project(cam); return [(v3.x + 1) / 2 * GW, (1 - v3.y) / 2 * GH]; };
  const ground = (sx, sy) => { ray.setFromCamera({ x: sx / GW * 2 - 1, y: 1 - sy / GH * 2 }, cam); return ray.ray.intersectPlane(pl, hit) ? { x: hit.x / U + S.W / 2, y: hit.z / U + S.H / 2 } : null; };
  const clear = () => { for (const q of bots.values()) arena.remove(q.r, q.s); bots.clear(); for (const p of P) if (p) p.l = 0; drawArena.x = drawArena.z = undefined; };
  return { init, size, guests, drawArena, drawGarage, onFx, project, ground, clear, level };
})();
