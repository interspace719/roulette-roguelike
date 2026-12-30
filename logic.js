/* 시제품. 룰렛 규칙과 숫자만 있다. 화면을 모르므로 sim.js 가 그대로 불러 쓴다.
   판의 칸이 덱이다. 칩이 곧 돈이다. 한 판에 공 하나를 쏘고, 배당은 진짜 룰렛처럼 색 2배, 가로줄 3배, 번호 20배다. 유물과 족보가 거기에 배율을 곱한다.
   납부 10번을 다 내면 이긴다. 첫 납부는 베팅 5번 뒤이고 간격이 10번까지 조금씩 길어진다. 못 내면 진다. 짝수 번째 납부 직전 베팅 3번은 보스다.
   상점은 언제든 연다. 납부할 때마다 물건이 바뀌고, 베팅 4번마다 무료 리셋이 하나씩 쌓인다. */
(function (root) {
  const TERMS = 10, FREE = 4, BOSS = 3, BALLS = 1, SLOTS = 5, NUMS = 20, MIN_POCKETS = 14, MAX_BALLS = 9, START = 100;
  // 한 판에 걸 수 있는 돈(한도), 납부일에 내는 자릿세, 상점 값. 값은 한도의 몇 배인지로 적는다
  // term은 몇 번째 납부인지다. GAPS는 그 납부까지 거는 횟수, RENT는 달러 그대로다
  const GAPS = [5, 5, 6, 7, 7, 8, 8, 9, 10, 10];
  const LIMITS = [10, 25, 60, 150, 400, 1000, 2500, 6000, 15000, 40000], RENT = [50, 150, 550, 2000, 9000, 35000, 140000, 500000, 2000000, 8000000], PRICE = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5], TIERS = 6;
  const DENS = []; for (let p = 1; p < 1e21; p *= 1000) DENS.push(p, 5 * p, 25 * p, 100 * p, 500 * p);

  // 베팅: 맞은 칩이 몇 배로 돌아오는지(배당), 강화 한 번에 오르는 양
  const BETS = {
    color: { n: '색', base: 2, up: .2 }, parity: { n: '홀짝', base: 2, up: .2 }, half: { n: '큰 수 작은 수', base: 2, up: .2 },
    both: { n: '색과 홀짝 조합', base: 4, up: .2 }, third: { n: '가로줄', base: 3, up: .4 }, num: { n: '번호', base: 20, up: 3 },
  };
  // 공 하나가 색과 홀짝에 건 칩을 둘 다 맞히면 더하는 배율
  const DUO = .2;
  // 큰판: 납부 사이마다 한 번, 그 판만 한도가 BIG배가 되고 공을 하나 더 던진다. S.big은 '' 안 씀, 'on' 켬, 'used' 씀
  const BIG = 3;
  const KEYS = {
    red: ['color', '빨강'], black: ['color', '검정'], odd: ['parity', '홀수'], even: ['parity', '짝수'], low: ['half', '1~10'], high: ['half', '11~20'],
    ro: ['both', '빨강 홀수'], re: ['both', '빨강 짝수'], bo: ['both', '검정 홀수'], be: ['both', '검정 짝수'],
    t1: ['third', '1~6'], t2: ['third', '7~13'], t3: ['third', '14~20'],
  };
  for (let i = 1; i <= NUMS; i++) KEYS['n' + i] = ['num', i + '번'];
  KEYS.n0 = ['num', '0번'];

  const COATS = {
    silver: { n: '은박', d: '한도의 30%를 상금으로 준다' }, gold: { n: '금박', d: '이 칸에 맞은 칩은 2배로 돌아온다' }, ring: { n: '나이테', d: '들어갈 때마다 칸 상금이 영구히 한도의 +8%' },
    holo: { n: '홀로', d: '배율 +0.5' }, ink: { n: '번진 잉크', d: '양옆 칸도 함께 맞은 것으로 친다' }, aurora: { n: '오로라', d: '배율 ×1.3' },
    glaze: { n: '유약', d: '배율 ×1.6. 4분의 1 확률로 벗겨진다' }, spring: { n: '용수철', d: '공을 1개 더 쏜다' }, rainbow: { n: '무지개', d: '모든 베팅에 맞는다' },
  };
  // 칸 강화. pick은 고르는 칸 수
  const UPS = {
    red: { n: '빨강 물감', d: '칸 3개를 빨강으로 칠한다', pick: 3, price: 3, w: 9 }, black: { n: '검정 물감', d: '칸 3개를 검정으로 칠한다', pick: 3, price: 3, w: 9 },
    wide: { n: '칸 넓히기', d: '칸 1개가 2배 넓어진다', pick: 1, price: 4, w: 10 }, thin: { n: '칸 좁히기', d: '칸 2개가 절반으로 좁아진다', pick: 2, price: 3, w: 7 },
    num: { n: '번호 스티커', d: '칸 1개의 번호를 바꾼다', pick: 1, price: 3, w: 7 }, dup: { n: '칸 복제', d: '칸 1개를 복제해 옆에 끼운다', pick: 1, price: 5, w: 8 },
    swap: { n: '자리 바꾸기', d: '칸 2개의 자리를 서로 바꾼다', pick: 2, price: 2, w: 5 },
    silver: { coat: 1, pick: 2, price: 3, w: 9 }, gold: { coat: 1, pick: 2, price: 3, w: 6 }, ring: { coat: 1, pick: 1, price: 3, w: 8 }, holo: { coat: 1, pick: 2, price: 4, w: 9 },
    ink: { coat: 1, pick: 1, price: 5, w: 8, from: 2 }, aurora: { coat: 1, pick: 1, price: 5, w: 7, from: 2 }, glaze: { coat: 1, pick: 1, price: 5, w: 6, from: 3 },
    spring: { coat: 1, pick: 1, price: 6, w: 6, from: 3 }, rainbow: { coat: 1, pick: 1, price: 6, w: 5, from: 3 },
  };
  for (const k in UPS) if (UPS[k].coat) { UPS[k].n = COATS[k].n; UPS[k].d = `칸 ${UPS[k].pick}개에 바른다. ${COATS[k].d}`; }

  const RARITY = { c: '일반', u: '고급', r: '희귀', l: '전설' };
  const RELICS = {
    lane: { n: '외길', r: 'c', d: '한 곳에만 한도까지 걸면 배율 ×1.25' },
    diet: { n: '편식', r: 'c', d: '최근 공 3개가 모두 홀수거나 모두 짝수면 배율 ×1.6' },
    fickle: { n: '변덕쟁이', r: 'c', d: '밀기 +1번. 밀면 이번 판 배율 +0.5' },
    save: { n: '아낀 보람', r: 'c', d: '밀기를 안 쓴 판은 배율 +0.2' },
    bare: { n: '빈손', r: 'c', d: '밀기를 못 하는 대신 배율 ×1.3' },
    first: { n: '첫 끗발', r: 'c', d: '납부하고 첫 판에 맞은 칩은 3배로 돌아온다' },
    last: { n: '막차', r: 'c', d: '납부 직전 판에 맞은 칩은 3배로 돌아온다' },
    junk: { n: '고물상', r: 'c', d: '꽝 칸 2개를 끼운다. 꽝에 들어가면 한도의 2배를 상금으로 받는다' },
    near: { n: '이웃사촌', r: 'c', d: '지난 공에서 세 칸 안에 떨어지면 배율 +0.4' },
    bun: { n: '식어가는 붕어빵', r: 'c', d: '배율 ×2. 한 판마다 0.05씩 식는다' },
    hand: { n: '여분의 손', r: 'c', d: '밀기 +1번' },
    pig: { n: '돼지 저금통', r: 'c', d: '자릿세를 25% 깎는다' },
    hot: { n: '빨간 맛', r: 'c', d: '빨강 칸에 들어가면 배율 +0.2' },
    inkpot: { n: '먹물', r: 'c', d: '검정 칸에 들어갈 때마다 한도의 15%를 상금으로 받는다' },
    ants: { n: '개미 군단', r: 'c', d: '6 이하 번호에 들어갈 때마다 한도의 25%를 상금으로 받는다' },
    patina: { n: '손때', r: 'c', g: 1, d: '들어간 칸의 상금이 영구히 한도의 +5%' },
    saving: { n: '정기 적금', r: 'c', g: 1, d: '베팅 4번마다 배율이 영구히 +0.07' },
    grudge: { n: '와신상담', r: 'c', g: 1, d: '칩이 안 맞은 공마다 배율이 영구히 +0.02' },
    well: { n: '한 우물', r: 'c', g: 1, d: '지난 판과 똑같은 곳에 걸 때마다 배율 +0.03씩 쌓인다. 옮기면 절반' },
    twins: { n: '쌍둥이 자리', r: 'u', d: '쌍둥이 족보의 배율이 1.5배' },
    furnace: { n: '바늘구멍', r: 'u', d: '좁은 칸에 들어갈 때마다 배율 ×1.5' },
    paddle: { n: '넓은 마당', r: 'u', d: '넓은 칸에 들어갈 때마다 한도의 30%를 상금으로 받는다' },
    wallet: { n: '두둑한 지갑', r: 'u', d: '가진 돈이 한도의 5배가 될 때마다 배율 +0.1. 1까지' },
    guest: { n: '일곱 번째 손님', r: 'u', d: '공 7개마다 한 번 배율 ×2' },
    ice: { n: '살얼음', r: 'u', d: '배율 ×1.7. 한 판마다 20분의 1 확률로 깨진다' },
    luck: { n: '액땜', r: 'u', d: '베팅 4번마다 한 번, 빗나가면 공을 공짜로 1개 더 던진다' },
    flip: { n: '물구나무', r: 'u', d: '좁은 칸은 넓어지고 넓은 칸은 좁아진다' },
    stair: { n: '계단 오르기', r: 'u', d: '지난 공보다 큰 번호가 나오면 배율 ×1.3' },
    echo: { n: '메아리', r: 'u', d: '최근 공 3개가 들어갔던 칸에 또 들어가면 두 번 계산한다' },
    seven: { n: '쌍둥이 공', r: 'r', d: '공을 한 번에 1개 더 던진다. 맞은 공마다 따로 돌아온다' },
    carry: { n: '반값 보험', r: 'r', d: '빗나가면 건 돈의 절반을 돌려받는다' },
    copy: { n: '복사기', r: 'r', d: '족보가 나온 공을 한 번 더 계산한다' },
    allin: { n: '올인 허가증', r: 'r', d: '한도가 60% 늘어난다' },
    magnet: { n: '자석 구슬', r: 'r', d: '칩을 건 번호의 칸이 2배 넓어진다' },
    snow: { n: '눈덩이', r: 'l', g: 1, d: '족보가 나올 때마다 배율이 영구히 ×0.05씩 커진다' },
    trio: { n: '공 세례', r: 'l', d: '공을 한 번에 2개 더 던진다. 맞은 공마다 따로 돌아온다' },
    prism: { n: '프리즘', r: 'l', d: '초록 0까지 모든 칸을 빨강이면서 검정으로 친다' },
    // o: 번호에 안 건 판에서만 듣는다
    tint: { n: '색안경', r: 'c', o: 1, d: '색을 맞히면 배율 +0.25' },
    painter: { n: '페인트공', r: 'c', o: 1, d: '한 색이 12칸 이상일 때 그 색을 맞히면 배율 +0.4' },
    signal: { n: '신호등', r: 'u', o: 1, d: '지난 공과 다른 색으로 맞히면 배율 ×1.4' },
    minor: { n: '소수파', r: 'u', o: 1, d: '판에 더 적은 색을 맞히면 배율 ×1.6' },
    spread: { n: '번지는 물감', r: 'r', o: 1, d: '베팅 4번마다 한 번, 색을 맞히면 옆 칸 하나가 그 색이 된다' },
    mate: { n: '짝꿍', r: 'c', o: 1, d: '홀짝을 맞히면 배율 +0.25' },
    chop: { n: '젓가락', r: 'c', o: 1, d: '짝수를 맞히면 한도의 20%를 상금으로 받는다' },
    loner: { n: '외톨이', r: 'c', o: 1, d: '홀수를 맞히면 배율 +0.2. 지난 공이 짝수였으면 +0.5' },
    rabbit: { n: '두 마리 토끼', r: 'u', o: 1, d: '색과 홀짝에 건 칩을 둘 다 맞히면 붙는 배율이 +0.2 대신 +0.6' },
    scale: { n: '저울', r: 'r', o: 1, d: '홀수 칸과 짝수 칸 수가 같을 때 홀짝을 맞히면 배율 ×1.6' },
    ember: { n: '불씨', r: 'c', o: 1, d: '한 색 족보가 2번 연속부터 나온다' },
    domino: { n: '도미노', r: 'c', o: 1, d: '한 색 족보가 나올 때마다 한도의 50%를 상금으로 받는다' },
    roll: { n: '연승 가도', r: 'u', o: 1, g: 1, d: '연달아 맞힐 때마다 배율 +0.1씩 쌓인다. 0.6까지. 빗나가면 0' },
    pin: { n: '안전핀', r: 'u', o: 1, d: '납부 사이마다 한 번, 끊긴 색 연속을 이어 준다' },
    devote: { n: '일편단심', r: 'l', o: 1, d: '같은 색이 5번 이상 이어져 있으면 공을 1개 더 쏜다' },
  };
  for (const k in RELICS) if (RELICS[k].o) RELICS[k].d += '. 번호에 걸면 쉰다';
  const BOSSES = {
    guard: { n: '단속반', d: '공을 밀 수 없다' }, miser: { n: '짠돌이', d: '한도가 40% 줄어든다' }, crowd: { n: '꽝 손님', d: '납부할 때까지 꽝 칸 4개가 끼어든다' },
    blind: { n: '색맹', d: '색과 색 조합에 건 칩은 맞아도 돌아오지 않는다' }, dizzy: { n: '어지럼증', d: '공을 쏠 때마다 칸 순서가 뒤섞인다' },
  };
  // 족보: 이번 공과 최근에 나온 공으로 만든다. 가장 높은 것 하나만 쓴다. 한 색은 3번 연속부터이고 이어질수록 STREAK씩 커진다
  const COMBOS = { mono: { n: '한 색', x: 1.3 }, pair: { n: '쌍둥이', x: 1.5 }, run: { n: '이어진 셋', x: 2.5 }, triple: { n: '세쌍둥이', x: 4 } }, STREAK = .2, STREAK_MAX = 2.5;

  const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weighted = (list, w, rnd) => { let x = rnd() * list.reduce((s, k) => s + w(k), 0); for (const k of list) { x -= w(k); if (x < 0) return k; } return list[list.length - 1]; };
  const has = (S, id) => S.relics.find(r => r.id === id);
  // 번호에 걸면 쉬는 유물용. 지금 들으면 유물을, 쉬면 undefined를 준다
  const awake = (S, id) => Object.keys(S.bets).some(k => KEYS[k][0] === 'num') ? undefined : has(S, id);
  const limitOf = t => t <= TERMS ? LIMITS[t - 1] : LIMITS[TERMS - 1] * 2.5 ** (t - TERMS), baseLimit = S => limitOf(S.term), at = (A, t) => A[Math.min(t, TERMS) - 1];
  // 쓰는 칩 단위 6개. 제일 작은 단위가 모든 금액의 최소 단위다
  const unitOf = r => DENS.findLast(d => d === 1 || d <= limitOf(r) / 50), unit = S => unitOf(S.term), dens = S => { const i = DENS.indexOf(unit(S)); return DENS.slice(i, i + TIERS); };
  const roundTo = (S, v) => Math.round(v / unit(S)) * unit(S);
  const goal = S => Math.ceil(at(RENT, S.term) * 4 ** Math.max(0, S.term - TERMS) * (has(S, 'pig') ? .75 : 1) / unit(S)) * unit(S);
  const left = S => at(GAPS, S.term) - S.spin, due = S => left(S) <= 0;
  const isBoss = S => S.bossing;
  const bossOn = (S, id) => isBoss(S) && S.boss === id;
  const junk = (S, temp) => ({ id: S.nid++, num: 0, color: '', size: 'mid', coat: '', bonus: 0, junk: true, temp });
  const insert = (S, p, rnd) => S.wheel.splice(rnd() * (S.wheel.length + 1) | 0, 0, p);

  function newGame(rnd) {
    // 색은 번갈아 놓고, 색과 홀짝의 네 조합이 5칸씩 되게 번호를 나눈다
    const pool = [1, 0].map(o => shuffle(Array.from({ length: NUMS }, (_, i) => i + 1).filter(n => n % 2 === o), rnd)), cut = NUMS / 4, sides = [[...pool[0].slice(0, cut), ...pool[1].slice(cut)], [...pool[0].slice(cut), ...pool[1].slice(0, cut)]].map(a => shuffle(a, rnd)), nums = Array.from({ length: NUMS }, (_, i) => sides[i % 2][i >> 1]), zero = { id: NUMS, num: 0, zero: true, color: 'green', size: 'mid', coat: '', bonus: 0 };
    const S = {
      term: 1, spin: 0, turn: 0, free: 0, bossing: false, spent: 0, thrown: 0, best: 0, nid: NUMS + 1, wheel: nums.map((num, id) => ({ id, num, color: id % 2 ? 'black' : 'red', size: 'mid', coat: '', bonus: 0 })),
      chips: {}, bets: {}, last: {}, lastKeys: '', relics: [], up: { color: 0, parity: 0, both: 0, half: 0, third: 0, num: 0 }, boss: ['guard', 'miser', 'crowd'][rnd() * 3 | 0], recent: [], nudged: 0, lucky: false, pinned: false, buys: 0, big: '', rolls: 0, shop: null,
    };
    S.wheel.splice(rnd() * (NUMS + 1) | 0, 0, zero); S.chips = change(S, START, 14); return S;
  }

  // 칩 통: {단위: 개수}. 가진 돈은 언제나 칩의 합이다
  const money = S => Object.keys(S.chips).reduce((a, d) => a + d * S.chips[d], 0);
  // 금액을 칩으로 바꾼다. want는 되도록 채울 칩 개수
  function change(S, amount, want = 0) {
    const ds = dens(S), c = {}; let n = 0; for (const d of ds.slice().reverse()) { c[d] = Math.floor(amount / d); amount -= c[d] * d; n += c[d]; }
    while (n < want) { const i = ds.findLastIndex((d, i) => i && c[d]); if (i < 1) break; const k = ds[i] / ds[i - 1]; c[ds[i]]--; c[ds[i - 1]] += k; n += k - 1; } return c;
  }
  const gain = (S, c) => { for (const d in c) if (c[d]) S.chips[d] = (S.chips[d] || 0) + c[d]; };
  // 큰 칩 1개를 작은 칩으로, 또는 작은 칩을 되는 만큼 큰 칩으로 바꾼다. 바꾼 뒤 생긴 개수를 돌려준다
  function exchange(S, from, to) {
    const have = S.chips[from] || 0; if (!have || from === to) return 0;
    if (to < from) { S.chips[from]--; S.chips[to] = (S.chips[to] || 0) + from / to; return from / to; }
    const k = to / from, n = Math.floor(have / k); S.chips[from] -= n * k; S.chips[to] = (S.chips[to] || 0) + n; return n;
  }
  // 그 단위의 칩 1개를 꺼낸다. 없으면 알아서 바꾼다
  function take(S, d) {
    if (!S.chips[d]) { if (money(S) < d) return false; const big = dens(S).find(x => x > d && S.chips[x]); if (big) { S.chips[big]--; gain(S, change(S, big - d)); S.chips[d] = (S.chips[d] || 0) + 1; } else { const m = money(S); S.chips = change(S, m - d); S.chips[d] = (S.chips[d] || 0) + 1; } }
    S.chips[d]--; return true;
  }
  function pay(S, v) { for (const d of dens(S).reverse()) while (v >= d && S.chips[d]) { S.chips[d]--; v -= d; } if (v > 0) { const big = dens(S).find(d => d > v && S.chips[d]); S.chips[big]--; gain(S, change(S, big - v)); } }
  const stake = (S, k) => (S.bets[k] || []).reduce((a, b) => a + b, 0), staked = S => Object.keys(S.bets).reduce((a, k) => a + stake(S, k), 0);
  const limit = S => roundTo(S, baseLimit(S) * (has(S, 'allin') ? 1.6 : 1) * (bossOn(S, 'miser') ? .6 : 1) * (S.big === 'on' ? BIG : 1));
  // 켜고 끈다. 끄면 건 칩을 돌려받는다
  const toggleBig = S => { if (S.big === 'used') return; if (S.big) clearBets(S); S.big = S.big ? '' : 'on'; };
  function bet(S, k, d) { if (staked(S) + d > limit(S)) return 'limit'; if (!take(S, d)) return 'money'; (S.bets[k] = S.bets[k] || []).push(d); return ''; }
  const unbet = (S, k) => { const d = S.bets[k].pop(); gain(S, { [d]: 1 }); if (!S.bets[k].length) delete S.bets[k]; return d; };
  const clearBets = S => { for (const k in S.bets) while (S.bets[k]) unbet(S, k); };
  // plan과 같은 자리에 같은 비율로 건다. 한도와 가진 돈까지 꽉 채우고, want가 있으면 그 금액까지만 건다. 맞을 수 없는 자리는 뺀다
  function fill(S, plan, want = Infinity) {
    plan = JSON.parse(JSON.stringify(plan)); clearBets(S); const u = unit(S), ks = Object.keys(plan).filter(k => chance(S, k) && betVal(S, k)), w = ks.map(k => plan[k].reduce((a, b) => a + b, 0)), sum = w.reduce((a, b) => a + b, 0), n = Math.floor(Math.min(want, limit(S), money(S)) / u);
    const part = w.map(x => Math.floor(n * x / sum + 1e-9)); for (let i = 0, left = n - part.reduce((a, b) => a + b, 0); i < left; i++) part[i]++;
    ks.forEach((k, i) => { let v = part[i] * u; for (const d of dens(S).reverse()) while (v >= d && !bet(S, k, d)) v -= d; });
  }
  const nudgesMax = S => has(S, 'bare') || bossOn(S, 'guard') ? 0 : 1 + (has(S, 'hand') ? 1 : 0) + (has(S, 'fickle') ? 1 : 0);
  const nudgesLeft = S => Math.max(0, nudgesMax(S) - S.nudged);
  // 한 번에 던지는 공 수
  const ballsOf = S => BALLS + (has(S, 'seven') ? 1 : 0) + (has(S, 'trio') ? 2 : 0) + (S.big === 'on' ? 1 : 0) + (awake(S, 'devote') && streak(S, S.recent.filter(id => pocket(S, id))) >= 5 ? 1 : 0);
  const sizeOf = (S, p) => p.size === 'mid' ? 'mid' : has(S, 'flip') ? (p.size === 'wide' ? 'thin' : 'wide') : p.size;
  const width = (S, p) => ({ wide: 2, mid: 1, thin: .5 })[sizeOf(S, p)] * (has(S, 'magnet') && !p.junk && S.bets['n' + p.num] ? 2 : 1);
  const isColor = (S, p, c) => !p.junk && (p.color === c || p.coat === 'rainbow' || !!has(S, 'prism'));
  function match(S, key, p) {
    if (p.coat === 'rainbow') return true; if (p.junk) return false; const n = p.num; if (p.zero && !['red', 'black'].includes(key)) return key === 'n0';
    switch (key) {
      case 'red': case 'black': return isColor(S, p, key); case 'odd': return n % 2 === 1; case 'even': return n % 2 === 0;
      case 'ro': case 're': case 'bo': case 'be': return isColor(S, p, key[0] === 'r' ? 'red' : 'black') && n % 2 === +(key[1] === 'o');
      case 'low': return n <= NUMS / 2; case 'high': return n > NUMS / 2; case 't1': return n <= 6; case 't2': return n > 6 && n <= 13; case 't3': return n > 13;
    }
    return key === 'n' + n;
  }
  const betVal = (S, key) => { const t = KEYS[key][0]; return bossOn(S, 'blind') && ['color', 'both'].includes(t) ? 0 : BETS[t].base + BETS[t].up * S.up[t]; };
  const chance = (S, key) => { let a = 0, b = 0; for (const p of S.wheel) { const w = width(S, p); b += w; if (match(S, key, p)) a += w; } return a / b; };
  const pocket = (S, id) => S.wheel.find(p => p.id === id);

  // 한 판 T. 모든 변화는 사건 {k: win|add|mul|ball, v, src}으로 돌려주고 화면이 하나씩 터뜨린다
  function startSpin(S) {
    const now = Object.keys(S.bets).sort().join(); if (has(S, 'well')) has(S, 'well').x = now === S.lastKeys ? has(S, 'well').x + .03 : has(S, 'well').x / 2;
    S.lastKeys = now; S.last = JSON.parse(JSON.stringify(S.bets)); S.spin++;
    return { balls: [], need: ballsOf(S), win: 0, mult: 1, any: false, color: '', parity: '', used: 0, prev: S.recent.filter(id => pocket(S, id)) };
  }
  const aim = (S, rnd) => { if (bossOn(S, 'dizzy')) S.wheel = shuffle(S.wheel, rnd); return weighted(S.wheel, p => width(S, p), rnd).id; };
  const beside = (S, id, d) => { const i = S.wheel.findIndex(p => p.id === id), n = S.wheel.length; return S.wheel[(i + d + n) % n].id; };
  const nudge = (S, T, id, d) => { S.nudged++; T.used++; return beside(S, id, d); };

  function land(S, T, id, rnd) {
    const p = pocket(S, id), seen = [...T.prev, ...T.balls], prev = seen.length ? pocket(S, seen[seen.length - 1]) : null, again = seen.slice(-3).includes(id), out = [], H = r => has(S, r);
    const ev = (k, v, src, at) => { if (k === 'win') T.win += v; if (k === 'add') T.mult += v; if (k === 'mul') T.mult *= v; if (k === 'ball') T.need = Math.min(MAX_BALLS, T.need + v); if (k === 'win' || k === 'ball' || k === 'note' || T.win || T.balls.length < T.need) out.push({ k, v, src, at: at === undefined ? id : at }); };
    T.balls.push(id); S.thrown++;
    if (p.coat === 'spring') ev('ball', 1, 'coat');
    let any = false; const prize = (part, src, at) => ev('win', roundTo(S, baseLimit(S) * part), src, at);
    const hit = q => {
      if (q.bonus) prize(q.bonus / 100, 'pocket', q.id); if (q.coat === 'silver') prize(.3, 'coat', q.id);
      for (const key in S.bets) if (match(S, key, q)) {
        any = true; let v = stake(S, key) * betVal(S, key); if (!v) continue; if (q.coat === 'gold') v *= 2;
        if (S.spin === 1 && H('first')) v *= 3; if (due(S) && H('last')) v *= 3; ev('win', v, 'bet:' + key, q.id);
      }
      if (['color', 'parity'].every(t => Object.keys(S.bets).some(k => KEYS[k][0] === t && match(S, k, q)))) awake(S, 'rabbit') ? ev('add', .6, 'rabbit', q.id) : ev('add', DUO, 'duo', q.id);
      if (H('hot') && isColor(S, q, 'red')) ev('add', .2, 'hot', q.id); if (H('inkpot') && isColor(S, q, 'black')) prize(.15, 'inkpot', q.id);
      if (H('ants') && q.num && q.num <= 6) prize(.25, 'ants', q.id); if (H('paddle') && sizeOf(S, q) === 'wide') prize(.3, 'paddle', q.id);
    };
    hit(p);
    if (p.coat === 'ink') { hit(pocket(S, beside(S, id, -1))); hit(pocket(S, beside(S, id, 1))); }
    if (again && H('echo')) { ev('note', 0, 'echo'); hit(p); }
    // 마지막으로 맞힌 색과 홀짝. 조합 칸은 둘 다 맞힌 것이다
    for (const key in S.bets) if (match(S, key, p)) { const t = KEYS[key][0]; if (t === 'color' || t === 'both') T.color = key[0] === 'r' ? 'red' : 'black'; if (t === 'parity' || t === 'both') T.parity = p.num % 2 ? 'odd' : 'even'; if ((t === 'parity' || t === 'both') && T.parity === 'even' && awake(S, 'chop')) prize(.2, 'chop'); }
    if (any) T.any = true; if (!any && H('luck') && !S.lucky) { S.lucky = true; ev('ball', 1, 'luck'); }
    if (H('copy') && combo(S, T.prev, T.balls)) { ev('note', 0, 'copy'); hit(p); }
    if (p.junk && H('junk')) prize(2, 'junk');
    if (prev && H('near')) { const n = S.wheel.length, d = Math.abs(S.wheel.indexOf(p) - S.wheel.indexOf(prev)); if (Math.min(d, n - d) <= 3) ev('add', .4, 'near'); }
    if (p.coat === 'holo') ev('add', .5, 'coat');
    if (p.coat === 'aurora') ev('mul', 1.3, 'coat'); if (p.coat === 'glaze') { ev('mul', 1.6, 'coat'); if (rnd() < .25) p.coat = ''; }
    if (H('furnace') && sizeOf(S, p) === 'thin') ev('mul', 1.5, 'furnace');
    if (prev && H('stair') && p.num > prev.num) ev('mul', 1.3, 'stair');
    if (H('guest') && S.thrown % 7 === 0) ev('mul', 2, 'guest');
    if (p.coat === 'ring') p.bonus += 8; if (H('patina') && !p.junk) p.bonus += 5;
    if (!any && H('grudge')) H('grudge').x += .02;
    return out;
  }
  // 마지막 공부터 거꾸로 같은 색이 몇 번 이어졌는지
  const streak = (S, ids) => Math.max(...['red', 'black'].map(c => { let n = 0; for (let i = ids.length - 1; i >= 0 && isColor(S, pocket(S, ids[i]), c); i--) n++; return n; }));
  const monoFrom = S => awake(S, 'ember') ? 2 : 3;
  // prev는 전에 나온 공, now는 이번 판의 공. 이번 공이 끼어야 족보다
  function combo(S, prev, now) {
    const all = [...prev, ...now], ps = all.slice(-Math.max(3, now.length)).map(id => pocket(S, id)).filter(p => p.num), mine = now.map(id => pocket(S, id).num), cnt = {}; for (const p of ps) cnt[p.num] = (cnt[p.num] || 0) + 1;
    const got = []; if (mine.some(n => cnt[n] >= 3)) got.push('triple'); else if (mine.some(n => cnt[n] === 2)) got.push('pair');
    if (Object.keys(cnt).some(n => cnt[+n + 1] && cnt[+n + 2] && mine.some(m => m >= +n && m <= +n + 2))) got.push('run'); if (streak(S, all) >= monoFrom(S)) got.push('mono');
    return got.sort((a, b) => comboX(S, b, all) - comboX(S, a, all))[0] || '';
  }
  const comboX = (S, c, ids) => c === 'mono' ? Math.min(STREAK_MAX, COMBOS.mono.x + STREAK * Math.max(0, ids ? streak(S, ids) - monoFrom(S) : 0)) : COMBOS[c].x * (has(S, 'twins') && c !== 'run' ? 1.5 : 1);
  const walletX = S => Math.min(1, Math.floor(money(S) / baseLimit(S) / 5) * .1);
  // 건 칩은 하우스가 가져가고, 돌아온 돈만 칩으로 들어온다
  function finish(S, T, rnd) {
    const out = [], H = r => has(S, r), ev = (k, v, src) => { if (!v || (k === 'mul' && v === 1)) return; if (k === 'add') T.mult += v; else T.mult *= v; if (T.win) out.push({ k, v, src }); };
    const all = [...T.prev, ...T.balls], c = combo(S, T.prev, T.balls), on = r => awake(S, r), notes = []; if (c === 'mono' && on('domino')) { const v = roundTo(S, baseLimit(S) * .5); T.win += v; out.push({ k: 'win', v, src: 'domino' }); }
    const count = f => S.wheel.filter(f).length, other = T.color === 'red' ? 'black' : 'red', same = count(p => p.color === T.color), prev = pocket(S, T.prev[T.prev.length - 1]);
    if (T.color && on('tint')) ev('add', .25, 'tint'); if (T.color && on('painter') && same >= 12) ev('add', .4, 'painter');
    if (T.parity && on('mate')) ev('add', .25, 'mate'); if (T.parity === 'odd' && on('loner')) ev('add', prev && prev.num && prev.num % 2 === 0 ? .5 : .2, 'loner');
    if (H('roll')) { H('roll').x = T.any ? Math.min(.6, H('roll').x + .1) : 0; if (on('roll')) ev('add', H('roll').x, 'roll'); }
    if (H('fickle')) ev('add', .5 * T.used, 'fickle'); if (H('save') && !T.used) ev('add', .2, 'save'); if (H('wallet')) ev('add', walletX(S), 'wallet');
    for (const id of ['saving', 'grudge', 'well']) if (H(id)) ev('add', H(id).x, id);
    if (H('bare')) ev('mul', 1.3, 'bare'); if (H('lane') && Object.keys(S.bets).length === 1 && staked(S) === limit(S)) ev('mul', 1.25, 'lane');
    if (T.color && on('signal') && prev && !isColor(S, prev, T.color)) ev('mul', 1.4, 'signal'); if (T.color && on('minor') && same < count(p => p.color === other)) ev('mul', 1.6, 'minor');
    if (T.parity && on('scale') && count(p => p.num % 2) === count(p => p.num && p.num % 2 === 0)) ev('mul', 1.6, 'scale');
    const ps = all.slice(-3).map(id => pocket(S, id)); if (H('diet') && ps.length === 3 && ps.every(p => p.num) && ps.every(p => p.num % 2 === ps[0].num % 2)) ev('mul', 1.6, 'diet');
    if (H('bun')) ev('mul', H('bun').x, 'bun'); if (H('ice')) ev('mul', 1.7, 'ice'); if (H('snow')) ev('mul', H('snow').x, 'snow');
    if (c) ev('mul', comboX(S, c, all), 'combo:' + c);
    const paid = staked(S), back = !T.any && H('carry') ? Math.ceil(paid / 2 / unit(S)) * unit(S) : 0; if (back) notes.push('반값 보험이 건 돈의 절반을 돌려줬다');
    if (H('spread') && ++H('spread').x >= FREE && T.color && on('spread')) { const i = S.wheel.indexOf(pocket(S, all[all.length - 1])), n = S.wheel.length, q = [1, n - 1].map(d => S.wheel[(i + d) % n]).find(p => !p.zero && !p.junk && p.color !== T.color); if (q) { q.color = T.color; H('spread').x = 0; notes.push(`물감이 옆 ${q.num}번 칸으로 번졌다`); } }
    const save = on('pin') && !S.pinned && T.balls.length === 1 && streak(S, T.prev) >= 2 && streak(S, all) < 2; if (save) { S.pinned = true; notes.push('안전핀이 끊긴 색을 이어 줬다'); }
    if (c && H('snow')) H('snow').x += .05;
    if (H('bun')) { H('bun').x = Math.round((H('bun').x - .05) * 100) / 100; if (H('bun').x <= 1) { drop(S, 'bun'); notes.push('붕어빵이 다 식었다'); } }
    if (H('ice') && rnd() < .05) { drop(S, 'ice'); notes.push('살얼음이 깨졌다'); }
    const sum = Math.floor(T.win * T.mult / unit(S) + 1e-9) * unit(S) + back, chips = change(S, sum, Math.min(60, 10 + 9 * Math.log2(1 + sum / limit(S)))); gain(S, chips); S.bets = {}; if (S.big === 'on') S.big = 'used'; S.best = Math.max(S.best, sum); S.recent = (save ? T.prev : all).slice(-16);
    return { events: out, sum, paid, chips, combo: c, notes };
  }

  const drop = (S, id) => { S.relics = S.relics.filter(r => r.id !== id); };
  function addRelic(S, id, rnd) { S.relics.push({ id, x: id === 'bun' ? 2 : id === 'snow' ? 1 : 0 }); if (id === 'junk') { insert(S, junk(S), rnd); insert(S, junk(S), rnd); } }
  function usable(S, id) {
    if (has(S, id)) return false; if (id === 'furnace') return S.wheel.some(p => p.size !== 'mid'); if (id === 'paddle' || id === 'flip') return S.wheel.some(p => p.size !== 'mid');
    if (id === 'bare') return !has(S, 'hand') && !has(S, 'fickle'); if (id === 'hand' || id === 'fickle') return !has(S, 'bare'); return true;
  }
  function rollRelics(S, rnd, ban = []) {
    const p = S.term === 1 ? { c: .75, u: .25, r: 0, l: 0 } : { c: .5, u: .34, r: .13, l: .03 }, out = [];
    while (out.length < 3) { const r = weighted(Object.keys(p), k => p[k], rnd), pool = Object.keys(RELICS).filter(id => RELICS[id].r === r && !out.includes(id) && !ban.includes(id) && usable(S, id)); if (pool.length) out.push(pool[rnd() * pool.length | 0]); }
    return out;
  }
  function payRent(S) { clearBets(S); pay(S, goal(S)); }
  // 베팅 하나가 끝날 때마다 부른다. 납부일이면 자릿세를 낸 뒤에 부르고, 그때 한도가 오르고 새 밑천을 받고 상점 물건이 바뀐다
  function advance(S, rnd) {
    const paid = due(S), free = ++S.turn % FREE === 0; if (free) { S.free++; if (has(S, 'saving')) has(S, 'saving').x += .07; } if (free || paid) { S.nudged = 0; S.lucky = false; }
    if (paid) { S.wheel = S.wheel.filter(p => !p.temp); if (S.bossing) S.boss = shuffle(Object.keys(BOSSES).filter(b => b !== S.boss), rnd)[0]; const m = money(S); S.bossing = false; S.term++; S.spin = S.rolls = S.buys = 0; S.pinned = false; S.big = ''; S.chips = change(S, Math.ceil(m / unit(S)) * unit(S) + baseLimit(S), 16); rollShop(S, rnd); }
    else if (S.term % 2 === 0 && left(S) === BOSS) { S.bossing = true; if (S.boss === 'crowd') for (let i = 0; i < 4; i++) insert(S, junk(S, true), rnd); }
    return free;
  }
  // 상점 리셋. 쌓인 무료 리셋부터 쓴다. 무료 리셋은 오른 물건값도 되돌린다
  function reroll(S, rnd) { if (S.free) { S.free--; S.buys = 0; } else { pay(S, rollPrice(S)); S.rolls++; } rollShop(S, rnd); }
  function rollShop(S, rnd) {
    const ups = [], bets = shuffle(Object.keys(BETS), rnd).slice(0, 2).map(k => ({ k, sold: false }));
    while (ups.length < 4) { const k = weighted(Object.keys(UPS).filter(k => S.term >= Math.min(UPS[k].from || 1, 2) && !ups.some(o => o.k === k)), k => UPS[k].w, rnd); ups.push({ k, sold: false }); }
    S.shop = { ups, bets, cut: false }; // cut: 이 상점에서 칸 없애기를 샀는지
  }
  // 값은 한도에 비례하고, 같은 상점에서 살 때마다 35% 비싸진다. 돈 내는 리셋은 할 때마다 2배가 되고 납부하면 처음 값으로 돌아온다
  const cost = (S, p) => Math.max(unit(S), roundTo(S, baseLimit(S) * at(PRICE, S.term) * p / 3 * 1.35 ** S.buys)), upPrice = (S, k) => cost(S, UPS[k].price), betPrice = (S, k) => cost(S, 4 + S.up[k]), rollPrice = S => Math.max(unit(S), roundTo(S, baseLimit(S) * at(PRICE, S.term) * .5 * 2 ** S.rolls)), removePrice = S => cost(S, 2);
  const skipGain = S => roundTo(S, baseLimit(S) * at(PRICE, S.term) * .5);
  // 고른 칸에 강화를 바른다
  function applyUp(S, k, ids, num) {
    const ps = ids.map(id => pocket(S, id));
    if (k === 'swap') { const [a, b] = ps.map(p => S.wheel.indexOf(p));[S.wheel[a], S.wheel[b]] = [S.wheel[b], S.wheel[a]]; return; }
    if (k === 'dup') { S.wheel.splice(S.wheel.indexOf(ps[0]) + 1, 0, { ...ps[0], id: S.nid++ }); return; }
    for (const p of ps) {
      if (p.zero && ['red', 'black', 'num'].includes(k)) continue;
      if (UPS[k].coat) { p.coat = k; continue; }
      if (k === 'wide' || k === 'thin') p.size = has(S, 'flip') ? (k === 'wide' ? 'thin' : 'wide') : k;
      else { if (k === 'num') { p.num = num; p.color = p.color || 'red'; } else { p.color = k; p.num = p.num || 1; } p.junk = false; }
    }
  }
  const remove = (S, id) => { S.wheel = S.wheel.filter(p => p.id !== id); S.shop.cut = true; };

  root.R = { DUO, BIG, toggleBig, RENT, GAPS, FREE, BOSS, left, reroll, LIMITS, PRICE, DENS, TERMS, due, advance, SLOTS, NUMS, MIN_POCKETS, BETS, KEYS, COATS, UPS, RARITY, START, STREAK_MAX, nudgesLeft, ballsOf, streak, RELICS, BOSSES, COMBOS, newGame, has, goal, limit, limitOf, dens, unit, money, change, gain, exchange, take, pay, bet, unbet, clearBets, fill, stake, staked, walletX, payRent, upPrice, skipGain, isBoss, bossOn, nudgesMax, sizeOf, width, isColor, match, betVal, chance, pocket, startSpin, aim, beside, nudge, land, combo, comboX, finish, drop, addRelic, rollRelics, rollShop, betPrice, rollPrice, removePrice, applyUp, remove };
})(typeof window === 'undefined' ? globalThis : window);
