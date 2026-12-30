// 난이도 봇. 실행: node sim.js [덱마다 판 수]. 자릿세 다시 맞추기: node sim.js 1000 tune
require('./logic.js');
const K = +process.argv[2] || 1000, rnd = Math.random, any = a => a[rnd() * a.length | 0];
const NAMES = { duo: '색+홀짝', color: '색', parity: '홀짝', both: '조합', third: '가로줄', num: '번호' }, DECKS = Object.keys(NAMES);
// 사람 흉내: 밀기를 놓침, 물건을 안 사고 넘김, 엉뚱한 칸에 바름, 같은 번호를 고집함, 좋은 유물을 알아봄
const PEOPLE = { '봇': { miss: 0, skip: 0, blur: 0, stick: 0, rel: 0 }, '처음': { miss: .5, skip: .5, blur: .6, stick: .9, rel: 0 }, '보통': { miss: .2, skip: .3, blur: .3, stick: .7, rel: .4 }, '익숙': { miss: .05, skip: .1, blur: .1, stick: .3, rel: .8 } };
let V = null; // 유물마다 깬 비율. 있으면 rel 확률로 좋은 것을 고른다

// 한 판. stop번째 납부에 닿으면 가진 돈만 적고 멈춘다. t는 떨어진 납부, 11이면 다 깸
function play(deck, H, stop) {
  const S = R.newGame(rnd), raw = [], st = { buys: 0, spins: 0, close: 0 }; let mine = [];
  const kinds = deck === 'duo' ? ['color', 'parity'] : [deck], keys = Object.keys(R.KEYS).filter(k => kinds.includes(R.KEYS[k][0]));
  const plan = () => Object.keys(S.bets).length ? S.bets : S.last;
  const value = p => p.junk || p.zero ? -1 : Object.keys(plan()).reduce((s, k) => s + (R.match(S, k, p) ? plan()[k].reduce((a, b) => a + b, 0) / R.limit(S) * R.betVal(S, k) : 0), 0) + (p.coat ? .8 : 0) + p.bonus / 100;
  const best = () => keys.map(k => [k, R.chance(S, k) * R.betVal(S, k) + rnd() * .01 + (mine.includes(k) && rnd() < H.stick && R.chance(S, k) ? 9 : 0)]).sort((a, b) => b[1] - a[1]).map(b => b[0]);
  const relic = () => {
    const o = R.rollRelics(S, rnd), smart = V && rnd() < H.rel, score = id => V[id] || 0; if (smart) o.sort((a, b) => score(b) - score(a)); const id = smart ? o[0] : any(o);
    if (S.relics.length >= R.SLOTS) { const worst = smart ? S.relics.slice().sort((a, b) => score(a.id) - score(b.id))[0].id : null; if (!smart || score(worst) >= score(id)) return R.gain(S, R.change(S, R.skipGain(S))); R.drop(S, worst); }
    R.addRelic(S, id, rnd);
  };
  const shop = () => {
    const m = R.money(S), part = R.left(S) > 3 ? .5 : .75, floor = Math.max(m * part, 1.2 * R.limitOf(S.term), R.left(S) <= 2 && m >= R.goal(S) ? R.goal(S) : 0), ok = c => rnd() >= H.skip && R.money(S) - c >= floor, buy = c => { R.pay(S, c); S.buys++; st.buys++; };
    for (const o of S.shop.bets) if (kinds.includes(o.k) && ok(R.betPrice(S, o.k))) { buy(R.betPrice(S, o.k)); S.up[o.k]++; }
    const top = best()[0], paint = deck === 'both' ? (top[0] === 'r' ? 'red' : 'black') : ['color', 'duo'].includes(deck) ? best().find(k => R.KEYS[k][0] === 'color') : '';
    for (const o of S.shop.ups) { const u = R.UPS[o.k], dye = ['red', 'black'].includes(o.k); if (['thin', 'swap', 'num'].includes(o.k) || dye && o.k !== paint || !ok(R.upPrice(S, o.k))) continue; const ids = S.wheel.filter(p => !p.temp && !p.zero).map(p => [p.id, (dye ? -1 : 1) * value(p) + (rnd() - .5) * (rnd() < H.blur ? 50 : .1)]).sort((a, b) => b[1] - a[1]).slice(0, u.pick).map(p => p[0]); buy(R.upPrice(S, o.k)); R.applyUp(S, o.k, ids); }
    if (!S.shop.cut && S.wheel.length > R.MIN_POCKETS && ok(R.removePrice(S))) { buy(R.removePrice(S)); R.remove(S, S.wheel.filter(p => !p.zero && !p.temp).sort((a, b) => value(a) - value(b))[0].id); }
  };
  R.rollShop(S, rnd); relic();
  for (;;) {
    if (S.big === '' && R.left(S) === 1) R.toggleBig(S); const b = best(); mine = deck === 'duo' ? [b.find(k => R.KEYS[k][0] === 'color'), b.find(k => R.KEYS[k][0] === 'parity')] : deck === 'num' ? b.slice(0, 2) : b.slice(0, 1);
    R.fill(S, Object.fromEntries(mine.map(k => [k, [1]]))); const T = R.startSpin(S); st.spins++;
    while (T.balls.length < T.need) {
      let id = R.aim(S, rnd);
      while (R.nudgesLeft(S) > 0 && rnd() >= H.miss) { const pay = i => { const c = R.combo(S, T.prev, [...T.balls, i]); return value(R.pocket(S, i)) * (c ? R.comboX(S, c, [...T.prev, ...T.balls, i]) : 1); }, h = pay(id), l = pay(R.beside(S, id, -1)), r = pay(R.beside(S, id, 1)); if (Math.max(l, r) <= h + .8) break; id = R.nudge(S, T, id, l > r ? -1 : 1); }
      R.land(S, T, id, rnd);
    }
    R.finish(S, T, rnd); const due = R.due(S), m = R.money(S);
    if (m < R.unit(S)) { raw[S.term] = 0; return { S, raw, st, t: S.term }; }
    if (due) { raw[S.term] = m; const g = R.goal(S); if (S.term === stop) return { S, raw, st, t: S.term }; if (Math.abs(m / g - 1) < .3) st.close++; if (m < g) return { S, raw, st, t: S.term }; if (S.term === R.TERMS) return { S, raw, st, t: 11 }; R.payRent(S); }
    R.advance(S, rnd); if (due) { relic(); shop(); } while (S.free) { R.reroll(S, rnd); shop(); }
  }
}
const q = (v, p) => v.slice().sort((a, b) => a - b)[v.length * p | 0] || 0, pc = x => (x * 100).toFixed(0).padStart(3) + '%', run = (deck, H, n = K) => Array.from({ length: n }, () => play(deck, H));
if (process.argv[3] === 'tune') {
  // 납부마다 이만큼 떨어지게 자릿세를 정한다
  const FAIL = (process.argv[4] || '.04,.06,.07,.08,.08,.08,.08,.08,.08,.08').split(',').map(Number), nice = v => { const p = 10 ** Math.floor(Math.log10(v)) / 20; return Math.max(5, Math.round(v / p) * p); };
  for (let t = 1; t <= R.TERMS; t++) { R.RENT[t - 1] = Infinity; const v = []; for (let i = 0; v.length < K && i < K * 6; i++) { const p = play(any(DECKS), PEOPLE['봇'], t); if (p.raw[t] !== undefined && p.t === t) v.push(p.raw[t]); } R.RENT[t - 1] = nice(q(v, FAIL[t - 1])); }
  console.log('RENT', JSON.stringify(R.RENT));
}
const all = DECKS.flatMap(d => run(d, PEOPLE['봇'])), win = {}, seen = {}; for (const p of all) for (const r of p.S.relics) { seen[r.id] = (seen[r.id] || 0) + 1; win[r.id] = (win[r.id] || 0) + (p.t > 10); } V = Object.fromEntries(Object.keys(seen).map(k => [k, win[k] / seen[k]]));
console.log('봇 전체', pc(all.filter(p => p.t > 10).length / all.length), '| 산 물건', (all.filter(p => p.t > 10).reduce((a, p) => a + p.st.buys, 0) / all.filter(p => p.t > 10).length).toFixed(0));
for (const who of (process.env.WHO || Object.keys(PEOPLE).join()).split(',')) for (const d of DECKS) { const x = run(d, PEOPLE[who]), w = x.filter(p => p.t > 10), e = w.map(p => p.raw[10] / R.RENT[9]); console.log(who, NAMES[d].padEnd(5), '깸', pc(w.length / x.length), '| 통과', Array.from({ length: 10 }, (_, i) => pc(x.filter(p => p.t > i + 1).length / x.length)).join(''), '| 깼을 때 돈/자릿세', q(e, .5).toFixed(1), q(e, .9).toFixed(1)); }
