// 模擬核心：規則、地圖、找路、村民行為。不碰畫面，sim.test.js 也直接載入這個檔。

// ---- 資料表 ----
const TS = 32; // 一格的像素數
const TYPES = { // st = 這種任務看哪兩項能力，hard = 難度係數
  gather: { n: '採集', base: 6, time: 12, hard: .7, st: ['agi', 'luk'] },
  hunt: { n: '討伐', base: 12, time: 16, hard: 1, st: ['str', 'con'] },
  explore: { n: '探索', base: 10, time: 18, hard: .85, st: ['int', 'agi'] },
};
const REGIONS = [ // lv = 推薦等級
  { n: '草原', mul: 1, lv: [1, 20], need: 0, x: 4 },
  { n: '迷霧森林', mul: 2, lv: [21, 40], need: 20, x: 12 },
  { n: '古礦坑', mul: 4, lv: [41, 60], need: 110, x: 20 },
];
const STATS = { str: '力量', con: '體質', agi: '敏捷', luk: '運氣', int: '智慧' };
const JOBS = {
  sword: { n: '劍士', type: 'hunt' }, archer: { n: '弓手', type: 'hunt' },
  miner: { n: '礦工', type: 'gather' }, herb: { n: '草藥師', type: 'gather' },
  mage: { n: '法師', type: 'explore' }, explorer: { n: '探險家', type: 'explore' },
};
// sum = 初始能力總和，grow = 每級成長倍率，fee = 簽約金
const GRADES = [
  { n: 'D', sum: 20, grow: 1, tal: 0, fee: 40 }, { n: 'C', sum: 26, grow: 1.2, tal: 0, fee: 100 }, { n: 'B', sum: 33, grow: 1.4, tal: 1, fee: 250 },
  { n: 'A', sum: 41, grow: 1.7, tal: 1, fee: 700 }, { n: 'S', sum: 50, grow: 2, tal: 2, fee: 1800 },
];
const ODDS = [[60, 30, 9, 1, 0], [45, 34, 16, 4.5, .5], [30, 35, 24, 9, 2]]; // 公會 1～3 級的品級機率 %
const TRAITS = { greedy: '貪財', timid: '膽小', curious: '好奇', loyal: '重情義', lazy: '懶散', bold: '好勝' };
const TALENTS = {
  hunter: { n: '獵人直覺', d: '討伐 +15%' }, picker: { n: '採集高手', d: '採集 +15%' }, path: { n: '尋路者', d: '探索 +15%' },
  early: { n: '早起', d: '體力消耗 −15%' }, study: { n: '好學', d: '經驗 +20%' },
};
const TAL_TYPE = { hunt: 'hunter', gather: 'picker', explore: 'path' };
const NAMES = '艾莉,米雅,露娜,蘇菲,莉莉,諾拉,克萊兒,艾瑪,黛西,薇拉,琪琪,蘿絲,安娜,芙蘿,茉莉,伊芙,塔妮,蜜拉,奧莉,夏綠,珊卓,瑪琳,蕾娜,卡菈,妮娜,葛蕾,菲歐,席拉,愛琳,艾妲,娜塔,貝兒,寶拉,佩琪,露西,雅莉,海倫,琳達,喬伊,薇薇'.split(',');
const HAIRS = 8, CLOTHS = 6, STYLES = 3; // 外觀：髮型 × 髮色 × 衣服顏色
// cost = [金, 木材, 獸材]；up = 升到 2、3 級的花費；door = 有出入口；walk = 可踩過
const KIND = {
  guild: { n: '公會', cat: 'b', w: 5, h: 3, door: 1, one: 1, cost: [0, 0, 0], up: [[180, 40, 10], [900, 220, 160]], d: ['持續委託 2 個，旅人品級一般', '持續委託 3 個，好旅人變多', '持續委託 4 個，好旅人最多'] },
  house: { n: '小屋', cat: 'b', w: 3, h: 3, door: 1, cost: [60, 15, 0], up: [[150, 45, 0], [420, 110, 40]], d: ['住 2 人', '住 3 人', '住 4 人'] },
  food: { n: '餐廳', cat: 'b', w: 3, h: 3, door: 1, cost: [50, 12, 0], up: [[200, 60, 25], [850, 200, 170]], d: ['同時招待 2 人', '同時招待 4 人，吃得更飽', '同時招待 6 人，吃得最飽'] },
  inn: { n: '旅館', cat: 'b', w: 5, h: 3, door: 1, cost: [90, 20, 0], up: [[260, 70, 10], [800, 240, 120]], d: ['同時住 2 人', '同時住 4 人，恢復更快', '同時住 6 人，恢復最快'] },
  shop: { n: '武器店', cat: 'b', w: 3, h: 3, door: 1, cost: [80, 20, 6], up: [[260, 70, 45], [1100, 180, 260]], d: ['販售 1 級裝備', '販售到 2 級裝備', '販售到 3 級裝備'] },
  dirt: { n: '泥土路', cat: 'r', road: 1, cost: [2, 0, 0], d: ['走路快 20%'] },
  stone: { n: '石板路', cat: 'r', road: 2, cost: [5, 0, 0], d: ['走路快 40%'] },
  flower: { n: '花叢', cat: 'd', w: 1, h: 1, walk: 1, cost: [8, 0, 0], d: ['可以踩過'] },
  bush: { n: '灌木', cat: 'd', w: 1, h: 1, cost: [10, 0, 0] },
  planter: { n: '花箱', cat: 'd', w: 1, h: 1, cost: [15, 3, 0] },
  tree: { n: '樹', cat: 'd', w: 1, h: 1, cost: [15, 0, 0] },
  fence: { n: '柵欄', cat: 'd', w: 1, h: 1, cost: [3, 1, 0] },
  sign: { n: '路牌', cat: 'd', w: 1, h: 1, cost: [8, 2, 0] },
  rock: { n: '石頭', cat: 'd', w: 1, h: 1, cost: [6, 0, 0] },
  fire: { n: '營火', cat: 'd', w: 1, h: 1, cost: [15, 5, 0] },
};
const LANDS = [null, { cost: [600, 80, 0], fame: 60 }, { cost: [2500, 300, 150], fame: 500 }];
const DAY = 600; // 在線 10 分鐘為一個村莊日
const VISIT = 300; // 每 5 分鐘來一批旅人
const ONCE = 2; // 一次性委託最多同時掛幾個
const INSIDE = { inn: 'inn', nap: 'house', eat: 'food', bread: 'house', buy: 'shop' };

// ---- 小工具 ----
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const open = (s, i) => s.exp >= REGIONS[i].need;
const baseOf = q => TYPES[q.type].base * REGIONS[q.tier].mul;
const feeOf = q => Math.round(baseOf(q) * (q.once ? 4.5 : 1.8)); // 完成後委託人付給村莊的錢
const best = (s, k) => s.objs.reduce((m, o) => o.k === k ? Math.max(m, o.lv) : m, 0);
const slots = s => best(s, 'guild') + 1;
const beds = s => s.objs.reduce((n, o) => o.k === 'house' ? n + o.lv + 1 : n, 0);
const gearCost = g => 40 * (g + 1) ** 2;
const xpNeed = v => 10 * v.lv * v.lv; // 每級所需經驗與等級平方成正比
const day = s => Math.floor(s.clock / DAY) + 1;
const note = (s, t) => { s.log.unshift([day(s), t]); s.log.length = Math.min(s.log.length, 40); };
const afford = (s, c) => s.gold >= c[0] && s.wood >= c[1] && s.hide >= c[2];
const spend = (s, c, k = 1) => { s.gold -= c[0] * k; s.wood -= Math.floor(c[1] * k); s.hide -= Math.floor(c[2] * k); };

// ---- 能力與成功率 ----
// 標準村民：C 級、職業對口，在 L 級時相關能力的平均值；推薦等級就是用它算的
const ref = L => 5.2 + 1.8 * (L - 1);
const needOf = q => ref(REGIONS[q.tier].lv[0]) * TYPES[q.type].hard;
const score = (v, type) => { const [a, b] = TYPES[type].st; return (v.st[a] + v.st[b]) / 2 * (1 + .15 * v.gear) * (v.tal.includes(TAL_TYPE[type]) ? 1.15 : 1); };
const rel = (v, q) => score(v, q.type) / needOf(q);
const risk = (v, q) => Math.min(.75, Math.max(.02, 1.1 - rel(v, q))); // 受傷機率：剛好達標 10%
// 升級時能力怎麼分配：一半看職業，一半看剛做完的任務
function weights(job, type) {
  const w = {}, a = TYPES[JOBS[job].type].st, b = TYPES[type].st;
  for (const k in STATS) w[k] = (a.includes(k) ? .3 : .4 / 3) / 2 + (b.includes(k) ? .35 : .1) / 2;
  return w;
}
function levelUp(s, v, type) {
  const add = 5 * GRADES[v.g].grow, w = weights(v.job, type);
  for (const k in STATS) v.st[k] += add * w[k];
  v.lv++; s.ups++;
}

// ---- 地圖：24×31 格。0-5 列是野外，6 列是大路，7 列以下是村莊 ----
const MW = 24, MH = 31, TOP = 7, GATE = [12, 6];
const at = (x, y) => y * MW + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
const inLand = (s, x, y) => { const m = 4 - 2 * s.land; return x >= m && x < MW - m && y >= TOP && y < MH - 2 * m; };
const door = o => [o.x + (KIND[o.k].w >> 1), o.y + KIND[o.k].h];
const objAt = (s, x, y) => s.objs.find(o => x >= o.x && y >= o.y && x < o.x + KIND[o.k].w && y < o.y + KIND[o.k].h);
const cell = n => Math.floor(n / TS);
const mid = (x, y) => [x * TS + TS / 2, y * TS + TS * 3 / 4]; // 站在格子裡的腳底位置
const cache = new WeakMap();
function solid(s) { // 1 = 不能走
  let c = cache.get(s);
  if (c?.rev === s.rev) return c.g;
  const g = new Uint8Array(MW * MH).fill(1);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++)
    if (y === GATE[1] || inLand(s, x, y) || (y > 2 && y < 6 && REGIONS.some(r => r.x === x))) g[at(x, y)] = 0;
  for (const o of s.objs) if (!KIND[o.k].walk) fill(g, o.k, o.x, o.y);
  cache.set(s, { rev: s.rev, g });
  return g;
}
function fill(g, k, x, y) { for (let j = 0; j < KIND[k].h; j++) for (let i = 0; i < KIND[k].w; i++) g[at(x + i, y + j)] = 1; }
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
// 大路與村莊之間有柵欄，只能從村口（x=11、12）進出
const passable = (g, x, y, a, b) => inMap(a, b) && !g[at(a, b)] && !(y !== b && Math.min(y, b) === 6 && x !== 11 && x !== 12);
function reach(g) { // 從村口走得到的格子
  const seen = new Uint8Array(MW * MH), q = [GATE];
  seen[at(...GATE)] = 1;
  for (const [x, y] of q) for (const [i, j] of DIRS) if (passable(g, x, y, x + i, y + j) && !seen[at(x + i, y + j)]) { seen[at(x + i, y + j)] = 1; q.push([x + i, y + j]); }
  return seen;
}
const STEP = [84, 70, 60], SPEED = 80; // 草地、泥土路、石板路的成本；速度與成本成反比
const roadAt = (s, x, y) => y === GATE[1] ? 1 : s.road[at(x, y)] || 0;
function route(s, v, [tx, ty]) {
  const g = solid(s), sx = cell(v.x), sy = cell(v.y), dist = new Float64Array(MW * MH).fill(Infinity), prev = {};
  const open = [[0, sx, sy]]; dist[at(sx, sy)] = 0;
  while (open.length) {
    let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
    const [d, x, y] = open[m]; open[m] = open[open.length - 1]; open.pop();
    if (x === tx && y === ty) break;
    if (d > dist[at(x, y)]) continue;
    for (const [i, j] of DIRS) {
      const a = x + i, b = y + j; if (!passable(g, x, y, a, b)) continue;
      const n = d + STEP[roadAt(s, a, b)];
      if (n < dist[at(a, b)]) { dist[at(a, b)] = n; prev[at(a, b)] = [x, y]; open.push([n, a, b]); }
    }
  }
  if (dist[at(tx, ty)] === Infinity) return null;
  const path = [];
  for (let p = [tx, ty]; p; p = prev[at(...p)]) path.unshift(mid(...p));
  return path;
}

// ---- 建造 ----
// 回傳不能放的原因，空字串代表可以
function blocked(s, k, x, y, moving) {
  const K = KIND[k], w = K.w || 1, h = K.h || 1;
  if (K.one && moving == null && s.objs.some(o => o.k === k)) return '只能有一間';
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inLand(s, x + i, y + j)) return '超出村莊土地';
    const o = objAt(s, x + i, y + j);
    if (o && o.id !== moving && !(K.road && KIND[o.k].walk)) return `和${KIND[o.k].n}重疊`;
  }
  if (K.road) return s.road[at(x, y)] === K.road ? '已經鋪好了' : '';
  if (K.walk) return '';
  const objs = s.objs.filter(o => o.id !== moving);
  const g = solid(s).slice();
  const old = s.objs.find(o => o.id === moving);
  if (old) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[at(old.x + i, old.y + j)] = 0;
  fill(g, k, x, y);
  const seen = reach(g), ok = o => { const [a, b] = door(o); return inMap(a, b) && seen[at(a, b)]; };
  if (K.door && !ok({ k, x, y })) return '門口走不出去';
  const bad = objs.find(o => KIND[o.k].door && !ok(o));
  return bad ? `會擋住${KIND[bad.k].n}的門口` : '';
}
function changed(s) { // 地圖變動後，讓每位村民站在走得到的地方並重新找路
  s.rev++;
  const seen = reach(solid(s)), idle = v => { v.act = 'idle'; v.left = .5; v.path = []; v.goal = null; };
  for (const v of s.vs) {
    const o = v.goal?.o != null && s.objs.find(o => o.id === v.goal.o);
    if (!v.path.length && o) [v.x, v.y] = mid(...door(o));
    if (!seen[at(cell(v.x), cell(v.y))]) [v.x, v.y] = mid(...GATE);
    if (v.goal?.o != null && !o) { idle(v); continue; }
    if (v.path.length) { const p = route(s, v, spot(s, v.goal)); if (p) v.path = p; else idle(v); }
  }
}
function place(s, k, x, y) {
  const K = KIND[k], why = blocked(s, k, x, y);
  if (why || !afford(s, K.cost)) return why || '資源不足';
  spend(s, K.cost);
  if (K.road) s.road[at(x, y)] = K.road;
  else {
    for (let j = 0; j < K.h; j++) for (let i = 0; i < K.w; i++) if (!K.walk) delete s.road[at(x + i, y + j)];
    s.objs.push({ id: s.nid++, k, x, y, lv: 1 });
    if (K.door) note(s, `${K.n}落成了！`);
  }
  changed(s); return '';
}
function moveObj(s, id, x, y) {
  const o = s.objs.find(o => o.id === id); if (!o) return '找不到建築';
  const why = blocked(s, o.k, x, y, id); if (why) return why;
  o.x = x; o.y = y; const K = KIND[o.k];
  if (!K.walk) for (let j = 0; j < K.h; j++) for (let i = 0; i < K.w; i++) delete s.road[at(x + i, y + j)];
  changed(s); return '';
}
const invested = o => KIND[o.k].up?.slice(0, o.lv - 1).reduce((a, c) => a.map((n, i) => n + c[i]), KIND[o.k].cost) || KIND[o.k].cost;
function removeObj(s, id) {
  const o = s.objs.find(o => o.id === id);
  if (!o || KIND[o.k].one) return '公會不能拆';
  if (o.k === 'house' && beds(s) - o.lv - 1 < s.vs.length) return '還有村民住在裡面，先蓋新的小屋';
  spend(s, invested(o), -.5); s.objs = s.objs.filter(x => x !== o); changed(s); return '';
}
function removeRoad(s, x, y) { const r = s.road[at(x, y)]; if (!r) return false; s.gold += r === 1 ? 1 : 2; delete s.road[at(x, y)]; changed(s); return true; }
function upgrade(s, id) {
  const o = s.objs.find(o => o.id === id), c = o && KIND[o.k].up?.[o.lv - 1];
  if (!c || !afford(s, c)) return false;
  spend(s, c); o.lv++; note(s, `${KIND[o.k].n}升到 ${o.lv} 級！`); return true;
}
function expand(s) {
  const L = LANDS[s.land + 1]; if (!L || s.fame < L.fame || !afford(s, L.cost)) return false;
  spend(s, L.cost); s.land++; changed(s); note(s, '村莊的土地變大了！'); return true;
}
// 周圍 2 格內每個裝飾 +3% 收入，最多 +30%
const charm = (s, o) => Math.min(.3, .03 * s.objs.filter(d => KIND[d.k].cat === 'd' && d.x >= o.x - 2 && d.y >= o.y - 2 && d.x < o.x + KIND[o.k].w + 2 && d.y < o.y + KIND[o.k].h + 2).length);

// ---- 旅人與村民 ----
function traveler(s, g, job) { // 隨機產生一位旅人；g、job 不給就照機率抽
  if (g == null) {
    const odds = ODDS[Math.min(2, best(s, 'guild') - 1)]; let r = rnd(0, 100); g = 0;
    while (g < 4 && (r -= odds[g]) >= 0) g++;
    if (g >= 3) s.pity = 0; else if (++s.pity >= 30) { g = 3; s.pity = 0; } // 保底：連續 30 位沒有 A 級以上，下一位必為 A
  }
  job ||= pickOne(Object.keys(JOBS));
  const G = GRADES[g], st = {}, fav = TYPES[JOBS[job].type].st, w = {};
  let left = G.sum - 10, tw = 0;
  for (const k in STATS) { st[k] = 2; w[k] = rnd(.5, 1.5) * (fav.includes(k) ? 2 : 1); tw += w[k]; }
  for (const k in STATS) st[k] += left * w[k] / tw;
  const tal = []; while (tal.length < G.tal) { const t = pickOne(Object.keys(TALENTS)); if (!tal.includes(t)) tal.push(t); }
  const used = new Set(s.vs.map(v => v.n).concat((s.inv || []).map(t => t.n)));
  const n = pickOne(NAMES.filter(x => !used.has(x)).concat(used.size >= NAMES.length ? NAMES : []));
  const style = Object.keys(JOBS).indexOf(job) * STYLES + Math.floor(Math.random() * STYLES);
  return { n, g, job, tr: pickOne(Object.keys(TRAITS)), tal, st, look: [style, Math.floor(Math.random() * HAIRS), Math.floor(Math.random() * CLOTHS)] };
}
const newMan = (s, t) => ({ ...t, id: s.vid++, lock: undefined, lv: 1, xp: 0, gen: 1, ab: 1, gear: 0, hp: 100, en: 90, full: 85, cash: 10,
  x: mid(...GATE)[0], y: mid(...GATE)[1], path: [], goal: null, act: 'idle', left: 1, say: '請多指教！', sayT: 6, q: null, last: '' });
function visit(s) { // 新的一批旅人；鎖定的那位留下
  s.inv = s.inv.filter(t => t.lock);
  while (s.inv.length < 3) s.inv.push(traveler(s));
  s.invAt = s.clock + VISIT; note(s, '有新的旅人來到村口');
}
const feeFor = (s, t) => Math.round(GRADES[t.g].fee * (1 + .3 * Math.max(0, s.vs.length - 2))); // 村民越多，簽約金越高
function hire(s, i) {
  const t = s.inv[i]; if (!t) return '找不到這位旅人';
  if (s.vs.length >= beds(s)) return '沒有空床位，先蓋或升級小屋';
  if (s.gold < feeFor(s, t)) return '金幣不夠';
  s.gold -= feeFor(s, t); s.inv.splice(i, 1); s.vs.push(newMan(s, t)); note(s, `${t.n}（${GRADES[t.g].n} 級${JOBS[t.job].n}）搬進村裡了！`); return '';
}
const lock = (s, i) => s.inv.forEach((t, j) => { t.lock = j === i && !t.lock; });
function retire(s, id) { // shortcut: 第四階段再加上當店員或教官
  const v = s.vs.find(v => v.id === id); if (!v) return '找不到村民';
  if (v.q) s.gold += v.q.r; // 任務中退休，獎金退回
  const f = Math.floor(v.lv / 2) + v.g * 5; s.fame += f;
  s.vs = s.vs.filter(x => x !== v); note(s, `${v.n}在 ${v.lv} 級時退休了，名聲 +${f}`); return '';
}
function newGame() {
  const s = { ver: 3, saved: 0, clock: 0, rev: 0, land: 0, gold: 220, wood: 30, hide: 0, fame: 0, exp: 0, qid: 1, nid: 3, vid: 0, pity: 0, road: {},
    objs: [{ id: 1, k: 'guild', x: 10, y: 10, lv: 1 }, { id: 2, k: 'house', x: 5, y: 10, lv: 1 }],
    qs: [{ id: 0, type: 'gather', tier: 0, r: 8 }], vs: [], inv: [], invAt: 90, log: [], done: 0, hurt: 0, ups: 0, mark: null };
  s.vs.push(newMan(s, traveler(s, 1, 'sword')), newMan(s, traveler(s, 1, 'herb')));
  s.vs[1].x += TS;
  for (let y = 7; y < 14; y++) if (y < 10) s.road[at(12, y)] = s.road[at(9, y)] = 1;
  for (let y = 9; y < 14; y++) s.road[at(9, y)] = 1;
  for (let x = 9; x < 13; x++) s.road[at(x, 9)] = 1;
  for (let x = 6; x < 13; x++) s.road[at(x, 13)] = 1;
  delete s.road[at(9, 7)]; delete s.road[at(9, 8)];
  s.mark = stats(s); return s;
}
const stats = s => ({ gold: s.gold, wood: s.wood, hide: s.hide, done: s.done, hurt: s.hurt });

// 村民對任務的評分；畫面上「誰願意接」也用同一個函式
function judge(s, v, q) {
  const T = TYPES[q.type], tr = v.tr, R = REGIONS[q.tier];
  const pay = 22 * Math.min(3, q.r / baseOf(q)) * (tr === 'greedy' ? 1.5 : 1);
  const mate = tr === 'loyal' && s.vs.some(o => o !== v && o.q?.id === q.id) ? 24 : 0;
  const like = (tr === 'curious' && q.type === 'explore' ? 22 : tr === 'timid' && q.type === 'gather' ? 10 : tr === 'bold' && q.type === 'hunt' ? 16 : 0) + (q.once ? 8 : 0);
  const skill = JOBS[v.job].type === q.type ? 14 : 0;
  const easy = v.lv > R.lv[1] + 15 && REGIONS.some((r, i) => i > q.tier && open(s, i)) ? 16 : 0; // 有更難的地方可去，就嫌太簡單
  const fear = Math.max(0, 1.1 - rel(v, q)) * 60 * ({ timid: 1.6, greedy: .7, bold: .5 }[tr] || 1);
  const tired = (100 - Math.min(v.en, v.full, v.hp)) * (tr === 'lazy' ? .4 : .25);
  const sc = pay + mate + like + skill - fear - tired - easy, ok = sc >= 24;
  const why = ok
    ? [[pay, '獎金不錯'], [mate * 2, '有伴一起去'], [like * 2, q.once ? '特別委託！' : tr === 'curious' ? '好想去看看' : tr === 'bold' ? '來比個高下' : '這個我行'], [skill * 2, '這我擅長']].sort((a, b) => b[0] - a[0])[0][1]
    : fear > 8 && fear >= tired ? '太危險了' : tired > 12 ? '有點累' : easy ? '太簡單了' : '獎金太少';
  return { ok, score: sc, why };
}
function spot(s, goal) {
  if (goal.o != null) return door(s.objs.find(o => o.id === goal.o));
  if (goal.r != null) return [REGIONS[goal.r].x, 3 + goal.n % 2];
  return goal.xy;
}
function go(s, v, goal, act, left, say) {
  const p = route(s, v, spot(s, goal));
  if (!p) { v.act = 'idle'; v.left = 2; return false; }
  v.goal = goal; v.path = p; v.act = act; v.left = left;
  if (say) { v.say = say; v.sayT = 4; }
  return true;
}
const users = (s, o) => s.vs.filter(v => v.goal?.o === o.id && INSIDE[v.act]).length;
function pick(s, v, k, free) { // 最近且還有位子的建築
  const d = o => Math.abs(o.x * TS - v.x) + Math.abs(o.y * TS - v.y);
  return s.objs.filter(o => o.k === k && (free || users(s, o) < o.lv * 2)).sort((a, b) => d(a) - d(b))[0];
}
function wander(s, v, say) {
  const g = solid(s), seen = reach(g);
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(v.x / TS + rnd(-5, 6)), y = Math.max(TOP, Math.floor(v.y / TS + rnd(-4, 5)));
    if (inMap(x, y) && seen[at(x, y)] && inLand(s, x, y)) return go(s, v, { xy: [x, y] }, 'idle', rnd(3, 7), say);
  }
  go(s, v, { xy: [12, 7 + (g[at(12, 7)] ? -1 : 0)] }, 'idle', 3, say);
}
const takers = (s, q) => s.vs.filter(o => o.q?.id === q.id).length;
function decide(s, v) {
  const home = pick(s, v, 'house', true);
  if (v.hp < 50 || v.en < 30) {
    const inn = pick(s, v, 'inn');
    if (inn && v.cash >= 5 * inn.lv) return go(s, v, { o: inn.id }, 'inn', 16 - 3 * inn.lv, v.hp < 50 ? '好痛，去休息' : '好睏，去旅館');
    return go(s, v, { o: home.id }, 'nap', 24, '回家睡覺');
  }
  if (v.full < 35) {
    const f = pick(s, v, 'food');
    if (f && v.cash >= 4 * f.lv) return go(s, v, { o: f.id }, 'eat', 7, '肚子餓了');
    return go(s, v, { o: home.id }, 'bread', 14, '回家啃乾糧');
  }
  if (v.cash >= gearCost(v.gear)) {
    const w = s.objs.find(o => o.k === 'shop' && o.lv > v.gear && users(s, o) < o.lv * 2);
    if (w) return go(s, v, { o: w.id }, 'buy', 5, '買新裝備！');
  }
  const all = s.qs.map(q => ({ q, ...judge(s, v, q), full: takers(s, q) >= (q.once ? 1 : 2), luck: rnd(-5, 5) - (q.type === v.last ? 6 : 0) }));
  const can = all.filter(a => a.ok && !a.full && s.gold >= a.q.r).sort((a, b) => b.score + b.luck - a.score - a.luck);
  if (can[0]) {
    const { q, why } = can[0];
    if (!go(s, v, { r: q.tier, n: v.id }, 'quest', TYPES[q.type].time * (1 + q.tier * .5), TYPES[q.type].n + '！' + why)) return;
    s.gold -= q.r; // 接單時先扣獎金，失敗退回
    v.q = { ...q }; v.last = q.type; return;
  }
  wander(s, v, !all.length ? '沒有任務呢' : all.some(a => a.ok && !a.full) ? '村庫付不出獎金' : all.every(a => a.full) ? '任務都有人了' : all.find(a => !a.ok).why);
}
function finish(s, v) {
  const act = v.act, o = s.objs.find(o => o.id === v.goal?.o);
  const pay = c => { c = Math.min(v.cash, c); v.cash -= c; c = Math.round(c * (1 + charm(s, o))); s.gold += c; return c; };
  v.act = 'idle'; v.left = .5; v.goal = null;
  if (act === 'inn') { pay(5 * o.lv); v.en = v.hp = 100; }
  else if (act === 'nap') { v.en = Math.max(v.en, 80); v.hp = Math.max(v.hp, 80); }
  else if (act === 'eat') { pay(4 * o.lv); v.full = 80 + o.lv * 10; }
  else if (act === 'bread') v.full = 65;
  else if (act === 'buy') { const c = gearCost(v.gear); if (v.cash >= c) { const got = pay(c); v.gear++; note(s, `${v.n}買了 ${v.gear} 級裝備，村庫 +${got} 金`); } }
  else if (act === 'quest') {
    const q = v.q, R = REGIONS[q.tier], m = R.mul, T = TYPES[q.type], good = JOBS[v.job].type === q.type ? 1.5 : 1;
    v.q = null; v.en -= (16 + q.tier * 4) * (v.tal.includes('early') ? .85 : 1); v.full -= 14;
    const L = Math.max(R.lv[0], Math.min(R.lv[1], v.lv)); // 經驗看區域等級，但不超過自己的等級
    let xp = 40 * L * v.ab * (good > 1 ? 1.2 : 1) * (v.tal.includes('study') ? 1.2 : 1);
    if (Math.random() < risk(v, q)) {
      v.hp = 25; s.gold += q.r; s.hurt++; xp *= .2;
      note(s, `${v.n}在${R.n}受傷撤退，獎金退回`); v.say = '痛痛痛…'; v.sayT = 4;
    } else {
      const k = q.once ? 2 : 1, got = { wood: 0, hide: 0, fame: m * k, coin: 0 };
      if (q.type === 'gather') { got.wood = Math.round(3 * m * good * k); got.coin = 2 * m; }
      if (q.type === 'hunt') { got.hide = Math.round(2 * m * good * k); got.coin = 9 * m; }
      if (q.type === 'explore') { got.fame = 2 * m * k; got.coin = 6 * m; const was = s.exp; s.exp += Math.round(2 * m * good * k);
        REGIONS.forEach(r => { if (was < r.need && s.exp >= r.need) note(s, `${v.n}發現了${r.n}！可以發布那裡的任務了`); }); }
      s.gold += feeOf(q); s.wood += got.wood; s.hide += got.hide; s.fame += got.fame; v.cash += q.r + got.coin; s.done++;
      if (q.once) { s.qs = s.qs.filter(x => x.id !== q.id); note(s, `${v.n}完成了特別委託：${R.n}${T.n}`); }
      const what = got.wood ? `木材 +${got.wood}` : got.hide ? `獸材 +${got.hide}` : `名聲 +${got.fame}`;
      note(s, `${v.n}完成${R.n}${T.n}，${what}`); v.say = what; v.sayT = 4;
    }
    v.xp += Math.round(xp);
    const was = v.lv; while (v.lv < 999 && v.xp >= xpNeed(v)) { v.xp -= xpNeed(v); levelUp(s, v, q.type); }
    if (v.lv > was) note(s, `${v.n}升到 ${v.lv} 級`);
  }
}
// 只在畫面開著時呼叫；沒有離線補算
function step(s, dt) {
  const was = day(s); s.clock += dt;
  if (day(s) > was) {
    const m = s.mark, d = k => Math.floor(s[k]) - Math.floor(m[k]), f = n => (n >= 0 ? '+' : '') + n;
    note(s, `昨天結算：完成 ${d('done')} 個任務、受傷 ${d('hurt')} 次，金 ${f(d('gold'))}、木材 ${f(d('wood'))}、獸材 ${f(d('hide'))}`);
    s.mark = stats(s);
  }
  if (s.clock >= s.invAt) visit(s);
  s.gold += s.vs.length * .04 * dt; // 微量稅收，避免村庫歸零後卡死
  for (const v of s.vs) {
    v.sayT -= dt; v.en = Math.max(0, v.en - .05 * dt); v.full = Math.max(0, v.full - .12 * dt);
    let t = dt;
    while (v.path.length && t > 0) {
      const [x, y] = v.path[0], d = Math.hypot(x - v.x, y - v.y), sp = SPEED * 84 / STEP[roadAt(s, cell(v.x), cell(v.y))];
      if (d <= sp * t) { v.x = x; v.y = y; v.path.shift(); t -= d / sp; }
      else { v.x += (x - v.x) / d * sp * t; v.y += (y - v.y) / d * sp * t; t = 0; }
    }
    if (!v.path.length && (v.left -= dt) <= 0) v.act === 'idle' ? decide(s, v) : finish(s, v);
  }
}
const okMan = v => v && typeof v.n === 'string' && GRADES[v.g] && JOBS[v.job] && TRAITS[v.tr] && Array.isArray(v.tal) && v.st && Object.keys(STATS).every(k => Number.isFinite(v.st[k])) && Array.isArray(v.look);
const validSave = o => !!(o && o.ver === 3 && Array.isArray(o.vs) && Array.isArray(o.qs) && Array.isArray(o.objs) && Array.isArray(o.log) && Array.isArray(o.inv) && o.road
  && o.vs.every(v => okMan(v) && Array.isArray(v.path)) && o.inv.every(okMan) && o.qs.every(q => TYPES[q.type] && REGIONS[q.tier]) && o.objs.every(b => KIND[b.k]) && o.objs.some(b => b.k === 'house'));
