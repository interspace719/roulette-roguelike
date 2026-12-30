/* 룰렛 판 그리기. 절반 크기로 그린 뒤 도트처럼 키운다. 칸 폭과 색은 상태에서 바로 읽으므로 강화를 바르면 판이 그 자리에서 바뀐다. */
{
  const cv = document.getElementById('cv'), g = cv.getContext('2d'), TAU = Math.PI * 2, TOP = -Math.PI / 2; let PX = 2; // 도트 크기. 폰처럼 원판이 작으면 1
  const W = { S: null, rot: 0, idle: true, ball: null, more: [], landed: [], glow: new Set(), pick: new Set(), picking: false, zoomTo: 1, party: 0, kick: 0, heat: 0, fx: null, rim: null, onTick: null, skip: null };
  let dw = {}, w = 0, h = 0, Z = 1, cx = 0, cy = 0, zoom = 1, last = 0, anim = null, tickAt = -1;
  const INK = '#12191c', COL = { red: '#f4483f', black: '#26353c', green: '#1f9a5a' }, HI = { red: '#ff7a66', black: '#3d525b', green: '#4fd08c' };

  const arcs = () => { let a = 0; const l = W.S.wheel, sum = l.reduce((s, p) => s + (dw[p.id] || .02), 0); return l.map(p => { const o = { p, a, b: a + (dw[p.id] || .02) / sum * TAU }; a = o.b; return o; }); };
  const snap = () => { for (const p of W.S.wheel) dw[p.id] = R.width(W.S, p); };
  const find = id => arcs().find(o => o.p.id === id), mid = id => { const o = find(id); return (o.a + o.b) / 2; };
  const mod = x => ((x % TAU) + TAU) % TAU;
  const under = abs => { const r = mod(abs - W.rot); return arcs().find(o => r < o.b) || arcs()[0]; };
  const run = (dur, fn, skip) => new Promise(done => { const end = () => { clearTimeout(timer); fn(1); anim = null; W.skip = null; done(); }, timer = setTimeout(end, dur); anim = { t0: performance.now(), dur, fn }; if (skip) W.skip = end; });

  // ids의 공을 한꺼번에 던진다. 첫 공은 판과 반대로 돌다가 맨 위에서 멈춘다. 결과 칸은 이미 정해져 있고, 여기서는 보여 주기만 한다
  function throwBall(ids, dur, tease) {
    const id = ids[0]; snap(); W.idle = false; const o = find(id), c = mid(id), r0 = W.rot, end = r0 + TAU + mod(TOP - c - r0), side = tease ? tease * ((o.b - o.a) * .5 + .12) : 0; W.ball = { a: 0, r: 1 };
    return run(dur, t => {
      const e = 1 - (1 - t) ** 3, k = t > .84 ? Math.min(1, (t - .84) / .13) : 0; W.rot = r0 + (end - r0) * e; let r = .945;
      if (t > .5) { const u = Math.min(1, (t - .5) / .34); r = .72 + .22 * Math.abs(Math.cos(u * Math.PI * 2.5)) * (1 - u); }
      r += Math.sin(k * Math.PI) * (side ? .1 : .025); W.ball = { a: TOP + TAU * 4 * (1 - e) + side * (1 - k), r }; W.more = ids.slice(1).map((x, i) => ({ a: mid(x) + end + TAU * (4 - .5 * (i + 1)) * (1 - e), r: r - .06 * ids.slice(0, i + 1).filter(y => y === x).length }));
      const at = under(W.ball.a).p.id; if (at !== tickAt) { tickAt = at; if (t < .97 && W.onTick) W.onTick(t); }
    }, true);
  }
  function hop(id) { const c = mid(id), r0 = W.rot, d = mod(TOP - c - r0 + Math.PI) - Math.PI; return run(260, t => { const e = 1 - (1 - t) ** 2; W.rot = r0 + d * e; W.ball = { a: TOP - d * (1 - e), r: .72 + Math.sin(t * Math.PI) * .13 }; }); }

  const sector = (a, b, r0, r1) => { g.beginPath(); g.arc(0, 0, Z * r1, a, b); g.arc(0, 0, Z * r0, b, a, true); g.closePath(); }, fill = c => { g.fillStyle = c; g.fill(); }, dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(c); };
  // 겉면은 색 띠와 무늬로 보여 준다
  const BAND = { silver: ['#9fb0b8', '#ffffff', '#9fb0b8'], gold: ['#d98a12', '#ffe680', '#d98a12'], holo: ['#ff86dc', '#ff86dc'], aurora: ['#10214f', '#10214f'], glaze: ['#0f94a4', '#9ffff6', '#0f94a4'], ring: ['#b9793c', '#e0a566', '#b9793c'], ink: ['#6a35a8', '#6a35a8'], spring: ['#ffc53a', '#ffc53a'] }, BOW = ['#f4483f', '#f58a1f', '#f7dc3e', '#36b37e', '#1593ea', '#9a4bd8'];
  function coat({ p, a, b }, kind = p.coat, r1 = .62) {
    const at = (f, r) => [Math.cos(a + (b - a) * f) * Z * r, Math.sin(a + (b - a) * f) * Z * r]; if (kind === 'rainbow') {
      // 무지개가 안에서 밖으로 흐르고, 흰 빛이 비스듬히 훑고 지나간다
      const now = performance.now(), v = now / 2600 % 1, m = (a + b) / 2, q = g.createRadialGradient(0, 0, Z * .46, 0, 0, Z * .9), hue = x => { const i = mod(x * TAU) / TAU * 6; return `color-mix(in srgb, ${BOW[(i | 0) % 6]}, ${BOW[((i | 0) + 1) % 6]} ${(i % 1 * 100).toFixed(1)}%)`; };
      for (let i = 0; i <= 18; i++) q.addColorStop(i / 18, hue(i / 18 - v)); sector(a, b, .46, .9); fill(q);
      const c = (now / 1700 % 1 * 1.8 - .4) * .44 + .46, s = g.createLinearGradient(Math.cos(m - .5) * Z * (c - .07), Math.sin(m - .5) * Z * (c - .07), Math.cos(m - .5) * Z * (c + .07), Math.sin(m - .5) * Z * (c + .07)); s.addColorStop(0, '#fff0'); s.addColorStop(.5, '#fffc'); s.addColorStop(1, '#fff0'); fill(s); return;
    }
    const cs = BAND[kind], q = g.createLinearGradient(...at(0, .55), ...at(1, .55)); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); sector(a, b, .46, r1); fill(q);
    if (kind === 'ring') { g.strokeStyle = '#6b3d14'; g.lineWidth = 1; for (const r of [.5, .54, .58]) { g.beginPath(); g.arc(0, 0, Z * r, a, b); g.stroke(); } }
    // 홀로는 분홍 바탕에 흰 별, 오로라는 밤하늘에 초록 빛줄기. 무지개와도 헷갈리지 않게 색과 무늬를 모두 다르게 둔다
    if (kind === 'holo') { const [x, y] = at(.5, .54), n = Math.min(Z * .075, (b - a) * Z * .24); g.beginPath(); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + (a + b) / 2, d = i % 2 ? n * .36 : n; g.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d); } g.closePath(); fill('#fff'); }
    if (kind === 'aurora') for (const [f, r] of [[.2, .56], [.5, .61], [.8, .53]]) { g.beginPath(); g.moveTo(...at(f, .47)); g.lineTo(...at(f, r)); g.strokeStyle = '#38f0a0'; g.lineWidth = Math.max(1, (b - a) * Z * .09); g.stroke(); }
    if (kind === 'ink') for (let i = 0; i < 5; i++) dot(...at((i + .5) / 5, .54 + .035 * Math.sin(i * 4)), Z * (.014 + .01 * (i % 2)), '#1a0a2c');
    if (kind === 'spring') { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(...at((i + .4) / 8.8, i % 2 ? .59 : .5)); g.strokeStyle = INK; g.lineWidth = Math.max(1, Z * .016); g.stroke(); }
  }
  // 맞은 칸: 재질이 칸 전체로 차올랐다가 가라앉는다. 유약은 깨져도 이 동안은 남아 보인다
  const FX_MS = 650;
  function flash(o, now) {
    const f = W.fx, i = f ? f.ids.indexOf(o.p.id) : -1, t = i < 0 ? -1 : (now - f.t0 - (i ? 130 : 0)) / FX_MS; if (t < 0 || t > 1) return false;
    const { a, b } = o, k = Math.min(1, t * 6) * (1 - Math.max(0, t - .5) * 2); if (f.coat) coat(o, f.coat, .62 + .28 * k);
    if (f.coat === 'silver' || f.coat === 'rainbow') { const c = a + (b - a) * Math.min(1, t * 2.2), d = (b - a) * .16; if (t < .45) { sector(Math.max(a, c - d), Math.min(b, c + d), .46, .9); fill('#fffd'); } }
    else if (t < .3) { sector(a, b, .46, .9); g.globalAlpha = 1 - t / .3; fill('#fff'); g.globalAlpha = 1; }
    return true;
  }
  function drawBall(a, r) { const x = Math.cos(a) * Z * r, y = Math.sin(a) * Z * r, z = Z * .05; dot(x + 1, y + z * .5, z, '#0008'); dot(x, y, z * 1.18, INK); dot(x, y, z, '#fff'); dot(x + z * .15, y + z * .2, z * .72, '#d5e2e8'); dot(x - z * .2, y - z * .25, z * .5, '#fff'); }
  // 테두리 전구: 오로라가 맞으면 빛이 돌고, 연속으로 맞을수록 붉게 달아오른다
  const lamp = (i, now) => W.rim && now - W.rim < 700 ? ['#38f0a0', '#5b7cff', '#10214f'][(i + (now / 60 | 0)) % 3] : W.heat >= 6 ? '#ff5a36' : W.heat >= 3 ? '#ffb43a' : '#fffbe0';
  function draw(now) {
    requestAnimationFrame(draw); const dt = Math.min(50, now - last); last = now; if (!W.S) return;
    const bw = cv.clientWidth, bh = cv.clientHeight; PX = bh < 320 ? 1 : 2; const pw = Math.ceil(bw / PX), ph = Math.ceil(bh / PX); if (pw !== cv.width || ph !== cv.height) { cv.width = pw; cv.height = ph; }
    w = bw; h = bh; const pad = h < 320 ? 6 : 40; Z = Math.max(20, Math.min(w, h - pad) * .485 / PX); cx = w / 2; cy = (h - pad) / 2;
    for (const p of W.S.wheel) { if (dw[p.id] === undefined) dw[p.id] = .02; dw[p.id] += (R.width(W.S, p) - dw[p.id]) * Math.min(1, dt / 130); }
    if (anim) anim.fn(Math.min(1, (now - anim.t0) / anim.dur)); else if (W.idle && !W.picking) W.rot += dt * .00012;
    W.kick *= Math.exp(-dt / 110); zoom += (W.zoomTo - zoom) * Math.min(1, dt / 190); W.party = Math.max(0, W.party - dt);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph); g.translate(cx / PX, cy / PX + Math.sin(now / 900) * 1.5); const s = zoom + W.kick * .025; g.translate(0, Z * .72 * (zoom - 1)); g.scale(s, s);
    dot(0, Z * .045, Z * 1.01, '#0007'); dot(0, 0, Z, INK); dot(0, 0, Z * .985, '#c9731b'); dot(0, -Z * .012, Z * .965, '#f7a83e'); dot(0, 0, Z * .915, INK);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, on = W.party ? (i + (now / 70 | 0)) % 3 === 0 : (i + (now / 500 | 0)) % 2; dot(Math.cos(a) * Z * .95, Math.sin(a) * Z * .95, Z * .02, on ? lamp(i, now) : '#9a4d10'); }
    g.save(); g.rotate(W.rot); const L = arcs();
    for (const o of L) {
      const { p, a, b } = o; sector(a, b, .46, .9); fill(p.junk ? '#7c8b91' : COL[p.color]); if (!p.junk) { sector(a, b, .865, .9); fill(HI[p.color]); } if (p.coat) coat(o); flash(o, now);
      sector(a, b, .46, .9); g.lineWidth = Math.max(1, Z * .014); g.strokeStyle = '#fff'; g.stroke(); if (W.glow.size && !W.glow.has(p.id)) fill('#0009');
      g.save(); g.rotate((a + b) / 2); g.translate(Z * .8, 0); g.rotate(Math.PI / 2); const fs = Math.max(6, Math.min(Z * (PX < 2 ? .137 : .13), (b - a) * Z * .52)); g.font = `700 ${fs}px Galmuri11`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const tx = p.coat === 'rainbow' ? '' : p.junk ? '꽝' : p.num; // 무지개는 어디에 걸어도 맞으므로 번호를 안 적는다
      g.lineWidth = fs * .3; g.strokeStyle = '#0009'; g.strokeText(tx, 0, 0); g.fillStyle = '#fff'; g.fillText(tx, 0, 0);
      if (p.bonus) { g.font = `700 ${fs * .62}px Galmuri11`; g.strokeText(p.bonus + '%', 0, fs * .95); g.fillStyle = '#f7dc3e'; g.fillText(p.bonus + '%', 0, fs * .95); } g.restore();
    }
    for (const o of L) if (W.glow.has(o.p.id) || W.pick.has(o.p.id)) { sector(o.a, o.b, .46, .9); g.lineWidth = Z * (.032 + .014 * Math.sin(now / 80)); g.strokeStyle = '#ffd84a'; g.stroke(); }
    const seen = {}; for (const id of W.landed) { const o = L.find(o => o.p.id === id); if (!o) continue; const n = seen[id] = (seen[id] || 0) + 1; const hopping = W.fx && W.fx.coat === 'spring' && W.fx.ids[0] === id ? Math.max(0, Math.sin((now - W.fx.t0) / 300 * Math.PI)) * (now - W.fx.t0 < 300) * .16 : 0; drawBall((o.a + o.b) / 2, .72 - (n - 1) * .06 + hopping); }
    // 가운데 손잡이: 판과 함께 돈다
    dot(0, 0, Z * .46, INK); dot(0, 0, Z * .445, '#2b6b57'); dot(0, 0, Z * .4, '#23594a');
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i / 4 * TAU + .39); g.fillStyle = INK; g.fillRect(0, -Z * .034, Z * .29, Z * .068); g.fillStyle = '#f7be3e'; g.fillRect(0, -Z * .02, Z * .27, Z * .04); dot(Z * .28, 0, Z * .052, INK); dot(Z * .28, 0, Z * .037, '#ffe680'); g.restore(); }
    g.restore(); const k = 1 + W.kick * .3; dot(0, 0, Z * .125 * k, INK); dot(0, 0, Z * .105 * k, '#d98a12'); dot(0, -Z * .01, Z * .085 * k, '#f7be3e'); dot(-Z * .025, -Z * .035, Z * .03 * k, '#fff3b8');
    g.beginPath(); g.moveTo(-Z * .055, -Z * 1.03); g.lineTo(Z * .055, -Z * 1.03); g.lineTo(0, -Z * .9); g.closePath(); fill('#fff'); g.lineWidth = Z * .018; g.strokeStyle = INK; g.stroke();
    for (const b of W.more) drawBall(b.a, b.r); if (W.ball) drawBall(W.ball.a, W.ball.r);
  }
  requestAnimationFrame(draw);
  // 칸의 화면 좌표, 누른 자리의 칸
  W.at = id => { const o = find(id), b = cv.getBoundingClientRect(), a = o ? (o.a + o.b) / 2 + W.rot : 0; return [b.left + cx + Math.cos(a) * Z * PX * .7, Math.max(b.top + 34, b.top + cy + Math.sin(a) * Z * PX * .7)]; };
  W.pocketAt = (x, y) => { const b = cv.getBoundingClientRect(), dx = x - b.left - cx, dy = y - b.top - cy, d = Math.hypot(dx, dy) / Z / PX; return d < .46 || d > 1 ? null : under(Math.atan2(dy, dx)).p; };
  Object.assign(W, { throwBall, hop, snap }); window.W = W;
}
