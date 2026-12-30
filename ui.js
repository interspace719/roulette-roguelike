/* 진행과 화면. 규칙은 logic.js, 판 그림은 wheel.js. */
{
  const $ = id => document.getElementById(id), rnd = Math.random, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const big = n => { for (const [u, t] of [[1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']]) if (n >= u) { const v = n / u; return (v >= 100 ? Math.floor(v) : Math.floor(v * 10) / 10).toLocaleString('ko-KR') + t; } return Math.round(n).toLocaleString('ko-KR'); };
  const fmt = n => '$' + big(n), denName = d => d >= 1000 && d < 1e4 ? d / 1000 + '천' : big(d).replace(',', '');
  const dec = n => n >= 1000 ? big(n) : (Math.round(n * 100) / 100).toString();
  const wait = ms => new Promise(r => setTimeout(r, ms / speed));
  let S, T = null, phase = 'title', speed = 1, mute = false, music = true, dp = 0, dm = 1, target = null, offers = null, rerolled = false, swapFor = null, choose = null, rewards = [], endless = false, busyShop = false, warned = false, wanted = null, sel = 0, pend = {}, drag = null, dragged = false, auto = false, held = 0, stash = null;

  // 소리
  let ac; addEventListener('pointerdown', () => { try { ac = ac || new AudioContext(); ac.resume(); Music.start(ac); } catch (e) { } }); addEventListener('keydown', () => { try { ac = ac || new AudioContext(); ac.resume(); Music.start(ac); } catch (e) { } });
  // 효과음은 모두 리미터를 거친다. 여러 소리가 겹쳐도 찢어지지 않는다
  let out; const bus = () => { if (!out) { out = ac.createDynamicsCompressor(); out.threshold.value = -8; out.knee.value = 4; out.ratio.value = 12; out.attack.value = .002; out.release.value = .12; out.connect(ac.destination); } return out; };
  const tone = (f, d = .12, type = 'triangle', v = .12, at = 0, to = f) => { if (mute || !ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(bus()); o.start(t); o.stop(t + d); };
  const noise = (d, v, f, at = 0) => { if (mute || !ac) return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (rnd() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(bus()); s.start(ac.currentTime + at); };
  const thunk = () => { tone(150, .16, 'sine', .4, 0, 60); noise(.07, .5, 1900); tone(1250, .05, 'square', .04); };
  const boom = p => { tone(110 * p, .6, 'sine', .5, 0, 34); noise(.5, .6, 420); };
  let lastTick = 0; W.onTick = t => { const n = performance.now(); if (n - lastTick < 34) return; lastTick = n; noise(.022, .32 + t * .36, 2600 + t * 900); };
  // 칸 재질마다 다른 소리. 공이 앉는 쿵과 겹치지 않게 조금 뒤에 부른다
  const COAT_FX = {
    gold: () => { tone(1320, .4, 'triangle', .3); tone(1980, .32, 'sine', .2); tone(2640, .2, 'sine', .1, .03); noise(.04, .3, 7000); },
    silver: () => { tone(2600, .16, 'sine', .26); tone(3900, .08, 'sine', .1); },
    ring: () => { for (const at of [0, .1]) { tone(240, .06, 'triangle', .5, at, 170); noise(.03, .5, 900, at); } },
    holo: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, .16, 'triangle', .2, i * .06)),
    ink: () => { for (const at of [0, .13]) tone(420, .17, 'sine', .45, at, 110); },
    aurora: () => { tone(440, .55, 'sine', .28, 0, 880); tone(660, .55, 'triangle', .12, .05, 1320); },
    glaze: () => { tone(1800, .22, 'triangle', .26); tone(2700, .12, 'sine', .1); },
    crack: () => { noise(.28, 1.1, 5200); noise(.12, .8, 3000, .07); [3400, 4300, 2900].forEach((f, i) => tone(f, .09, 'triangle', .14, i * .05)); },
    spring: () => { [300, 420, 560].forEach((f, i) => tone(f, .1, 'square', .09, i * .07, f * 1.7)); },
    rainbow: () => [523, 587, 659, 784, 880, 1047].forEach((f, i) => tone(f, .14, 'triangle', .22, i * .05)),
  };

  // 유물 그림
  const ART = {
    lane: '<path d="M14 44 21 5h6l7 39z"/><path d="M24 10v6M24 22v6M24 34v7"/>', diet: '<path d="M11 6v11a5 5 0 0 0 10 0V6M16 6v36M34 42V6c-7 5-7 18 0 20" fill="none" stroke="#dcd5c6" stroke-width="4"/>',
    fickle: '<path d="M4 17h24V9l14 13-14 0H4zM44 31H20v8L6 28z"/>', save: '<path d="M24 4l17 6v12c0 12-9 18-17 22C16 40 7 34 7 22V10z"/><path d="M16 23l6 6 11-12" fill="none"/>',
    bare: '<path d="M13 44V28L6 19l5-3 6 7V7h5v13V4h6v16V7h5v15l1-10h5v20l-5 12z"/>', first: '<path d="M14 4h8l4 14-8 2zM34 4h-8l-4 14 8 2z"/><circle cx="24" cy="30" r="13"/><path d="M21 26l4-3v14"/>',
    last: '<rect x="4" y="11" width="40" height="24" rx="5"/><path d="M9 16h8v9H9zM20 16h8v9h-8zM31 16h8v9h-8z" fill="#17130e"/><circle cx="14" cy="37" r="5"/><circle cx="34" cy="37" r="5"/>',
    junk: '<path d="M10 14h28l-3 30H13zM7 9h34v5H7zM19 4h10v5H19z"/><path d="M18 20l1 18M24 20v18M30 20l-1 18"/>', near: '<path d="M3 24 14 12l10 12v18H3z"/><path d="M24 24l10-12 11 12v18H24z" fill="#a59c8a"/><path d="M10 42V31h7v11M31 42V31h7v11" fill="#17130e"/>',
    hand: '<path d="M10 44V29L4 20l5-3 5 7V8h5v12V5h5v15V8h5v14l1-9h4v18l-4 13z"/><path d="M39 3v14M32 10h14" stroke="#ff9d2e" stroke-width="5"/>', hot: '<path d="M33 12C40 30 24 44 5 41c14-5 14-15 17-27z" fill="#d23c25"/><path d="M28 13c0-5 3-8 8-9" fill="none" stroke="#dcd5c6" stroke-width="4"/>',
    inkpot: '<path d="M17 5h14v9H17zM10 20c0-4 4-6 7-6h14c3 0 7 2 7 6v23H10z"/><path d="M14 28h20v11H14z" fill="#17130e"/>', ants: '<path d="M12 24 6 14M20 26l-3-12M28 26l3-12M12 26 6 38M20 28l-3 12M28 28l3 12M39 20l4-9" stroke="#dcd5c6" stroke-width="3"/><circle cx="11" cy="26" r="7"/><circle cx="24" cy="26" r="6"/><circle cx="37" cy="25" r="7"/>',
    patina: '<ellipse cx="24" cy="24" rx="17" ry="21"/><path d="M13 30c-2-16 22-20 22-4v8M19 35c-3-14 10-18 10-6v10M24 28v13" fill="none"/>', saving: '<ellipse cx="24" cy="38" rx="17" ry="6"/><ellipse cx="24" cy="29" rx="17" ry="6"/><ellipse cx="24" cy="20" rx="17" ry="6"/><ellipse cx="24" cy="11" rx="17" ry="6"/>',
    grudge: '<circle cx="24" cy="25" r="19"/><path d="M12 15l9 6M36 15l-9 6M15 36c5-6 13-6 18 0" fill="none"/><circle cx="18" cy="25" r="2"/><circle cx="30" cy="25" r="2"/>', well: '<path d="M4 17 24 3l20 14zM10 17h4v13h-4zM34 17h4v13h-4z"/><path d="M6 29h36v15H6z"/><path d="M6 36h36M18 29v7M30 29v7M24 36v8"/><path d="M20 18h8v8h-8z" fill="#17130e"/>',
    twins: '<circle cx="15" cy="26" r="13"/><circle cx="33" cy="26" r="13"/><path d="M12 21l4-2v14M30 21l4-2v14"/>', furnace: '<path d="M6 44 34 10c4-6 11 1 6 6z"/><ellipse cx="35" cy="13" rx="2" ry="4" transform="rotate(42 35 13)" fill="#17130e"/><path d="M35 12C20 2 8 10 12 20s-8 10-8 4" fill="none" stroke="#d23c25"/>',
    paddle: '<path d="M2 40 12 16h24l10 24z"/><path d="M7 28h34M18 16l-4 24M30 16l4 24"/>', wallet: '<path d="M5 14 34 5v9h8v29H5z"/><path d="M28 24h16v10H28z"/><circle cx="34" cy="29" r="2"/>',
    guest: '<path d="M10 4h28v40H10z"/><path d="M17 12h14L22 32"/><circle cx="33" cy="26" r="2" fill="#17130e"/>', ice: '<path d="M7 14 24 5l17 9v20l-17 10L7 34z" fill="#cfe6ea"/><path d="M7 14l17 9 17-9M24 23v21M12 24l5 9"/>',
    luck: '<path d="M25 24c4 8 4 14 0 21" fill="none" stroke="#dcd5c6" stroke-width="4"/><circle cx="16" cy="15" r="9"/><circle cx="33" cy="15" r="9"/><circle cx="16" cy="29" r="8"/><circle cx="33" cy="29" r="8"/>', flip: '<path d="M8 4h32L24 24zM8 44h32L24 24z"/><path d="M18 41l6-7 6 7z" fill="#17130e"/>',
    echo: '<circle cx="12" cy="24" r="8"/><path d="M25 12c7 7 7 17 0 24M33 6c10 10 10 26 0 36" fill="none" stroke="#dcd5c6" stroke-width="4"/>', seven: '<circle cx="16" cy="29" r="13"/><circle cx="33" cy="17" r="13" fill="#ff9d2e"/>',
    carry: '<path d="M3 25a21 20 0 0 1 42 0z"/><path d="M17 25a8 20 0 0 1 14 0z" fill="#d23c25"/><path d="M24 25v14a5 5 0 0 0 9 0" fill="none"/>', copy: '<path d="M6 4h24v31H6z" fill="#a59c8a"/><path d="M17 13h25v31H17z"/><circle cx="29" cy="28" r="7" fill="#17130e"/>',
    allin: '<ellipse cx="15" cy="38" rx="12" ry="5"/><ellipse cx="15" cy="31" rx="12" ry="5" fill="#d23c25"/><ellipse cx="15" cy="24" rx="12" ry="5"/><ellipse cx="34" cy="38" rx="12" ry="5" fill="#d23c25"/><ellipse cx="34" cy="31" rx="12" ry="5"/><ellipse cx="34" cy="24" rx="12" ry="5" fill="#d23c25"/><ellipse cx="34" cy="17" rx="12" ry="5"/><ellipse cx="34" cy="10" rx="12" ry="5" fill="#d23c25"/>',
    magnet: '<path d="M6 6h12v19a6 6 0 0 0 12 0V6h12v19a18 18 0 0 1-36 0z" fill="#d23c25"/><path d="M6 6h12v9H6zM30 6h12v9H30z"/>', snow: '<circle cx="24" cy="32" r="13"/><circle cx="24" cy="13" r="9"/><path d="M24 14l9 2-9 2z" fill="#ff9d2e"/><circle cx="21" cy="10" r="1.4"/><circle cx="28" cy="10" r="1.4"/>',
    trio: '<circle cx="24" cy="13" r="10"/><circle cx="13" cy="33" r="10" fill="#ff9d2e"/><circle cx="35" cy="33" r="10" fill="#d23c25"/>', prism: '<path d="M30 28l17-7v5z" fill="#d23c25"/><path d="M30 30l17-3v6z" fill="#f0b429"/><path d="M30 32l17 2v6z" fill="#2f7de0"/><path d="M20 7 38 41H2z"/>',
  };
  Object.assign(ART, { pig: '<path d="M9 18 8 7l9 5zM10 38v7h7v-6M30 39v6h7v-9" fill="#ff8fa3"/><ellipse cx="24" cy="27" rx="19" ry="14" fill="#ff8fa3"/><ellipse cx="9" cy="28" rx="6" ry="7" fill="#ffc2cc"/><path d="M21 14h12"/><circle cx="18" cy="22" r="1.5"/>', bun: '<path d="M4 24c8-16 26-15 31-3l10-9v27l-10-8C29 42 10 40 4 24z" fill="#e39a45"/><path d="M19 14c5 6 5 14 0 21M27 15c4 6 4 12 0 18" fill="none"/><circle cx="11" cy="23" r="2"/>', stair: '<path d="M3 45V34h11V24h11V14h11V5h9v40z" fill="#f7be3e"/>' });
  Object.assign(ART, {
    tint: '<circle cx="13" cy="26" r="10" fill="#d23c25"/><circle cx="35" cy="26" r="10" fill="#2f7de0"/><path d="M22 23q2-3 4 0M3 24 6 12M45 24l-3-12" fill="none"/>',
    painter: '<path d="M6 5h32v13H6z" fill="#d23c25"/><path d="M38 11h6v12H24v6" fill="none"/><path d="M20 29h8v16h-8z"/>',
    signal: '<path d="M14 3h20v42H14z"/><circle cx="24" cy="12" r="5" fill="#d23c25"/><circle cx="24" cy="24" r="5" fill="#ff9d2e"/><circle cx="24" cy="36" r="5" fill="#1f9a5a"/>',
    minor: '<circle cx="11" cy="13" r="7" fill="#17130e"/><circle cx="29" cy="11" r="7" fill="#17130e"/><circle cx="12" cy="33" r="7" fill="#17130e"/><circle cx="33" cy="32" r="12" fill="#d23c25"/>',
    spread: '<path d="M22 4c9 12 14 17 14 26a14 14 0 0 1-28 0C8 21 13 16 22 4z" fill="#d23c25"/><path d="M38 34c4 5 6 7 6 10a5 5 0 0 1-10 0c0-3 2-5 4-10z" fill="#d23c25"/><path d="M15 29a8 8 0 0 0 6 8" fill="none"/>',
    mate: '<path d="M14 15 7 45h16l1-14 1 14h16l-7-30z"/><circle cx="15" cy="11" r="8"/><circle cx="33" cy="11" r="8" fill="#ff9d2e"/>',
    chop: '<path d="M13 3h6l-3 42h-3zM29 3h6v42h-3z"/><path d="M12 14h7M29 14h6" stroke="#d23c25" stroke-width="5"/>',
    loner: '<circle cx="24" cy="12" r="9"/><path d="M11 45c0-16 4-22 13-22s13 6 13 22z"/><path d="M21 32l4-3v12" fill="none"/>',
    rabbit: '<path d="M13 22C7 8 9 2 13 3c4 0 6 8 6 17M35 22c6-14 4-20 0-19-4 0-6 8-6 17"/><circle cx="24" cy="31" r="14"/><circle cx="19" cy="29" r="1.6"/><circle cx="29" cy="29" r="1.6"/><path d="M22 35h4l-2 3z" fill="#ff8fa3"/>',
    scale: '<path d="M22 6h4v32h-4zM13 38h22v6H13z"/><path d="M6 13h36M10 13 4 28M10 13l6 15M38 13l-6 15M38 13l6 15" fill="none"/><path d="M2 28h16l-4 6H6zM30 28h16l-4 6h-8z" fill="#f7be3e"/>',
    ember: '<path d="M25 3c2 10 14 15 14 28a15 14 0 0 1-30 0c0-8 5-10 7-17 3 3 4 5 4 8 4-5 6-10 5-19z" fill="#d23c25"/><path d="M24 26c5 6 6 8 6 12a6 6 0 0 1-12 0c0-4 3-6 6-12z" fill="#ff9d2e"/>',
    domino: '<path d="M4 6h12v38H4z"/><path d="M4 25h12"/><circle cx="10" cy="15" r="1.6"/><circle cx="10" cy="34" r="1.6"/><path d="M20 12l11-4 12 32-11 4z"/><path d="M26 28l11-4"/><circle cx="28" cy="17" r="1.6"/><circle cx="35" cy="34" r="1.6"/>',
    roll: '<path d="M3 44 18 4h12l15 40z" fill="#17130e"/><path d="M24 8v6M24 20v7M24 33v9" fill="none" stroke="#f7be3e" stroke-width="4"/><path d="M4 44 19 4M44 44 29 4" fill="none" stroke="#dcd5c6" stroke-width="4"/>',
    pin: '<path d="M10 34 34 6c6-4 11 3 7 8L17 39" fill="none" stroke="#dcd5c6" stroke-width="5"/><circle cx="12" cy="37" r="7"/><path d="M31 3l13 10-6 7L26 9z" fill="#d23c25"/>',
    devote: '<path d="M24 44C8 32 3 24 4 15 6 4 19 3 24 13 29 3 42 4 44 15c1 9-4 17-20 29z" fill="#d23c25"/><path d="M12 14c1-3 3-4 5-4" fill="none" stroke="#fff"/>',
  });
  const TINT = ['#fff', '#ffe08a', '#a8ecff', '#c9f5c9', '#ffd0dc'], PIX = {};
  const icon = id => `<img class="ic" alt="" src="${PIX[id]}">`;
  const bake = id => new Promise(done => { const t = TINT[Object.keys(ART).indexOf(id) % TINT.length], i = new Image(); i.onload = () => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 40; x.drawImage(i, 0, 0, 40, 40); const d = x.getImageData(0, 0, 40, 40); for (let k = 3; k < d.data.length; k += 4) d.data[k] = d.data[k] > 120 ? 255 : 0; x.putImageData(d, 0, 0); PIX[id] = c.toDataURL(); done(); }; i.onerror = () => { PIX[id] = ''; done(); }; i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="-2 -2 52 52" fill="${t}" stroke="#12191c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${ART[id].replaceAll('#dcd5c6', t).replaceAll('#17130e', '#12191c').replaceAll('#d23c25', '#f4483f')}</svg>`); });
  const live = r => { const v = Math.round(r.x * 100) / 100; return r.id === 'bun' || r.id === 'snow' ? `지금 ×${v}` : R.RELICS[r.id].g && r.id !== 'patina' ? `지금 +${v}` : r.id === 'wallet' ? `지금 +${dec(R.walletX(S))}` : r.id === 'guest' ? `${7 - S.thrown % 7}번째 뒤` : r.id === 'spread' ? r.x >= R.FREE ? '지금 번진다' : `${R.FREE - r.x}판 뒤` : r.id === 'pin' ? S.pinned ? '이번에는 썼다' : '남아 있다' : ''; };

  // 이펙트: 맞은 자리와 유물에서만 터진다
  const kick = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  function pop(x, y, t, cls = '') { const e = document.createElement('div'); e.className = 'pop ' + cls; e.textContent = t; e.style.left = Math.max(50, Math.min(innerWidth - 50, x)) + 'px'; e.style.top = Math.max(24, y) + 'px'; document.body.append(e); e.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.3,.9)', offset: .15 }, { transform: 'scale(1)', offset: .3 }, { transform: 'translateY(-34px)', opacity: 1, offset: .75 }, { transform: 'translateY(-52px)', opacity: 0 }], 820); setTimeout(() => e.remove(), 800); }
  function burst(x, y, n, power = 1, colors = ['#1593ea', '#f7be3e', '#f4483f', '#fff'], shape = '') { if (calm) return; for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = rnd() * 6.28, v = (40 + rnd() * 150) * power, z = (5 + rnd() * 9) * Math.max(1, power * .8); e.className = 'dot ' + shape; e.style.cssText = `left:${x}px;top:${y}px;width:${z}px;height:${z}px;background:${colors[i % colors.length]}`; document.body.append(e); e.animate([{ transform: 'none' }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v - 70 * power}px)`, offset: .4, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * v * 1.3}px,${Math.sin(a) * v + 300 * power}px)`, opacity: 0 }], { duration: 650 + rnd() * 600, easing: 'ease-out' }); setTimeout(() => e.remove(), 1200); } }
  const center = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  // 폰에서는 한 화면에 다 안 들어가서, 단계마다 볼 자리로 옮긴다
  const look = top => { if (innerWidth <= 900 && innerHeight > innerWidth) scrollTo({ top: top === 'tray' ? 9999 : top ? 0 : $('stage').offsetTop - 6, behavior: 'smooth' }); };
  const say = t => { $('say').textContent = t || ''; };

  const pending = () => Object.keys(pend).reduce((a, d) => a + d * pend[d], 0), shownMoney = () => R.money(S) - pending();
  function head() {
    const g = R.goal(S), m = shownMoney(), balls = Math.max(R.left(S), 1), pays = phase === 'bet' ? R.ready(S) : m >= g; // 거는 중에는 판에 놓은 칩도 내 돈이다
    $('round').textContent = `납부 ${S.term}${endless ? '' : ' / ' + R.TERMS}`; $('perk').textContent = `일찍 내면 리셋 ${balls}`;
    $('goal').textContent = fmt(g); $('money').textContent = fmt(m); $('bar').style.width = Math.min(100, m / g * 100) + '%'; $('left').textContent = balls > 1 ? `납부까지 베팅 ${balls}번` : '이번 베팅 뒤에 납부'; $('nudges').textContent = R.nudgesLeft(S); recent();
    $('rent').className = pays ? 'ok' : balls > 1 ? balls <= 3 ? 'soon' : '' : 'hurry'; $('due').textContent = pays ? '지금 내도 된다' : `${fmt(g - m)} 모자란다`;
  }
  // 카지노 전광판처럼 최근에 나온 번호를 보여 준다. 맨 위가 방금 나온 공이다
  function recent() {
    const ids = (T ? [...T.prev, ...T.balls] : S.recent).filter(id => R.pocket(S, id)), run = ids.length ? R.streak(S, ids) : 0;
    $('recent').innerHTML = ids.slice(-16).reverse().map((id, i) => { const p = R.pocket(S, id); return `<i class="${p.coat === 'rainbow' ? 'bow' : p.junk ? 'junk' : p.color}${run > 1 && i < run ? ' run' : ''}">${p.junk ? '꽝' : p.num}</i>`; }).join('');
  }
  function relics() {
    $('relics').innerHTML = Array.from({ length: R.SLOTS }, (_, i) => { const r = S.relics[i]; if (!r) return '<div class="slot"></div>'; const d = R.RELICS[r.id], l = live(r); return `<button class="joker r-${d.r}" data-r="${r.id}">${icon(r.id)}<b>${d.n}</b><span>${d.d} ${l ? `<em>${l}</em>` : ''}</span></button>`; }).join('');
  }
  // 이번 판으로 자릿세를 채우거나 최고 기록을 넘으면 점수판에 불이 붙는다
  const calc = () => { for (const [id, t] of [['pts', fmt(dp)], ['mult', dec(dm)]]) { const e = $(id); e.textContent = t; e.classList.toggle('long', t.length > 5); e.style.fontSize = ''; const k = (e.clientWidth - 6) / e.scrollWidth; if (e.scrollWidth > e.clientWidth) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * k + 'px'; } const w = dp * dm, m = R.money(S), g = R.goal(S); $('calc').classList.toggle('fire', phase === 'spin' && w > 0 && ((m < g && m + w >= g) || (S.best > 0 && w > S.best))); };

  // 칩 통: 단위마다 한 줄로 쌓인다. 날아오는 중인 칩(pend)은 도착해야 보인다
  const COLOR = ['#e4ebee', '#f4483f', '#36b37e', '#3a4a52', '#9a4bd8', '#f7be3e', '#1593ea', '#f58a1f'], colorOf = d => COLOR[R.DENS.indexOf(+d) % COLOR.length], darkText = d => ['#e4ebee', '#f7be3e'].includes(colorOf(d));
  const face = d => `<span class="face${darkText(d) ? ' dk' : ''}" style="--c:${colorOf(d)}"><em>${denName(+d)}</em></span>`;
  function column(d) {
    const el = $('tray').querySelector(`[data-den="${d}"]`); if (!el) return; const n = (S.chips[d] || 0) - (pend[d] || 0), h = Math.min(n, 13);
    el.className = `col${+d === sel ? ' sel' : ''}${n ? '' : ' empty'}`; el.querySelector('.pile').innerHTML = `<i style="--c:${colorOf(d)}"></i>`.repeat(h); el.querySelector('small').textContent = '×' + n.toLocaleString('ko-KR');
  }
  function tray() {
    const ds = R.dens(S); if (!ds.includes(sel)) sel = ds.filter(d => d <= R.limit(S) / 4).pop() || ds[0];
    $('tray').innerHTML = `<div class="bar"><span>칩을 끌어 다른 단위에 놓으면 교환된다</span><button data-tidy>큰 칩으로 정리</button></div><div class="cols">${ds.map(d => `<button data-den="${d}" aria-label="$${d} 칩 고르기"><span class="pile"></span>${face(d)}<small></small></button>`).join('')}</div>`; ds.forEach(column);
  }
  // 칩이 촤르륵 날아와 자기 단위 위에 쌓인다. chips는 이미 통에 더해진 상태다
  let clink = 0;
  // tier가 높을수록 칩이 많고 빨라지고 음이 올라간다. 아무리 많이 따도 3초를 안 넘긴다. 2부터는 한 번 멈췄다가 남은 칩이 한꺼번에 떨어진다
  const RAIN = [{ n: 16, ms: 750 }, { n: 28, ms: 1150 }, { n: 64, ms: 1950 }, { n: 150, ms: 2850 }], SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  async function rain(chips, [ox, oy], tier = 0) {
    const list = [], total = Object.values(chips).reduce((a, b) => a + b, 0), { n: most, ms } = RAIN[tier]; if (!total) return; // 날아가는 칩 하나가 여러 개를 나른다. 모자라면 빈 칩으로 채운다
    for (const d in chips) if (chips[d]) { const c = chips[d], f = Math.min(tier < 2 ? c : 1e9, Math.max(1, Math.round(c / total * most))); for (let i = 0; i < f; i++) list.push([+d, Math.floor(c * (i + 1) / f) - Math.floor(c * i / f)]); }
    if (calm) { tray(); head(); return; }
    list.sort((a, b) => a[0] - b[0]); for (const [d, k] of list) pend[d] = (pend[d] || 0) + k; tray(); head(); clink = 0; let left = list.length, lastClink = 0;
    const stop = tier > 1 ? .72 : 1, when = i => { const u = i / list.length; return u < stop ? (ms - (tier > 1 ? 480 : 0)) * (u / stop) ** .6 : ms - 130 + 130 * (u - stop) / (1 - stop); };
    await new Promise(done => list.forEach(([d, k], i) => setTimeout(() => {
      const e = document.createElement('div'), col = $('tray').querySelector(`[data-den="${d}"] .face`), b = col.getBoundingClientRect(), n = Math.min(13, (S.chips[d] || 0) - pend[d]), x = b.left + b.width / 2, y = b.top - 4 - n * 5, mx = (ox + x) / 2 + (rnd() - .5) * 120 * (1 + tier), my = Math.min(oy, y) - 60 - rnd() * 110; e.className = 'fly'; e.innerHTML = face(d); document.body.append(e);
      const at = (px, py, q, sc) => ({ transform: `translate(${px}px,${py}px) rotate(${q}deg) scale(${sc})` }), sp = 360 + rnd() * 360; e.animate([{ ...at(ox, oy, 0, .5), easing: 'ease-out' }, { ...at(mx, my, sp * .6, 1.15), offset: .5, easing: 'ease-in' }, at(x, y, sp, 1)], { duration: 430 / speed, fill: 'forwards' });
      setTimeout(() => {
        e.remove(); pend[d] -= k; column(d); head(); const u = ++clink / list.length, now = performance.now();
        if (now - lastClink > 24) { lastClink = now; const f = 880 * 2 ** (SCALE[Math.min(8, u * 9 | 0)] / 12); tone(f * 2, .07, 'triangle', .08 + .14 * u); noise(.03, .5 + .6 * u, 5200 + rnd() * 1800); }
        if (!--left) { if (tier > 1) { tone(90, .4, 'sine', .3 + tier * .06, 0, 40); noise(.25, .5, 700); kick($('tray'), 'shake'); } done(); }
      }, 430 / speed);
    }, when(i) / speed))); pend = {}; tray(); head();
  }
  // 승리 단계: 돌아온 돈이 건 돈의 4배, 8배, 50배를 넘을 때마다 한 단계씩 커진다. 맞은 칸과 판에서만 터진다
  const tierOf = (sum, paid) => sum >= paid * 50 ? 3 : sum >= paid * 8 ? 2 : sum >= paid * 4 ? 1 : 0;
  async function cheer(tier, ids) {
    if (!tier) return; if (tier > 1) { Music.duck(tier > 2 ? 0 : .15, .05); if (tier > 2) document.body.classList.add('hush'); await wait(tier > 2 ? 350 : 150); }
    const n = [0, 24, 70, 150][tier]; for (const id of ids) if (R.pocket(S, id)) burst(...W.at(id), Math.ceil(n / ids.length), [0, .8, 1.3, 2.2][tier]); W.kick = [0, 1, 2, 4][tier]; W.party = [0, 700, 1800, 4200][tier];
    if (tier > 1) kick($('app'), tier > 2 ? 'quake' : 'shake');
    tone([0, 150, 120, 95][tier], [0, .25, .6, 1.2][tier], 'sine', [0, .24, .5, .8][tier], 0, 34); noise([0, .15, .5, 1][tier], [0, .3, .8, 1.5][tier], 420);
    [523, 659, 784, 1047, 1319, 1568].slice(0, [0, 2, 4, 6][tier]).forEach((f, i) => tone(f, .28, 'triangle', .1 + tier * .04, .05 + i * .07)); await wait([0, 60, 180, 420][tier]); document.body.classList.remove('hush');
  }
  // 공이 든 칸의 재질을 터뜨린다. was는 들어갈 때의 재질이고, 유약은 이때 벗겨질 수 있다
  function strike(id, was) {
    const n = S.wheel.length, at = S.wheel.findIndex(p => p.id === id), [x, y] = W.at(id), broke = was === 'glaze' && !R.pocket(S, id).coat;
    W.fx = { ids: was === 'ink' ? [id, S.wheel[(at + n - 1) % n].id, S.wheel[(at + 1) % n].id] : [id], coat: was, t0: performance.now() }; if (!was) return;
    COAT_FX[was](); if (broke) COAT_FX.crack(); if (was === 'aurora') W.rim = performance.now();
    if (was === 'gold') burst(x, y, 18, .9, ['#ffe680', '#f7be3e', '#d98a12'], 'coin'); if (was === 'ink') burst(x, y, 10, .5, ['#6a35a8', '#1a0a2c']); if (was === 'ring') burst(x, y, 6, .4, ['#e0a566', '#6b3d14']);
    if (broke) burst(x, y, 16, .8, ['#9ffff6', '#0f94a4', '#fff'], 'shard');
    if (was === 'holo' && !calm) { const [a, b] = center($('mult')); ['#ff86dc', '#fff', '#ff86dc', '#fff', '#ff86dc'].forEach((c, i) => { const e = document.createElement('i'); e.className = 'dot'; e.style.cssText = `left:${x}px;top:${y}px;width:12px;height:12px;background:${c};opacity:0`; document.body.append(e); e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${a - x}px,${b - y}px)`, opacity: 1 }], { duration: 300 / speed, delay: i * 40 / speed, easing: 'ease-in' }).onfinish = () => e.remove(); }); }
  }
  // 칩이 통에서 나가 to로 빨려 들어간다
  async function drain(list, to) { const [x, y] = center(to); await Promise.all(list.map((d, i) => new Promise(done => setTimeout(() => { const col = $('tray').querySelector(`[data-den="${d}"]`), [a, b] = center(col || $('tray')), e = document.createElement('div'); e.className = 'fly'; e.innerHTML = face(d); document.body.append(e); e.animate([{ transform: `translate(${a}px,${b}px)` }, { transform: `translate(${x}px,${y}px) rotate(400deg) scale(.6)` }], { duration: 380, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => { e.remove(); noise(.03, .3, 4200); tone(900 - i * 12, .05, 'square', .03); done(); }, 380); }, i * 30)))); }

  // 베팅판
  function board(lock) {
    const cell = (k, cls, label) => { const n = R.stake(S, k), c = R.chance(S, k), top = n && Math.max(...S.bets[k]); return `<div class="cell ${cls} ${n ? 'on' : ''}" data-cell="${k}"><button data-bet="${k}" ${lock || (!c && !n) ? 'disabled' : ''}><b>${label}</b>${c ? `<span>${dec(R.betVal(S, k))}배</span>` : '없음'}</button>${n ? `<button class="stake${darkText(top) ? ' dk' : ''}" style="--c:${colorOf(top)}" data-off="${k}" ${lock ? 'disabled' : ''} aria-label="${R.KEYS[k][1]}에서 칩 빼기">${big(n)}</button>` : ''}</div>`; };
    const used = R.staked(S), lim = R.limit(S);
    let h = `<div class="stakes"><span>건 돈 <b>${fmt(used)}</b> / 한도 ${fmt(lim)}</span>${lock ? '' : `<button data-max ${(used || Object.keys(S.last).length) && used < Math.min(lim, used + R.money(S)) ? '' : 'disabled'}>최대로</button><button data-double ${used ? '' : 'disabled'}>2배</button><button data-clear ${used ? '' : 'disabled'}>빼기</button>`}<button id="info">족보</button></div><div id="board">` + cell('n0', 'zero green', 0);
    for (const [r, [from, to]] of [[1, 7], [8, 14], [15, 22]].entries()) {
      h += `<div class="nums" style="--n:${to - from + 1}">`;
      for (let i = from; i <= to; i++) { const ps = S.wheel.filter(p => p.num === i), cs = new Set(ps.map(p => p.color)); h += cell('n' + i, cs.size > 1 ? 'both' : ps.length ? [...cs][0] : 'none', i); }
      h += '</div>' + cell('t' + (r + 1), 'wide', R.KEYS['t' + (r + 1)][1]);
    }
    h += `<div class="bot">${[['red', 'red'], ['black', 'black'], ['odd', ''], ['even', ''], ['low', ''], ['high', '']].map(([k, c]) => cell(k, c + ' wide', R.KEYS[k][1])).join('')}</div><div class="bot mix">${[['ro', 'red'], ['re', 'red'], ['bo', 'black'], ['be', 'black']].map(([k, c]) => cell(k, c + ' wide', R.KEYS[k][1])).join('')}</div></div>`;
    h += `<div id="combos">${Object.keys(R.COMBOS).map(c => `<div title="${{ mono: '같은 색이 3번 연속. 더 이어지면 커진다', pair: '최근 공 3개 중 같은 번호 2개', run: '최근 공 3개가 7, 8, 9처럼 이어짐', triple: '최근 공 3개가 같은 번호' }[c]}"><span>${R.COMBOS[c].n}</span><b>×${dec(R.comboX(S, c))}${c === 'mono' ? '+' : ''}</b></div>`).join('')}<div data-duo title="공 하나가 색과 홀짝에 건 칩을 둘 다 맞힐 때마다"><span>색+홀짝</span><b>+${R.DUO}</b></div></div><div id="limits"><span>납부마다 한도</span>${[0, 1, 2, 3, 4].map(i => i + S.term - (S.term - 1) % 5).map(t => `<b class="${t === S.term ? 'now' : ''}">${fmt(R.limitOf(t))}</b>`).join('')}</div>`;
    $('panel').innerHTML = h;
  }
  const act = html => { $('actions').innerHTML = html; };

  function bet() {
    phase = 'bet'; document.body.classList.remove('bigrun'); look('tray'); T = null; mood('bet'); $('panel').className = ''; dp = 0; dm = 1; $('combo').textContent = ''; W.landed = []; W.ball = null; W.more = []; W.idle = true; W.zoomTo = 1; W.glow.clear(); if (stash && !auto) { for (const k in stash) for (const c of stash[k]) R.bet(S, k, c); } else if (stash) R.fill(S, stash, held || Infinity); else autobet(); stash = null; head(); relics(); tray(); board(); calc(); betAct();
    say(S.term === 1 && !S.spin ? '아래 칩을 고르고 베팅판을 누른다. 끌어다 놓아도 된다' : R.left(S) === 1 && R.money(S) < R.goal(S) && R.money(S) + R.staked(S) >= R.goal(S) ? '이번에 잃으면 자릿세가 모자란다' : '');
  }
  // 한 번 건 자리에는 다음 판부터 알아서 한도까지 건다. 칩을 빼서 줄였으면(held) 그 금액을 지킨다
  const autobet = () => { if (R.staked(S) || !Object.keys(S.last).length) return; R.fill(S, S.last, held || Infinity); auto = R.staked(S) > 0; if (auto) chipSound(); };
  const freeIn = () => R.FREE - S.turn % R.FREE;
  const betAct = () => act(`<button class="go" id="main" ${R.staked(S) ? '' : 'disabled'}>${R.staked(S) ? `${R.ballsOf(S) > 1 ? `공 ${R.ballsOf(S)}개` : '공'} 쏘기<small>${fmt(R.staked(S))}를 건다</small>` : '칩부터 건다'}</button><button class="go k-big${S.big === 'on' ? ' on' : ''}" id="big" ${S.big === 'used' ? 'disabled' : ''}>${S.big === 'on' ? '큰판 취소' : '큰판'}<small>${S.big === 'used' ? '납부하면 또' : S.big ? `한도 ${fmt(R.limit(S))}` : `한도 ${R.BIG}배, 공 +1`}</small></button><button class="go k-o" id="shop">상점<small>${S.free ? `무료 리셋 ${S.free}개` : `${freeIn()}번 뒤 무료 리셋`}</small></button>${R.ready(S) ? `<button class="go k-g" id="early">지금 납부<small>무료 리셋 +${R.left(S)}</small></button>` : ''}`), rebuild = () => { board(); tray(); head(); betAct(); };

  // 사건을 하나씩 터뜨린다. 뒤로 갈수록 빨라지고 음이 올라간다
  let step = 0, muls = 0, heat = 0;
  async function play(evs) {
    let row = 0; for (const e of evs) {
      const relic = R.RELICS[e.src] && $('relics').querySelector(`[data-r="${e.src}"]`), cb = e.src.startsWith('combo:'); if (relic) kick(relic, 'zap');
      if (e.k === 'note') { if (T.balls.length) { strike(T.balls[T.balls.length - 1], ''); tone(660, .2, 'triangle', .12); tone(990, .2, 'triangle', .08, .06); } await wait(160); continue; }
      let [x, y] = relic ? center(relic) : cb ? center($('mult')) : W.at(e.at); if (!relic && !cb) { x += 100; y += row++ % 5 * 36 - 26; }
      if (e.src.startsWith('bet:')) { const b = $('panel').querySelector(`[data-bet="${e.src.slice(4)}"]`); if (b) kick(b.parentNode, 'zap'); }
      if (e.src === 'duo') { $('combo').textContent = `색+홀짝 +${R.DUO}`; kick($('panel').querySelector('[data-duo]'), 'zap'); }
      if (cb) { const c = e.src.slice(6); $('combo').textContent = `${R.COMBOS[c].n} ×${dec(e.v)}`; await wait(240); }
      const f = 330 * 2 ** (Math.min(step + Math.min(heat, 12), 26) / 12); step++;
      if (e.k === 'win') { dp += e.v; pop(x, y, '+' + fmt(e.v)); tone(f * 2, .18, 'triangle', .3); tone(f * 3, .18, 'triangle', .16, .05); kick($('pts'), 'zap'); }
      if (e.k === 'add') { dm += e.v; pop(x, y, '배율 +' + dec(e.v), 'add'); tone(f, .13, 'square', .12); tone(f * 1.5, .14, 'triangle', .2, .03); kick($('mult'), 'zap'); }
      if (e.k === 'mul') { dm *= e.v; pop(x, y, '×' + dec(e.v), 'mul'); const m = Math.min(muls++, 6); tone(110 + m * 12, .4, 'sine', .22 + m * .06, 0, 38); noise(.2, .25 + m * .1, 420); tone(440 * 2 ** (SCALE[m] / 12), .28, 'sawtooth', .07 + m * .012, 0, 660 * 2 ** (SCALE[m] / 12)); kick($('mult'), 'zap'); burst(x, y, 10, .7); W.kick = 1; }
      if (e.k === 'ball') { pop(x, y, '공 +' + e.v, 'mul'); tone(300, .3, 'sine', .2, 0, 900); }
      calc(); await wait(e.k === 'mul' ? Math.max(150, 330 - (muls - 1) * 60) : Math.max(75, 210 - step * 8));
    }
  }
  // 이 칸에 들어가면 큰 족보가 되는 칸
  const reach = () => S.wheel.filter(p => ['run', 'triple'].includes(R.combo(S, T.prev, [...T.balls, p.id]))).map(p => p.id);
  const tag = id => { const p = R.pocket(S, id); return p.coat === 'rainbow' ? '<i class="bow">무지개</i>' : `<i class="${p.junk ? 'junk' : p.color}">${p.junk ? '꽝' : p.num}</i>`; };

  async function shoot() {
    phase = 'spin'; look(true); if (S.big === 'on') { act('<button class="go" disabled>큰판!</button>'); const all = Object.values(S.bets).flat(), pile = []; for (let i = 0; i < 26; i++) pile.push(all[i % all.length]); await drain(pile, $('cv')); boom(1.6); } const drum = f => { for (let i = 0; i < 14; i++) noise(.05, .1 + i * .012, 240, i * f); };
    T = R.startSpin(S); step = muls = 0; let won = []; head(); relics(); board(true); say(''); act('<button class="go" disabled>공이 돈다</button>');
    while (T.balls.length < T.need) {
      const last = R.due(S) || T.need > 1, hot = T.balls.length ? [] : reach(); W.glow = new Set(hot); W.zoomTo = 1;
      if (hot.length) { say('빛나는 칸이면 큰 족보!'); drum(.1); }
      const ids = Array.from({ length: T.need - T.balls.length }, () => R.aim(S, rnd)); act(`<button class="go k-w">${ids.length > 1 ? `공 ${ids.length}개가 돈다` : T.balls.length ? '공 하나 더!' : '공이 돈다'}<small>누르면 바로 결과</small></button>`);
      const dur = (hot.length ? 2900 : last ? 2300 : 1900) / speed; if (last) setTimeout(() => { if (phase === 'spin') W.zoomTo = 1.14; }, dur * .55); setTimeout(() => Music.duck(.45, .25), dur * .85);
      W.landed = T.balls.slice(); await W.throwBall(ids, dur, hot.length || rnd() < .3 ? (rnd() < .5 ? -1 : 1) : 0); W.kick = .6;
      for (let i = 0; i < ids.length; i++) {
        let id = ids[i]; const rest = ids.slice(i + 1), show = now => { W.landed = [...T.balls, ...now, ...rest]; W.ball = null; W.more = []; };
        if (i) { show([]); await W.hop(id); } thunk(); show([id]);
        while (R.nudgesLeft(S) > 0) {
          phase = 'nudge'; const a = R.beside(S, id, -1), b = R.beside(S, id, 1); say(`${R.pocket(S, id).coat === 'rainbow' ? '무지개' : R.pocket(S, id).junk ? '꽝' : R.pocket(S, id).num + '번'}에 들어갔다. 옆 칸으로 밀 수 있다`);
          act(`<button class="go k-o" data-n="-1">◀ ${tag(a)}<small>왼쪽으로 밀기</small></button><button class="go" data-n="0">그대로 ${tag(id)}<small>이번 라운드 밀기 ${R.nudgesLeft(S)}번</small></button><button class="go k-o" data-n="1">${tag(b)} ▶<small>오른쪽으로 밀기</small></button>`);
          const d = await new Promise(r => { choose = r; }); choose = null; phase = 'spin'; if (!d) break;
          id = R.nudge(S, T, id, d); tone(220, .16, 'sine', .25, 0, 480); head(); show([]); await W.hop(id); thunk(); show([id]);
        }
        act('<button class="go" disabled>점수 계산</button>'); say(''); W.glow.clear();
        const sprung = T.sprung >= R.SPRINGS, coat = R.pocket(S, id).coat, was = coat === 'spring' && sprung ? '' : coat, evs = R.land(S, T, id, rnd), good = evs.some(e => e.src.startsWith('bet:')); show([]); recent(); if (good) won.push(id);
        // 빗나가도 늘 일하는 재질과 깨지는 유약은 보여 준다
        const shows = good || ['silver', 'ring', 'spring'].includes(was) || was === 'glaze' && !R.pocket(S, id).coat; if (shows) { await wait(90); strike(id, shows ? was : ''); await wait(was ? 260 : 60); }
        if (!good) tone(180, .3, 'sawtooth', .05, 0, 90);
        await play(evs); relics(); await wait(140);
      }
    }
    const before = R.money(S) + R.staked(S), end = R.finish(S, T, rnd); await play(end.events); await wait(220);
    // 딴 칩이 통으로 쏟아진다. 자릿세를 채우는 순간에만 크게 터진다
    const goal = R.goal(S), size = Math.min(3, .8 + Math.log10(1 + end.sum / R.limit(S))), crossed = before < goal && R.money(S) >= goal, net = end.sum - end.paid, tier = tierOf(end.sum, end.paid); heat = won.length ? heat + 1 : 0; W.heat = heat; for (const d in end.chips) pend[d] = end.chips[d]; board(true); act(`<button class="go" disabled>${end.sum ? fmt(end.sum) + ' 돌아왔다' : '하우스가 가져갔다'}<small>${net > 0 ? fmt(net) + ' 벌었다' : net ? fmt(-net) + ' 잃었다' : '본전'}</small></button>`);
    await cheer(tier, won.length ? [...new Set(won)] : T.balls.slice(-1)); Music.duck(tier > 1 ? .2 : .5);
    if (end.sum) { look('tray'); const [x, y] = center($('calc')); pop(x, y - 62, '+' + fmt(end.sum), 'sum'); pend = {}; await rain(end.chips, [x, y], tier); } else { tone(200, .5, 'sawtooth', .06, 0, 70); say('빗나갔다'); await wait(500); }
    if (crossed) win(size); relics(); if (end.notes.length) say(end.notes.join('. ')); await wait(crossed ? 1500 : 450); W.zoomTo = 1; Music.duck(1, .5);
    if (R.money(S) < R.unit(S)) return lost(true); if (R.due(S)) return payday(); const free = R.advance(S, rnd), notes = [...end.notes]; if (free) notes.push(`상점 무료 리셋을 얻었다. ${S.free}개 있다`); bet(); if (free) kick($('shop'), 'zap'); if (notes.length) say(notes.join('. '));
  }
  function win(size) {
    mood('win'); W.party = 2600; W.kick = 2; boom(1.2); kick($('app'), 'shake'); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, .3, 'square', .06, i * .09); tone(f / 2, .3, 'triangle', .1, i * .09); });
    burst(...center($('money')), 26, 1); burst(...center($('cv')), 24 + size * 22 | 0, 1.2 + size * .4); say('자릿세를 다 모았다!');
  }

  // 납부일. 자릿세를 내고 유물을 고른다. 상점 물건도 바뀐다
  async function payday(early) {
    phase = 'pay'; document.body.classList.remove('bigrun'); R.clearBets(S); stash = null; board(true); tray(); const g = R.goal(S), last = S.term === R.TERMS && !endless; W.landed = []; W.idle = true; $('combo').textContent = ''; T = null; dp = 0; dm = 1; calc();
    act('<button class="go" disabled>자릿세 내는 날</button>'); say(early ? `${fmt(g)}를 미리 낸다` : `집주인이 ${fmt(g)}를 받으러 왔다`); mood('boss'); boom(.7); await wait(900); if (R.money(S) < g) return lost();
    const old = { ...S.chips }; R.payRent(S); const out = []; for (const d in old) for (let i = 0; i < Math.min(8, old[d] - (S.chips[d] || 0)); i++) out.push(+d); await drain(out, $('goal')); tray(); head(); boom(1.3); kick($('goal').parentNode, 'zap'); await wait(500);
    if (last) return ending(); nextTerm(early);
  }
  const nextTerm = early => { const got = early ? R.left(S) : 0; R.advance(S, rnd, early); sel = 0; tray(); head(); relics(); offers = R.rollRelics(S, rnd); rerolled = false; rewards = '하나를 고른다. 상점에도 새 물건이 들어왔다.'; paidCard(got); };
  // 납부가 끝난 것을 크게 알린다. 누를 때까지 기다린다
  function paidCard(got) {
    const n = S.term - 1; overlay(`<div class="paid"><h1>${n}회 납부 완료</h1>${endless ? '' : `<div class="pips">${Array.from({ length: R.TERMS }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`}<p>다음 자릿세<b>${fmt(R.goal(S))}</b></p><p>베팅 ${R.left(S)}번 뒤에 받으러 오겠습니다</p><small>새 밑천 ${fmt(R.limitOf(S.term))}를 받았다${got ? `. 일찍 내서 무료 리셋 ${got}개도 받았다` : ''}</small><button class="go" data-paid>다음</button></div>`);
    boom(1.6); [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'square', .06, .12 + i * .08));
  }
  // 유물 고르기
  function relicPick() {
    phase = 'relic'; look(); W.idle = true; mood('relic'); $('panel').className = ''; say('');
    const got = `<p>${rewards || '유물 하나로 시작한다. 5개까지 가진다.'}</p>`;
    $('panel').innerHTML = swapFor ? `<h2>유물 칸이 꽉 찼다</h2><p>${R.RELICS[swapFor].n}을(를) 받으려면 하나를 버린다.</p><div class="pickrow">${S.relics.map(r => card(r.id, 'data-drop')).join('')}</div>`
      : `<h2>${rewards ? '새 유물' : '첫 유물'}</h2>${got}<div class="pickrow">${offers.map(id => card(id, 'data-take')).join('')}</div>`;
    act(swapFor ? '<button class="go" data-back>다른 유물 보기</button>' : `<button class="go k-g" data-re ${rerolled ? 'disabled' : ''}>다시 뽑기<small>${rerolled ? '이미 썼다' : '한 번 공짜'}</small></button>${rewards ? `<button class="go k-o" data-skip>안 받기<small>${fmt(R.skipGain(S))}를 받는다</small></button>` : ''}`);
  }
  const card = (id, at) => { const d = R.RELICS[id]; return `<button class="card big r-${d.r}" ${at}="${id}">${icon(id)}<span><b>${d.n}</b><small>${R.RARITY[d.r]}</small><span class="d">${d.d}</span></span></button>`; };
  function take(id) { R.addRelic(S, id, rnd); swapFor = null; tone(520, .1, 'triangle', .15); tone(780, .2, 'triangle', .15, .08); relics(); kick($('relics').querySelector(`[data-r="${id}"]`), 'zap'); afterRelic(); }
  function afterRelic() { bet(); }

  // 상점
  const swatch = k => `<span class="sw"><i style="${{ red: 'background:#f4483f', black: 'background:#26353c', silver: 'background:linear-gradient(90deg,#9fb0b8,#fff,#9fb0b8)', gold: 'background:linear-gradient(90deg,#d98a12,#ffe680,#d98a12)', ring: 'background:repeating-radial-gradient(#e0a566 0 4px,#6b3d14 5px 6px)', holo: 'background:#ff86dc', ink: 'background:radial-gradient(#1a0a2c 35%,#6a35a8 40%)', aurora: 'background:linear-gradient(#0000 25%,#10214f 90%),repeating-linear-gradient(90deg,#10214f 0 4px,#38f0a0 4px 7px)', glaze: 'background:linear-gradient(120deg,#0f94a4,#9ffff6,#0f94a4)', spring: 'background:repeating-linear-gradient(45deg,#ffc53a 0 6px,#12191c 7px 9px)', rainbow: 'background:linear-gradient(90deg,#f4483f,#f58a1f,#f7dc3e,#36b37e,#1593ea,#9a4bd8)', wide: 'width:44px;background:#f4483f', thin: 'width:16px;background:#f4483f', dup: 'width:44px;background:linear-gradient(90deg,#f4483f 45%,#fff 45% 55%,#f4483f 55%)', swap: 'width:44px;background:linear-gradient(90deg,#f4483f 50%,#26353c 50%)', num: 'background:#f7be3e' }[k]}">${k === 'holo' ? '✦' : ''}</i></span>`;
  function shop() {
    phase = 'shop'; target = null; mood('shop'); $('panel').className = 'sale'; W.picking = false; W.pick.clear(); W.idle = true; head(); relics(); tray(); const have = R.money(S), free = have - R.unit(S); say('판의 칸을 누르면 설명이 나온다'); // 걸 칩 하나는 남겨 둔다
    const row = (at, sw, n, d, cost, off) => `<button class="card" ${at} ${off || cost > free ? 'disabled' : ''}>${sw}<span><b>${n}</b><br>${d}</span><span class="cost">${off ? '샀다' : fmt(cost)}</span></button>`;
    $('panel').innerHTML = `<h2>상점</h2><p>${have >= R.goal(S) ? '자릿세를 내고도 ' + fmt(have - R.goal(S)) + '가 남는다.' : '쓴 만큼 자릿세가 멀어진다. 지금 ' + fmt(R.goal(S) - have) + ' 모자란다.'}</p>` + S.shop.ups.map((o, i) => row(`data-up="${i}"`, swatch(o.k), R.UPS[o.k].n, R.UPS[o.k].d, R.upPrice(S, o.k), o.sold)).join('')
      + '<h3>배당 올리기</h3>' + S.shop.bets.map((o, i) => { const v = R.BETS[o.k].base + R.BETS[o.k].up * S.up[o.k]; return row(`data-bu="${i}"`, `<span class="sw"><b>${dec(v)}배</b></span>`, R.BETS[o.k].n, S.up[o.k] < R.UP_MAX ? `배당 ${dec(v)}배에서 ${dec(v + R.BETS[o.k].up)}배로 (${S.up[o.k]}/${R.UP_MAX})` : `배당 ${dec(v)}배. 끝까지 올렸다`, R.betPrice(S, o.k), o.sold); }).join('')
      + '<h3>정리</h3>' + (S.wheel.length > R.MIN_POCKETS ? row('data-rm', '<span class="sw"><b>✕</b></span>', '칸 없애기', `칸 1개를 판에서 뺀다. 지금 ${S.wheel.length}칸`, R.removePrice(S), S.shop.cut) : '');
    act(`<button class="go k-g" data-roll ${!S.free && free < R.rollPrice(S) ? 'disabled' : ''}>상점 리셋<small>${S.free ? `무료 ${S.free}개 남음` : `${fmt(R.rollPrice(S))}, 무료는 ${freeIn()}번 뒤`}</small></button><button class="go" data-next>베팅하러 가기<small>납부까지 ${R.left(S)}번</small></button>`);
  }
  // 납부까지 베팅 한 번 남았는데 사면 자릿세가 모자라게 될 때 묻는다. 상점에 들어올 때마다 한 번만
  function risky(cost, b) {
    const m = R.money(S), g = R.goal(S); if (warned || R.left(S) !== 1 || m < g || m - cost >= g) return false; warned = true; wanted = b;
    overlay(`<h1>자릿세가 모자라게 된다</h1><p>${fmt(cost)}를 쓰면 ${fmt(m - cost)}가 남는다. 자릿세 ${fmt(g)}에 ${fmt(g - m + cost)} 모자란다.</p><p>베팅은 한 번 남았다.</p><button class="go" data-close>안 산다</button><button class="go k-r" data-sure>그래도 산다</button>`); return true;
  }
  function aimAt(o) { target = { ...o, ids: [] }; phase = 'target'; look(); W.picking = true; W.pick.clear(); picking(); }
  function picking() { say(`판에서 칸을 고른다 ${target.ids.length} / ${target.pick}`); $('panel').innerHTML = `<h2>${target.n}</h2><p>${target.d}</p><p><b>${target.ids.length} / ${target.pick}</b> 판에서 칸을 누른다. 다시 누르면 취소된다.</p>`; act('<button class="go k-r" data-cancel>취소</button>'); }
  function pickNum() { $('panel').innerHTML = `<h2>새 번호</h2><p>이 칸을 몇 번으로 바꿀까?</p><div class="numgrid">${Array.from({ length: R.NUMS }, (_, i) => `<button data-num="${i + 1}">${i + 1}</button>`).join('')}</div>`; }
  async function apply(num) {
    if (busyShop) return; busyShop = true; const t = target; R.pay(S, t.cost); S.buys++; if (t.k === 'rm') R.remove(S, t.ids[0]); else { R.applyUp(S, t.k, t.ids, num); S.shop.ups[t.i].sold = true; }
    act('<button class="go" disabled>판이 바뀐다</button>'); for (const id of t.ids) { if (R.pocket(S, id)) burst(...W.at(id), 12, .6); boom(1.6); tone(700, .15, 'triangle', .15, 0, 1100); W.kick = .8; await wait(130); } await wait(420); busyShop = false; shop();
  }

  function overlay(html) { $('over').innerHTML = `<div class="plate">${html}</div>`; $('over').hidden = false; }
  // 난이도 단계: 1, 2단계는 처음부터 열려 있고, 열린 것 중 가장 높은 단계를 깨면 다음이 열린다. 연 단계와 마지막에 고른 단계를 브라우저에 저장한다
  const saved = (k, v) => { try { return Math.min(R.STAGES.length, Math.max(v, +localStorage.getItem(k) || v)); } catch { return v; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let open = saved('stageOpen', 2), stage = Math.min(open, saved('stage', 1));
  const STAGE_TIP = ['처음이라면 여기부터', '기본 난이도', '자릿세가 더 가파르다', '덱을 잘 짜야 한다', '끝판'];
  const stages = back => overlay(`<h1>난이도</h1>${back ? '<p>새로 시작하면 지금 판은 사라진다.</p>' : ''}<div class="stages">${STAGE_TIP.map((tip, i) => { const n = i + 1, shut = n > open; return `<button data-stage="${n}" class="${n === stage ? 'now' : ''}" ${shut ? 'disabled' : ''}><b>${n}단계</b><span>${shut ? `${i}단계를 깨면 열린다` : tip}</span><small>마지막 자릿세<br>${fmt(R.rentAt(n, R.TERMS))}</small></button>`; }).join('')}</div>${back ? '<button class="go" data-close>계속하기</button>' : ''}`);
  function lost(broke) { phase = 'over'; [392, 349, 311, 233].forEach((f, i) => tone(f, .35, 'sawtooth', .07, i * .2)); overlay(`<h1>${broke ? '파산' : '쫓겨났다'}</h1><ul><li>${S.stage}단계 ${S.term}번째 납부. 자릿세 ${fmt(R.goal(S))}에 ${fmt(R.goal(S) - R.money(S))} 모자랐다</li><li>한 판에 가장 많이 딴 돈 ${fmt(S.best)}</li><li>쏜 공 ${S.thrown}개, 판에 남은 칸 ${S.wheel.length}개</li></ul><button class="go" data-new>한 판 더</button><button class="go" data-pick>난이도 바꾸기</button>`); }
  function ending() { phase = 'over'; const up = S.stage === open && open < R.STAGES.length; if (up) save('stageOpen', ++open); overlay(`<h1>${S.stage}단계를 깼다</h1><ul>${up ? `<li><b>${open}단계가 열렸다</b></li>` : ''}<li>납부 ${R.TERMS}번을 모두 냈고 ${fmt(R.money(S))}가 남았다</li><li>한 판에 가장 많이 딴 돈 ${fmt(S.best)}</li><li>유물 ${S.relics.map(r => R.RELICS[r.id].n).join(', ') || '없음'}</li></ul><button class="go" data-endless>끝없이 더 돌리기</button><button class="go" data-pick>새 게임</button>`); }
  function start() { document.body.classList.remove('bigrun', 'hush'); heat = W.heat = 0; Music.duck(1); S = R.newGame(rnd, stage); R.rollShop(S, rnd); auto = false; held = 0; stash = null; endless = false; rewards = ''; pend = {}; sel = 0; swapFor = null; rerolled = false; W.S = S; W.ball = null; W.landed = []; W.glow.clear(); W.zoomTo = 1; W.snap(); $('over').hidden = true; offers = R.rollRelics(S, rnd); dp = 0; dm = 1; calc(); head(); relics(); tray(); relicPick(); }

  // 입력
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; tone(420, .04, 'square', .03);
    if (d.new !== undefined) return start(); if (d.pick !== undefined) return stages(); if (d.stage) { stage = +d.stage; save('stage', stage); return start(); } if (d.endless !== undefined) { endless = true; return nextTerm(true); } if (d.paid !== undefined) { $('over').hidden = true; return relicPick(); }
    if (b.id === 'info') return document.body.classList.toggle('info'); document.body.classList.remove('info');
    if (b.id === 'fast') { speed = speed % 3 + 1; return opts(); } if (b.id === 'mute') { if (mute) { mute = false; music = true; } else if (music) music = false; else mute = true; Music.set(music); return opts(); }
    if (b.id === 'again') { if (['bet', 'relic', 'shop', 'target'].includes(phase) && !busyShop) stages(true); return; }
    if (d.close !== undefined) { $('over').hidden = true; return; } if (d.sure !== undefined) { $('over').hidden = true; return wanted.click(); }
    if (d.r) { const r = R.has(S, d.r), x = R.RELICS[d.r]; return say(`${x.n}: ${x.d} ${live(r)}`); }
    if (d.den) { if (dragged) return; sel = +d.den; R.dens(S).forEach(column); return; } if (d.tidy !== undefined) { if (!['bet', 'shop', 'relic'].includes(phase)) return; S.chips = R.change(S, R.money(S)); tray(); for (let i = 0; i < 6; i++) noise(.03, .3, 4000 + i * 400, i * .04); return; }
    if (d.n && choose) return choose(+d.n);
    if (phase === 'bet') {
      if (d.bet) { put(d.bet, sel); return; } if (d.off) { R.unbet(S, d.off); auto = false; held = R.staked(S); return rebuild(); }
      if (d.clear !== undefined) { R.clearBets(S); auto = false; held = 0; return rebuild(); } if (d.max !== undefined) { held = 0; R.fill(S, R.staked(S) ? S.bets : S.last); auto = true; chipSound(); return rebuild(); } if (d.double !== undefined) { auto = false; held = 0; const b = JSON.parse(JSON.stringify(S.bets)); let why = ''; for (const k in b) for (const c of b[k]) why = R.bet(S, k, c) || why; chipSound(); rebuild(); if (why) say(why === 'limit' ? '한도까지만 걸었다' : '가진 돈까지만 걸었다'); return; }
      if (b.id === 'main') return shoot(); if (b.id === 'early') return payday(true); if (b.id === 'shop') { warned = false; stash = JSON.parse(JSON.stringify(S.bets)); R.clearBets(S); return shop(); }
      if (b.id === 'big') { const plan = JSON.parse(JSON.stringify(R.staked(S) ? S.bets : S.last)); R.toggleBig(S); R.fill(S, plan, S.big ? Infinity : held || Infinity); auto = R.staked(S) > 0; document.body.classList.toggle('bigrun', S.big === 'on'); Music.mood(S.big === 'on' ? 'big' : 'bet'); if (S.big) { boom(1.1); [110, 147, 220].forEach((f, i) => tone(f, .4, 'sawtooth', .07, i * .09)); say(`큰판! 이번 판만 ${fmt(R.limit(S))}까지 건다`); } else say(''); return rebuild(); }
    }
    if (phase === 'relic') {
      if (d.take) { if (S.relics.length >= R.SLOTS) { swapFor = d.take; return relicPick(); } return take(d.take); } if (d.drop) { R.drop(S, d.drop); return take(swapFor); } if (d.back !== undefined) { swapFor = null; return relicPick(); }
      if (d.re !== undefined) { rerolled = true; offers = R.rollRelics(S, rnd, offers); return relicPick(); } if (d.skip !== undefined) { const c = R.change(S, R.skipGain(S), 10); R.gain(S, c); phase = 'wait'; rain(c, center(b)).then(afterRelic); return; }
    }
    if (phase === 'shop') {
      const cost = d.up ? R.upPrice(S, S.shop.ups[d.up].k) : d.bu ? R.betPrice(S, S.shop.bets[d.bu].k) : d.rm !== undefined ? R.removePrice(S) : d.roll !== undefined && !S.free ? R.rollPrice(S) : 0; if (cost && risky(cost, b)) return;
      if (d.up) { const o = S.shop.ups[d.up], u = R.UPS[o.k]; return aimAt({ k: o.k, i: d.up, n: u.n, d: u.d, pick: u.pick, cost: R.upPrice(S, o.k) }); } if (d.rm !== undefined) return aimAt({ k: 'rm', n: '칸 없애기', d: '칸 1개를 판에서 뺀다', pick: 1, cost: R.removePrice(S) });
      if (d.bu) { const o = S.shop.bets[d.bu]; R.pay(S, R.betPrice(S, o.k)); S.buys++; S.up[o.k]++; o.sold = true; tone(600, .1, 'triangle', .15); tone(900, .2, 'triangle', .15, .08); return shop(); }
      if (d.roll !== undefined) { R.reroll(S, rnd); return shop(); } if (d.next !== undefined) { bet(); say(''); if (S.big === 'on') { document.body.classList.add('bigrun'); Music.mood('big'); } return; }
    }
    if (phase === 'target' && !busyShop) { if (d.cancel !== undefined) return shop(); if (d.num) return apply(+d.num); }
  });
  // 큰 칩일수록 낮고 묵직하다
  const chipSound = d => { const i = Math.max(0, R.dens(S).indexOf(d)); noise(.03, .75, 3600 - i * 300); tone(1500 - i * 150, .05, 'square', .09); noise(.02, .45, 5200 - i * 300, .05); };
  function put(k, d) {
    if (auto && !S.bets[k]) { R.clearBets(S); say('알아서 건 칩을 거뒀다. 최대로를 누르면 여기에 꽉 채운다'); auto = false; } // 다른 자리를 고르면 새로 거는 것으로 본다
    const why = R.bet(S, k, d); if (why) { tone(160, .12, 'square', .06); return say(why === 'limit' ? `지금 한도는 ${fmt(R.limit(S))}다` : '그만큼 돈이 없다'); } auto = false; held = 0; chipSound(d); rebuild(); }
  $('panel').addEventListener('contextmenu', e => { const b = e.target.closest('[data-bet]'); if (!b) return; e.preventDefault(); if (phase === 'bet' && S.bets[b.dataset.bet]) { R.unbet(S, b.dataset.bet); auto = false; held = R.staked(S); rebuild(); } });
  // 칩을 처음 만질 때 한 번만 교환하는 법을 알려 준다. 새로고침해도 다시 안 뜬다
  let tipped = false; try { tipped = !!localStorage.getItem('chipTip'); } catch {}
  function chipTip(c) {
    if (tipped) return; tipped = true; try { localStorage.setItem('chipTip', 1); } catch {}
    const e = document.createElement('div'), b = c.getBoundingClientRect(); e.id = 'chiptip'; e.setAttribute('role', 'status'); e.innerHTML = '<b>◀ 칩을 밀면 교환된다 ▶</b>왼쪽 칸은 작은 칩, 오른쪽 칸은 큰 칩'; document.body.append(e);
    const w = e.offsetWidth; e.style.left = Math.max(6, Math.min(innerWidth - w - 6, b.left + b.width / 2 - w / 2)) + 'px'; e.style.top = $('tray').getBoundingClientRect().top - e.offsetHeight - 6 + 'px'; setTimeout(() => e.remove(), 5000);
  }
  // 칩 끌기: 다른 단위에 놓으면 교환, 베팅판에 놓으면 건다
  $('tray').addEventListener('pointerdown', e => { const c = e.target.closest('[data-den]'); dragged = false; if (!c || e.button || !['bet', 'shop'].includes(phase) || !(S.chips[c.dataset.den] > 0)) return; e.target.releasePointerCapture?.(e.pointerId); drag = { d: +c.dataset.den, x: e.clientX, y: e.clientY, el: null }; chipTip(c); });
  const dropAt = e => { const t = document.elementFromPoint(e.clientX, e.clientY), c = t?.closest('[data-den]'), k = t?.closest('[data-cell]'); return c ? { den: +c.dataset.den, el: c } : k && phase === 'bet' ? { cell: k.dataset.cell, el: k } : null; };
  const unhint = () => document.querySelectorAll('.drop').forEach(x => x.classList.remove('drop'));
  addEventListener('pointermove', e => {
    if (!drag) return; if (!drag.el) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; dragged = true; drag.el = document.createElement('div'); drag.el.className = 'fly held'; drag.el.innerHTML = face(drag.d) + '<p></p>'; document.body.append(drag.el); }
    drag.el.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; unhint(); const t = dropAt(e), p = drag.el.querySelector('p'); p.textContent = ''; if (!t || t.den === drag.d) return; t.el.classList.add('drop');
    if (t.cell) p.textContent = R.KEYS[t.cell][1] + '에 걸기'; else { const k = t.den / drag.d; p.textContent = k < 1 ? `$${denName(t.den)} ${1 / k}개로` : S.chips[drag.d] >= k ? `$${denName(t.den)} ${Math.floor(S.chips[drag.d] / k)}개로` : `${k}개가 있어야 된다`; }
  });
  const endDrag = e => {
    if (!drag) return; const g = drag; drag = null; unhint(); if (!g.el) return; g.el.remove(); setTimeout(() => { dragged = false; }, 0); if (e.type === 'pointercancel' || !['bet', 'shop'].includes(phase)) return; const t = dropAt(e); if (!t) return; if (t.cell) return R.chance(S, t.cell) ? put(t.cell, g.d) : say('판에 그 번호가 없다'); if (t.den === g.d) return;
    const n = R.exchange(S, g.d, t.den); if (!n) { tone(160, .12, 'square', .06); return say(`$${denName(g.d)} ${t.den / g.d}개가 있어야 $${denName(t.den)} 1개가 된다`); }
    const was = phase; phase = 'wait'; const show = Math.min(n, 25); rain({ [t.den]: show }, [e.clientX, e.clientY]).then(() => { phase = was; tray(); }); say(`$${denName(t.den)} 칩 ${n}개로 바꿨다`);
  };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  $('cv').addEventListener('click', e => {
    if (!S) return; const p = W.pocketAt(e.clientX, e.clientY); if (!p) return;
    if (phase === 'target' && p.zero && ['red', 'black', 'num', 'rm'].includes(target.k)) return say('초록 0은 하우스 칸이라 못 바꾼다. 좁히기는 된다');
    if (phase === 'target' && !busyShop && target.ids.length < target.pick) { const i = target.ids.indexOf(p.id); if (i >= 0) { target.ids.splice(i, 1); W.pick.delete(p.id); } else { target.ids.push(p.id); W.pick.add(p.id); } tone(600 + 120 * target.ids.length, .07, 'triangle', .12); picking(); if (target.ids.length === target.pick) { if (target.k === 'num') pickNum(); else apply(); } return; }
    if (['bet', 'shop', 'relic'].includes(phase)) say(p.junk ? '꽝 칸: 칩이 안 맞는다' : p.zero && !p.coat && !p.bonus ? '초록 0: 0번에 건 칩만 맞는다' : `${p.num}번 ${{ red: '빨강', black: '검정', green: '초록' }[p.color]}: ${p.bonus ? '상금 한도의 ' + p.bonus + '%' : '상금 없음'}${p.size !== 'mid' ? R.sizeOf(S, p) === 'wide' ? ', 넓은 칸' : ', 좁은 칸' : ''}${p.coat ? `, ${R.COATS[p.coat].n} (${R.COATS[p.coat].d})` : ''}`);
  });
  // 공이 도는 동안 누르면 바로 결과를 보여 준다
  addEventListener('pointerdown', e => { if (W.skip && !e.target.closest('#side,#relics,#over')) W.skip(); });
  addEventListener('keydown', e => { if (!$('over').hidden) return; if (phase === 'nudge' && choose) { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0, ' ': 0 }[e.key]; if (n !== undefined && !e.repeat) { e.preventDefault(); choose(n); } } else if (phase === 'bet' && e.key === ' ' && !e.repeat && R.staked(S)) { e.preventDefault(); shoot(); } else if (e.key === ' ' && W.skip && !e.repeat) { e.preventDefault(); W.skip(); } });
  const opts = () => { $('fast').textContent = `배속 ×${speed}`; $('mute').textContent = mute ? '소리 꺼짐' : music ? '소리 켜짐' : '효과음만'; };

  Promise.all([...Object.keys(ART).map(bake), document.fonts.load('700 24px Galmuri11', '룰렛 0123').catch(() => 0)]).then(() => { opts(); start(); intro(); });
  const intro = () => overlay(`<h1>명당 룰렛</h1><ol><li>칩을 골라 베팅판에 놓고 공을 쏜다. 다음부터는 같은 자리에 한도까지 알아서 걸린다.</li><li>색과 홀짝은 2배, 가로줄은 3배, 검정 홀수 같은 조합은 4배, 번호는 20배로 돌아온다. 번호마다 빨강과 검정이 한 칸씩 있다. 초록 0은 하우스 칸이다.</li><li>집주인에게 자릿세를 ${R.TERMS}번 내면 이긴다. 첫 납부는 베팅 ${R.GAPS[0]}번 뒤이고, 못 내면 쫓겨난다. 돈이 되면 일찍 내도 되고, 남긴 베팅 수만큼 무료 리셋을 받는다.</li><li>상점은 언제든 연다. 납부하면 물건이 바뀌고, 베팅 ${R.FREE}번마다 무료 리셋이 하나씩 쌓인다.</li><li>베팅 ${R.FREE}번마다 한 번, 공을 옆 칸으로 밀 수 있다. 납부해도 다시 채워진다.</li><li>같은 색이 이어지거나 같은 번호, 이어진 번호가 나오면 배율이 붙는다.</li><li>납부 사이마다 한 번 큰판을 연다. 한도 ${R.BIG}배에 공을 하나 더 던진다.</li></ol><button class="go" data-pick>시작</button>`);
}
