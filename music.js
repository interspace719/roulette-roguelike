/* 배경음. 음원 파일 없이 그때그때 연주한다. 카지노 재즈: 12마디 단조 블루스 스윙.
   걷는 콘트라베이스, 손가락 튕기기, 라이드 심벌 위에서 약음기 낀 트럼펫과 피아노가 두 마디짜리 악구를 주고받는다.
   밝은 화음, 맑은 종소리, 긴 메아리는 해변 라운지처럼 들려서 쓰지 않는다. */
{
  const BPM = 126, BEAT = 60 / BPM, BAR = BEAT * 4, hz = m => 440 * 2 ** ((m - 69) / 12);
  // [걷는 베이스 네 음, 화음(미디 번호)]
  const CH = {
    Am: [[45, 48, 52, 54], [55, 60, 64, 66]], Am2: [[45, 43, 42, 40], [55, 60, 64, 66]], A7: [[45, 49, 52, 51], [55, 61, 64, 70]],
    Dm: [[50, 53, 57, 56], [53, 57, 60, 64]], Dm2: [[50, 48, 47, 46], [53, 57, 60, 64]],
    F7: [[41, 45, 48, 42], [57, 60, 63, 67]], E7: [[40, 44, 47, 46], [56, 62, 67, 71]],
  };
  const FORM = ['Am', 'Am2', 'Am', 'A7', 'Dm', 'Dm2', 'Am', 'Am2', 'F7', 'E7', 'Am', 'E7'], LEN = FORM.length;
  // 마디마다 [8분음표 자리, 음, 길이(8분음표)]. 악구 뒤의 빈자리는 관악기가 받아친다
  const ASK = [[0, 69, 1], [1, 72, 1], [2, 74, 1], [3, 75, 2], [5, 74, 1], [6, 72, 1], [7, 69, 1]], REPLY = [[1, 67, 1], [2, 69, 3]];
  const HOOK = [
    ASK, REPLY, ASK, [[1, 73, 1], [2, 76, 3]],
    [[0, 74, 1], [1, 77, 1], [2, 79, 1], [3, 80, 2], [5, 79, 1], [6, 77, 1], [7, 74, 1]], [[1, 72, 1], [2, 74, 3]], ASK, REPLY,
    [[0, 72, 1], [2, 75, 1], [3, 72, 2], [6, 69, 1]], [[0, 71, 1], [1, 74, 1], [2, 71, 1], [3, 68, 3]], [[0, 69, 1], [1, 72, 1], [3, 69, 3]], [],
  ];
  // 네 바퀴의 편성. 트럼펫, 피아노, 베이스와 손가락만, 다 같이
  const PLAN = [{ lead: 'horn', ride: .8 }, { lead: 'piano', ride: 1, stab: 1 }, { lead: null, ride: 0 }, { lead: 'horn', ride: 1, stab: 1 }];
  // 8분음표 자리의 시각. 뒷박을 늦춰 스윙을 만든다
  const at = s => (Math.floor(s / 2) + (s % 2 ? .66 : 0)) * BEAT;

  function voice(ctx, out, t, f, d, v, type, attack = .008, cut = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; o.connect(q).connect(g); } else o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02);
  }
  // 약음기 낀 관악기: 콧소리 대역만 남기고 살짝 아래에서 밀어 올린다
  function horn(ctx, out, t, m, d, v) {
    const o = ctx.createOscillator(), q = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(m - .6), t); o.frequency.exponentialRampToValueAtTime(hz(m), t + .06);
    q.type = 'bandpass'; q.frequency.value = 1250; q.Q.value = .9; l.type = 'lowpass'; l.frequency.value = 2600; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .025); g.gain.setValueAtTime(v, t + d * .6); g.gain.linearRampToValueAtTime(.0001, t + d); o.connect(q).connect(l).connect(g).connect(out); o.start(t); o.stop(t + d + .02);
  }
  const piano = (ctx, out, t, m, d, v) => { voice(ctx, out, t, hz(m), d, v, 'triangle', .003, 2400); voice(ctx, out, t, hz(m) * 2.003, d * .45, v * .3, 'triangle', .002, 3000); };
  let hiss = null;
  function brush(ctx, out, t, d, v, f, sharp = .7) {
    if (!hiss || hiss.sampleRate !== ctx.sampleRate) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const c = hiss.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = sharp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .7, d + .02);
  }
  // n번째 마디를 t부터 연주한다
  function bar(ctx, out, t, n, mood) {
    const i = n % LEN, plan = PLAN[Math.floor(n / LEN) % 4], [walk, notes] = CH[FORM[i]], boss = mood === 'boss', tense = mood === 'big';
    // 콘트라베이스: 줄을 뜯는 소리와 몸통
    (tense ? [walk[0]] : walk).forEach((m, k) => { const b = t + k * BEAT; voice(ctx, out, b, hz(m), tense ? BAR * .9 : BEAT * .85, .2, 'triangle', .006, 750); brush(ctx, out, b, .03, .05, 900); });
    for (const k of [1, 3]) brush(ctx, out, t + k * BEAT, .07, .3, 2300, 3);
    if (tense) { for (const k of [0, 2]) for (const e of [0, .24]) voice(ctx, out, t + k * BEAT + e, 52, .22, .3, 'sine', .008); return; }
    const ride = boss ? 1.1 : plan.ride;
    if (ride) { for (const s of [0, 2, 3, 4, 6, 7]) brush(ctx, out, t + at(s), s % 2 ? .07 : .16, (s % 4 === 2 ? .05 : .035) * ride, 7000); voice(ctx, out, t, 60, .15, .12 * ride, 'sine', .004); }
    // 피아노 반주는 뒷박에 짧게 끊는다
    for (const s of i % 2 ? [3, 6] : [1, 5]) notes.forEach(m => piano(ctx, out, t + at(s), m, .22, .028));
    if (plan.lead) for (const [s, m, l] of HOOK[i]) plan.lead === 'horn' ? horn(ctx, out, t + at(s), m, l * BEAT * .46, .15) : piano(ctx, out, t + at(s), m, .3 + l * .2, .1);
    // 관악기 받아치기
    if ((plan.stab || boss) && i % 2) for (const s of i === LEN - 1 ? [0, 3, 6] : [5, 7]) notes.slice(1).forEach(m => horn(ctx, out, t + at(s), m, .15, .055));
    if (boss) for (const s of [0, 3]) horn(ctx, out, t + at(s), walk[0], .3, .16);
  }
  // 작은 방의 짧은 울림과 전체 필터. 상점에서는 옆방에서 들리는 것처럼 먹먹해진다
  function rack(ctx) {
    const input = ctx.createGain(), low = ctx.createBiquadFilter(), vol = ctx.createGain(), hush = ctx.createGain(), echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain(), soft = ctx.createBiquadFilter(), press = ctx.createDynamicsCompressor();
    low.type = soft.type = 'lowpass'; low.frequency.value = 5200; soft.frequency.value = 1600; echo.delayTime.value = .07; back.gain.value = .35; wet.gain.value = .16; press.threshold.value = -16; press.ratio.value = 3;
    input.connect(low); low.connect(press); low.connect(echo); echo.connect(soft).connect(back).connect(echo); soft.connect(wet).connect(press); press.connect(vol).connect(hush).connect(ctx.destination); return { input, low, vol, hush };
  }
  const CUT = { shop: 1000, big: 1500 }, LEVEL = 1.1;
  let ctx = null, r = null, n = 0, t = 0, mood = 'relic', on = true;
  const live = () => on && !document.hidden;
  const level = () => { if (r) r.vol.gain.setTargetAtTime(live() ? LEVEL : 0, ctx.currentTime, .15); };
  window.Music = {
    bar, rack, BAR, LEVEL,
    start(c) { if (ctx) return; ctx = c; r = rack(c); r.vol.gain.value = 0; t = c.currentTime + .1; level(); setInterval(() => { if (!live() || ctx.state !== 'running') return; if (t < ctx.currentTime) t = ctx.currentTime + .1; while (t < ctx.currentTime + .5) { bar(ctx, r.input, t, n++, mood); t += BAR; } }, 120); },
    mood(k) { mood = k; if (r) r.low.frequency.setTargetAtTime(CUT[k] || 5200, ctx.currentTime, .25); },
    set(v) { on = v; level(); },
    // 효과음이 앞으로 나오게 잠깐 비켜 준다. v는 남기는 크기, sec은 바뀌는 데 걸리는 시간
    duck(v, sec = .08) { if (r) r.hush.gain.setTargetAtTime(v, ctx.currentTime, sec / 3); },
  };
  document.addEventListener('visibilitychange', level);
}
