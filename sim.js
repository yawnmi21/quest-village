// 模擬核心：規則、地圖、找路、村民行為。不碰畫面，sim.test.js 也直接載入這個檔。

// ---- 資料表 ----
const TS = 32; // 一格的像素數
const TYPES = { // st = 這種任務看哪兩項能力，hard = 難度係數，time = 在現場的秒數
  gather: { n: '採集', base: 6, time: 12, hard: .7, st: ['agi', 'luk'] },
  hunt: { n: '討伐', base: 12, time: 16, hard: 1, st: ['str', 'con'] },
  explore: { n: '探索', base: 10, time: 18, hard: .85, st: ['int', 'agi'] },
  boss: { n: '魔王', base: 50, time: 24, hard: 1 },
};
// m = 特產材料；mon = 兩種魔物與魔王
const REGIONS = [
  ['草原', 'hide', '藍史萊姆', '角兔', '野豬王'], ['迷霧森林', 'wood', '蘑菇怪', '森林狼', '古樹巨人'], ['古礦坑', 'ore', '洞窟蝙蝠', '小岩怪', '鑽地巨鼴'],
  ['毒沼', 'poison', '青蛙戰士', '毒蛇', '三頭沼蛇'], ['黃沙遺跡', 'relic', '沙蠍', '木乃伊', '巨沙蟲'], ['霜雪山', 'ice', '雪狼', '冰精靈', '雪怪王'],
  ['熔岩火山', 'fire', '火蜥蜴', '熔岩魔像', '赤焰龍'], ['海底神殿', 'pearl', '魚人', '發光水母', '巨大海妖'], ['天空島', 'feather', '鳥身女妖', '雷鳥', '獅鷲'],
  ['魔界', 'demon', '小惡魔', '黑暗騎士', '深淵魔王'],
].map(([n, m, a, b, c], i) => ({ n, m, i, mon: [a, b, c] }));
const MATS = { wood: '木材', hide: '獸材', ore: '礦石', poison: '毒草', relic: '古代遺物', ice: '冰晶', fire: '火焰石', pearl: '珍珠', feather: '羽毛', demon: '魔晶', stone: '強化石', awaken: '覺醒石',
  b0: '野豬獠牙', b1: '古樹之心', b2: '巨鼴利爪', b3: '三頭蛇鱗', b4: '沙蟲甲殼', b5: '雪怪毛皮', b6: '赤焰龍鱗', b7: '海妖觸鬚', b8: '獅鷲羽冠', b9: '魔王之角' }; // b0～b9 = 各區魔王素材
const STATS = { str: '力量', con: '體質', agi: '敏捷', luk: '運氣', int: '智慧' };
const JOBS = {
  sword: { n: '劍士', type: 'hunt' }, archer: { n: '弓手', type: 'hunt' },
  miner: { n: '礦工', type: 'gather' }, herb: { n: '草藥師', type: 'gather' },
  mage: { n: '法師', type: 'explore' }, explorer: { n: '探險家', type: 'explore' },
  // 隱藏職業：只有特定職業的父母才生得出來，兩種任務都拿手
  spell: { n: '魔劍士', type: 'hunt', two: 'explore', hide: 1 }, ranger: { n: '遊俠', type: 'explore', two: 'hunt', hide: 1 }, alch: { n: '鍊金術師', type: 'gather', two: 'explore', hide: 1 },
};
// sum = 初始能力總和，grow = 每級成長倍率，fee = 雇用金
const GRADES = [
  { n: 'D', sum: 20, grow: 1, tal: 0, fee: 40 }, { n: 'C', sum: 26, grow: 1.2, tal: 0, fee: 100 }, { n: 'B', sum: 33, grow: 1.4, tal: 1, fee: 250 },
  { n: 'A', sum: 41, grow: 1.7, tal: 1, fee: 700 }, { n: 'S', sum: 50, grow: 2, tal: 2, fee: 1800 },
  { n: 'SS', sum: 60, grow: 2.4, tal: 3, fee: 0 }, { n: 'SSS', sum: 72, grow: 3, tal: 3, fee: 0 }, // 只靠後代出生
];
const ODDS = [[60, 30, 9, 1, 0], [45, 34, 16, 4.5, .5], [30, 35, 24, 9, 2], [20, 33, 30, 13, 4]]; // 公會 Lv.1～MAX 的品級機率 %
const TRAITS = { greedy: '貪財', timid: '膽小', curious: '好奇', loyal: '重情義', lazy: '懶散', bold: '好勝' };
const TALENTS = {
  hunter: { n: '獵人直覺', d: '討伐 +15%' }, picker: { n: '採集高手', d: '採集 +15%' }, path: { n: '尋路者', d: '探索 +15%' },
  early: { n: '早起', d: '體力消耗 −15%' }, study: { n: '好學', d: '經驗值 +20%' },
  star: { n: '天選之人', d: '所有委託 +15%' }, // SSS 專屬
};
const TAL_POOL = Object.keys(TALENTS).filter(t => t !== 'star');
const PAIR_JOB = { 'mage+sword': 'spell', 'archer+explorer': 'ranger', 'herb+miner': 'alch' }; // 父母職業（排序後）→ 隱藏職業
const GOOD_TRAIT = ['bold+timid', 'loyal+loyal', 'curious+lazy', 'greedy+loyal', 'bold+curious'];
const goodAt = (v, type) => JOBS[v.job].type === type || JOBS[v.job].two === type;
const TAL_TYPE = { hunt: 'hunter', gather: 'picker', explore: 'path' };
const NAMES = '艾莉,米雅,露娜,蘇菲,莉莉,諾拉,克萊兒,艾瑪,黛西,薇拉,琪琪,蘿絲,安娜,芙蘿,茉莉,伊芙,塔妮,蜜拉,奧莉,夏綠,珊卓,瑪琳,蕾娜,卡菈,妮娜,葛蕾,菲歐,席拉,愛琳,艾妲,娜塔,貝兒,寶拉,佩琪,露西,雅莉,海倫,琳達,喬伊,薇薇'.split(',');
const HAIRS = 8, CLOTHS = 6, STYLES = 3; // 外觀：髮型 × 髮色 × 衣服顏色
// 裝備：品質倍率、名稱依星階（★1～★5）
const QUAL = [['普通', 1], ['精良', 1.3], ['稀有', 1.7], ['史詩', 2.2], ['傳說', 3]];
const GEAR = {
  w: { n: '武器', d: '成功率', names: ['青銅劍', '鋼鐵劍', '秘銀劍', '龍牙劍', '星辰劍'] },
  a: { n: '防具', d: '受傷率', names: ['皮甲', '鎖子甲', '秘銀胸甲', '龍鱗鎧', '星辰鎧'] },
  c: { n: '飾品', d: '經驗值', names: ['木護符', '銀戒指', '藍寶石項鍊', '龍眼墜飾', '星辰頭冠'] },
};
// cost = [金, 木材, 獸材, [其他材料, 數量]?]；up = 升到 Lv.2、3 的花費；door = 有出入口；walk = 可踩過
const KIND = {
  guild: { n: '公會', cat: 'b', w: 5, h: 3, door: 1, one: 1, cost: [0, 0, 0], up: [[180, 40, 10], [900, 220, 160], [20000, 1500, 1000, ['relic', 300]]], d: ['常駐委託欄 2', '常駐委託欄 3・優秀旅人增加', '常駐委託欄 4・優秀旅人大幅增加', '常駐委託欄 5・優秀旅人最多'] },
  house: { n: '小屋', cat: 'b', w: 3, h: 3, door: 1, cost: [60, 15, 0], up: [[150, 45, 0], [420, 110, 40], [3000, 400, 200, ['ice', 80]]], d: ['床位 2', '床位 3', '床位 4', '床位 5'] },
  food: { n: '餐廳', cat: 'b', w: 3, h: 3, door: 1, cost: [50, 12, 0], up: [[200, 60, 25], [850, 200, 170], [6000, 600, 400, ['pearl', 100]]], d: ['座位 2・料理', '座位 4・飽食恢復提升・料理效果較久', '座位 6・飽食全滿・料理效果更久', '座位 8・料理效果最久'] },
  inn: { n: '旅館', cat: 'b', w: 5, h: 3, door: 1, cost: [90, 20, 0], up: [[260, 70, 10], [800, 240, 120], [8000, 800, 400, ['feather', 100]]], d: ['房間 2', '房間 4・恢復加快', '房間 6・恢復更快', '房間 8・恢復最快'] },
  shop: { n: '武器店', cat: 'b', w: 3, h: 3, door: 1, cost: [80, 20, 6], up: [[260, 70, 45], [1100, 180, 260], [8000, 600, 600, ['fire', 120]]], d: ['武器貨架 3 格', '武器貨架 6 格', '武器貨架 9 格', '武器貨架 12 格'] },
  armor: { n: '防具店', cat: 'b', w: 3, h: 3, door: 1, cost: [120, 30, 20], up: [[400, 90, 70], [1500, 250, 260, ['ore', 60]], [8000, 600, 600, ['ice', 150]]], d: ['防具・飾品貨架 3 格', '防具・飾品貨架 6 格', '防具・飾品貨架 9 格', '防具・飾品貨架 12 格'] },
  smith: { n: '鐵匠鋪', cat: 'b', w: 3, h: 3, door: 1, cost: [100, 30, 10], up: [[1200, 150, 0, ['ore', 120]], [5000, 400, 0, ['ore', 400]], [30000, 1000, 500, ['b6', 10]]], d: ['製作・強化：最高精良', '製作・強化：最高稀有', '製作・強化：最高史詩', '製作・強化：最高傳說'] },
  church: { n: '教堂', cat: 'b', w: 3, h: 3, door: 1, one: 1, cost: [800, 150, 60], up: [[3000, 400, 200], [12000, 1000, 600, ['relic', 80]], [50000, 2000, 1000, ['b9', 5]]], d: ['婚禮・教官 1 名', '婚禮・教官 2 名・孩子升品 +5%', '婚禮・教官 3 名・孩子升品 +10%', '婚禮・教官 4 名・孩子升品 +15%'] },
  pot: { n: '大鍋', cat: 'b', w: 2, h: 2, one: 1, cost: [150, 40, 10], d: ['分解裝備，換成強化石'] },
  dirt: { n: '泥土路', cat: 'r', road: 1, cost: [2, 0, 0], d: ['移動速度 +20%'] },
  stone: { n: '石板路', cat: 'r', road: 2, cost: [5, 0, 0], d: ['移動速度 +40%'] },
  flower: { n: '花叢', cat: 'd', w: 1, h: 1, walk: 1, cost: [8, 0, 0], d: ['可通行'] },
  bush: { n: '灌木', cat: 'd', w: 1, h: 1, cost: [10, 0, 0] },
  planter: { n: '花箱', cat: 'd', w: 1, h: 1, cost: [15, 3, 0] },
  tree: { n: '樹', cat: 'd', w: 1, h: 1, cost: [15, 0, 0] },
  fence: { n: '柵欄', cat: 'd', w: 1, h: 1, cost: [3, 1, 0] },
  sign: { n: '路牌', cat: 'd', w: 1, h: 1, cost: [8, 2, 0] },
  rock: { n: '石頭', cat: 'd', w: 1, h: 1, cost: [6, 0, 0] },
  fire: { n: '營火', cat: 'd', w: 1, h: 1, cost: [15, 5, 0] },
  // 高級裝飾：用特產建造，周圍商店收入加成較高
  fountain: { n: '噴水池', cat: 'd', w: 2, h: 2, charm: .08, cost: [500, 0, 0, ['pearl', 40]], d: ['周圍商店收入 +8%'] },
  statue: { n: '女神像', cat: 'd', w: 1, h: 1, charm: .08, cost: [800, 0, 0, ['relic', 60]], d: ['周圍商店收入 +8%'] },
  icesc: { n: '冰雕', cat: 'd', w: 1, h: 1, charm: .06, cost: [300, 0, 0, ['ice', 40]], d: ['周圍商店收入 +6%'] },
  brazier: { n: '火焰燈台', cat: 'd', w: 1, h: 1, charm: .06, cost: [300, 0, 0, ['fire', 40]], d: ['周圍商店收入 +6%'] },
  windmill: { n: '風車', cat: 'd', w: 2, h: 2, charm: .08, cost: [600, 100, 0, ['feather', 40]], d: ['周圍商店收入 +8%'] },
  obelisk: { n: '魔晶塔', cat: 'd', w: 1, h: 1, charm: .1, cost: [1000, 0, 0, ['demon', 40]], d: ['周圍商店收入 +10%'] },
};
// 村莊 16×16 起，每次 +4 格，到 32×32
const LANDS = [null, { cost: [600, 80, 0], fame: 60 }, { cost: [2500, 300, 150], fame: 500 }, { cost: [9000, 800, 500, ['ore', 150]], fame: 1500 }, { cost: [30000, 2000, 1500, ['ice', 150]], fame: 4000 }];
const DAY = 600; // 在線 10 分鐘為一個村莊日
const VISIT = 300; // 每 5 分鐘來一批旅人
const ONCE = 2; // 單次委託（不含魔王）最多同時掛幾個
const LAIR = 8; // 探索度到這裡就找到魔王巢穴
const BAG = 60; // 倉庫裝備上限
const LOVE = 200; // 好感滿了，孩子升品機率 +10%
const wedFee = (a, b) => 2000 * Math.max(a.gen, b.gen) ** 2; // 婚禮費，越後代越貴
const INSIDE = { inn: 'inn', nap: 'house', eat: 'food', bread: 'house', buy: 'shop' };

// ---- 小工具 ----
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const open = (s, i) => s.reg[i].st > 0;
const lvOf = (i, star) => { const a = 1 + 20 * i + 200 * (star - 1); return [a, a + 19]; }; // 每區 20 級，每星 +200 級
const mulOf = q => 1 + (lvOf(q.tier, q.star)[0] - 1) / 10;
const baseOf = q => TYPES[q.type].base * mulOf(q);
const feeOf = q => Math.round(baseOf(q) * (q.once ? 4.5 : 1.8)); // 完成後委託人付給村莊的錢
const size = q => q.star + 1; // 魔王組隊人數：★1 2 人～★5 6 人
const TRAVEL = i => 15 + 12 * i; // 單程秒數，越遠越久
const best = (s, k) => s.objs.reduce((m, o) => o.k === k ? Math.max(m, o.lv) : m, 0);
const slots = s => best(s, 'guild') + 1;
const beds = s => s.objs.reduce((n, o) => o.k === 'house' ? n + o.lv + 1 : n, 0);
const xpNeed = v => 10 * v.lv * v.lv; // 每級所需經驗與等級平方成正比
const day = s => Math.floor(s.clock / DAY) + 1;
const note = (s, t) => { s.log.unshift([day(s), t]); s.log.length = Math.min(s.log.length, 40); };
const have = (s, k) => k === 'wood' || k === 'hide' ? s[k] : s.mat[k] || 0;
const gain = (s, k, n) => { if (k === 'wood' || k === 'hide') s[k] += n; else s.mat[k] = (s.mat[k] || 0) + n; };
const afford = (s, c) => s.gold >= c[0] && s.wood >= c[1] && s.hide >= c[2] && (!c[3] || have(s, c[3][0]) >= c[3][1]);
const spend = (s, c, k = 1) => { s.gold -= c[0] * k; s.wood -= Math.floor(c[1] * k); s.hide -= Math.floor(c[2] * k); if (c[3]) gain(s, c[3][0], -Math.floor(c[3][1] * k)); };
const topStar = s => Math.max(...s.reg.map(r => r.st));

// ---- 能力、裝備與成功率 ----
// 標準村民：C 級、職業對口，在 L 級時相關能力的平均值；推薦等級就是用它算的
const ref = L => 5.2 + 1.8 * (L - 1);
const needOf = q => q.type === 'boss' ? ref(lvOf(q.tier, q.star)[1]) * TYPES.boss.hard : ref(lvOf(q.tier, q.star)[0]) * TYPES[q.type].hard;
const bonus = it => it ? .08 * QUAL[it.q][1] * (1 + .5 * (it.star - 1)) : 0;
const gb = (v, k) => bonus(v.eq[k]);
function score(v, type) {
  if (type === 'boss') return Math.max(score(v, 'gather'), score(v, 'hunt'), score(v, 'explore')); // 打魔王時各用所長
  const [a, b] = TYPES[type].st;
  return (v.st[a] + v.st[b]) / 2 * (1 + gb(v, 'w')) * (v.tal.includes(TAL_TYPE[type]) ? 1.15 : 1) * (v.tal.includes('star') ? 1.15 : 1) * fx(type);
}
const rel = (v, q) => score(v, q.type) / needOf(q);
const risk = (v, q) => Math.min(.75, Math.max(.02, 1.1 - rel(v, q))) * (1 - Math.min(.6, gb(v, 'a'))) * fx('risk'); // 受傷機率：剛好達標 10%，防具再降低
const itemName = it => `${QUAL[it.q][0]} ${GEAR[it.k].names[it.star - 1]}`;
const price = it => 50 * (it.q + 1) ** 2 * (1 + 20 * (it.star - 1));
function rollItem(s, star, luck) { // luck 越高越容易出好品質
  let q = 0; while (q < 4 && Math.random() < [.25, .25, .25, .2][q] * luck) q++;
  return { id: s.iid++, k: pickOne(Object.keys(GEAR)), star, q };
}
function addItem(s, it) {
  if (s.items.length < BAG) return s.items.push(it), true;
  s.mat.stone = (s.mat.stone || 0) + meltValue(it); return false; // 倉庫滿了直接換成強化石
}
const meltValue = it => (it.q + 1) ** 2 * it.star;
// 升級時能力怎麼分配：一半看職業，一半看剛做完的任務
function weights(job, type) {
  const w = {}, a = TYPES[JOBS[job].type].st, b = TYPES[type === 'boss' ? JOBS[job].type : type].st;
  for (const k in STATS) w[k] = (a.includes(k) ? .3 : .4 / 3) / 2 + (b.includes(k) ? .35 : .1) / 2;
  return w;
}
function levelUp(s, v, type) {
  const add = 5 * GRADES[v.g].grow, w = weights(v.job, type);
  for (const k in STATS) v.st[k] += add * w[k];
  v.lv++; s.ups++;
}

// ---- 地圖：34×36 格。0-1 列是出村道路，2 列是大路，3 列以下是村莊 ----
const MW = 34, MH = 36, TOP = 3, GATE = [17, 2], EXIT = [16, 17]; // EXIT = 村口兩格的 x
const at = (x, y) => y * MW + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
const landSize = s => 16 + 4 * s.land;
const inLand = (s, x, y) => { const n = landSize(s), m = (MW - n) / 2; return x >= m && x < m + n && y >= TOP && y < TOP + n; };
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
    if (y === GATE[1] || inLand(s, x, y) || (y < GATE[1] && EXIT.includes(x))) g[at(x, y)] = 0;
  for (const o of s.objs) if (!KIND[o.k].walk) fill(g, o.k, o.x, o.y);
  cache.set(s, { rev: s.rev, g });
  return g;
}
function fill(g, k, x, y) { for (let j = 0; j < KIND[k].h; j++) for (let i = 0; i < KIND[k].w; i++) g[at(x + i, y + j)] = 1; }
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
// 大路與村莊之間有柵欄，只能從村口進出
const passable = (g, x, y, a, b) => inMap(a, b) && !g[at(a, b)] && !(y !== b && Math.min(y, b) === GATE[1] && !EXIT.includes(x));
function reach(g) { // 從村口走得到的格子
  const seen = new Uint8Array(MW * MH), q = [GATE];
  seen[at(...GATE)] = 1;
  for (const [x, y] of q) for (const [i, j] of DIRS) if (passable(g, x, y, x + i, y + j) && !seen[at(x + i, y + j)]) { seen[at(x + i, y + j)] = 1; q.push([x + i, y + j]); }
  return seen;
}
const STEP = [84, 70, 60], SPEED = 80; // 草地、泥土路、石板路的成本；速度與成本成反比
const roadAt = (s, x, y) => y <= GATE[1] ? 1 : s.road[at(x, y)] || 0;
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
  if (K.one && moving == null && s.objs.some(o => o.k === k)) return '只能建造一座';
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inLand(s, x + i, y + j)) return '超出村莊範圍';
    const o = objAt(s, x + i, y + j);
    if (o && o.id !== moving && !(K.road && KIND[o.k].walk)) return `與${KIND[o.k].n}重疊`;
  }
  if (K.road) return s.road[at(x, y)] === K.road ? '已鋪設' : '';
  if (K.walk) return '';
  const objs = s.objs.filter(o => o.id !== moving);
  const g = solid(s).slice();
  const old = s.objs.find(o => o.id === moving);
  if (old) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[at(old.x + i, old.y + j)] = 0;
  fill(g, k, x, y);
  const seen = reach(g), ok = o => { const [a, b] = door(o); return inMap(a, b) && seen[at(a, b)]; };
  if (K.door && !ok({ k, x, y })) return '入口被擋住';
  const bad = objs.find(o => KIND[o.k].door && !ok(o));
  return bad ? `會擋住${KIND[bad.k].n}的入口` : '';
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
    if (K.cat === 'b') note(s, `${K.n}完工`);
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
function invested(o) { // 建造加升級的總花費 [金, 木材, 獸材, [[特殊材料, 數量]…]]，拆除時退一半
  const c = [0, 0, 0, []];
  for (const x of [KIND[o.k].cost, ...(KIND[o.k].up || []).slice(0, o.lv - 1)]) { for (let i = 0; i < 3; i++) c[i] += x[i]; if (x[3]) c[3].push(x[3]); }
  return c;
}
function removeObj(s, id) {
  const o = s.objs.find(o => o.id === id);
  if (!o || o.k === 'guild') return '公會無法拆除';
  if (o.k === 'house' && beds(s) - o.lv - 1 < s.vs.length) return '還有村民住在這裡';
  if (clerkOf(s, o)) return '有店員在這裡工作';
  if ((o.k === 'shop' || o.k === 'armor') && s.objs.filter(b => b.k === o.k).length === 1 && s.shelf.some(x => SHOP_OF[x.k] === o.k)) return '貨架上還有商品';
  if (o.k === 'church' && (s.wed.length || s.old.some(p => p.role === 'coach'))) return '還有教官或新婚夫妻';
  const c = invested(o); spend(s, c.slice(0, 3), -.5); for (const [k, n] of c[3]) gain(s, k, Math.floor(n / 2));
  s.objs = s.objs.filter(x => x !== o); changed(s); return '';
}
function removeRoad(s, x, y) { const r = s.road[at(x, y)]; if (!r) return false; s.gold += r === 1 ? 1 : 2; delete s.road[at(x, y)]; changed(s); return true; }
function upgrade(s, id) {
  const o = s.objs.find(o => o.id === id), c = o && KIND[o.k].up?.[o.lv - 1];
  if (!c || !afford(s, c)) return false;
  spend(s, c); o.lv++; note(s, `${KIND[o.k].n}升到 Lv.${o.lv}`); return true;
}
function expand(s) {
  const L = LANDS[s.land + 1]; if (!L || s.fame < L.fame || !afford(s, L.cost)) return false;
  spend(s, L.cost); s.land++; changed(s); note(s, `村莊擴張到 ${landSize(s)}×${landSize(s)}`); return true;
}
// 周圍 2 格內每個裝飾 +3% 收入，最多 +30%
const close = (o, d) => d.x < o.x + KIND[o.k].w + 2 && d.x + KIND[d.k].w > o.x - 2 && d.y < o.y + KIND[o.k].h + 2 && d.y + KIND[d.k].h > o.y - 2; // 相距 2 格內
function charm(s, o) { // 一般裝飾每個 +3%（上限 30%），高級裝飾另外加，合計上限 50%
  let a = 0, b = 0; for (const d of s.objs) if (KIND[d.k].cat === 'd' && close(o, d)) { if (KIND[d.k].charm) b += KIND[d.k].charm; else a += .03; }
  return Math.min(.5, Math.min(.3, a) + b);
}
// 相鄰加成：[建築, 旁邊要有的建築（d = 任一裝飾）, 效果]
const COMBO = [['shop', 'smith', '收入 +15%'], ['armor', 'smith', '收入 +15%'], ['food', 'inn', '收入 +10%'], ['house', 'd', '在家休息時完全恢復'], ['inn', 'smith', '太吵：休息時間 +15%']];
const combo = (s, o) => o ? COMBO.filter(([k, by]) => k === o.k && s.objs.some(d => d !== o && (by === 'd' ? KIND[d.k].cat === 'd' : d.k === by) && close(o, d))) : [];
const comboPay = (s, o) => combo(s, o).reduce((a, [k]) => a + ({ shop: .15, armor: .15, food: .1 }[k] || 0), 0);

// ---- 旅人與村民 ----
function traveler(s, g, job) { // 隨機產生一位旅人；g、job 不給就照機率抽
  if (g == null) {
    const odds = ODDS[best(s, 'guild') - 1]; let r = rnd(0, 100); g = 0;
    while (g < 4 && (r -= odds[g]) >= 0) g++;
    if (g >= 3) s.pity = 0; else if (++s.pity >= 30) { g = 3; s.pity = 0; } // 保底：連續 30 位沒有 A 級以上，下一位必為 A
  }
  job ||= pickOne(Object.keys(JOBS).filter(k => !JOBS[k].hide));
  const G = GRADES[g], st = {}, fav = TYPES[JOBS[job].type].st, w = {};
  let left = G.sum - 10, tw = 0;
  for (const k in STATS) { st[k] = 2; w[k] = rnd(.5, 1.5) * (fav.includes(k) ? 2 : 1); tw += w[k]; }
  for (const k in STATS) st[k] += left * w[k] / tw;
  const tal = []; while (tal.length < G.tal) { const t = pickOne(TAL_POOL); if (!tal.includes(t)) tal.push(t); }
  const used = new Set(s.vs.map(v => v.n).concat((s.inv || []).map(t => t.n)));
  const n = pickOne(NAMES.filter(x => !used.has(x)).concat(used.size >= NAMES.length ? NAMES : []));
  const style = Math.min(5, Object.keys(JOBS).indexOf(job)) * STYLES + Math.floor(Math.random() * STYLES);
  return { n, g, job, tr: pickOne(Object.keys(TRAITS)), tal, st, look: [style, Math.floor(Math.random() * HAIRS), Math.floor(Math.random() * CLOTHS)] };
}
const newMan = (s, t) => ({ ...t, id: s.vid++, lock: undefined, lv: 1, xp: 0, gen: 1, ab: 1, eq: { w: null, a: null, c: null }, hp: 100, en: 90, full: 85, cash: 10,
  x: mid(...GATE)[0], y: mid(...GATE)[1], path: [], goal: null, act: 'idle', left: 1, say: '請多指教！', sayT: 6, q: null, last: '' });
function visit(s) { // 新的一批旅人；保留的那位留下
  s.inv = s.inv.filter(t => t.lock);
  while (s.inv.length < 3) s.inv.push(traveler(s));
  s.invAt = s.clock + VISIT; note(s, '新的旅人來到村口');
}
const feeFor = (s, t) => Math.round(GRADES[t.g].fee * (1 + .3 * Math.max(0, s.vs.length - 2))); // 村民越多，雇用金越高
function hire(s, i) {
  const t = s.inv[i]; if (!t) return '找不到這位旅人';
  if (s.vs.length >= beds(s)) return '床位不足';
  if (s.gold < feeFor(s, t)) return '金幣不足';
  s.gold -= feeFor(s, t); s.inv.splice(i, 1); const v = newMan(s, t); talk(v, line(v, 'hello'), 6); s.vs.push(v); note(s, `${t.n}（${GRADES[t.g].n} ${JOBS[t.job].n}）加入村莊`); return '';
}
const lock = (s, i) => s.inv.forEach((t, j) => { t.lock = j === i && !t.lock; });
const fameOf = v => Math.floor(v.lv / 2) + v.g * 5;
// 退休：role = coach 教官、clerk 店員（o = 店的 id）、gone 離開村莊
const CLERK_AT = ['food', 'inn', 'shop', 'armor']; // 有收入的店
const coachMax = s => best(s, 'church');
const clerkOf = (s, o) => s.old.find(p => p.role === 'clerk' && p.o === o?.id);
const clerkBoost = (s, o) => { const p = clerkOf(s, o); return p ? .1 + .02 * p.g : 0; }; // 店員讓那間店收入 +10%～+22%
const coachBoost = (s, v) => 1 + .1 * s.old.filter(p => p.role === 'coach' && p.lv > v.lv).length; // 每位比自己高等的教官，經驗值 +10%
function retire(s, id, role = 'gone', o) {
  const v = s.vs.find(v => v.id === id); if (!v) return '找不到村民';
  if (v.q?.type === 'boss' && !v.q.wait) return '討伐魔王中，回來後才能退休';
  if (s.wed.some(w => w.a === id || w.b === id)) return '孩子出生前無法退休';
  if (role === 'coach' && s.old.filter(p => p.role === 'coach').length >= coachMax(s)) return coachMax(s) ? '教官名額已滿（升級教堂）' : '需要教堂';
  if (role === 'clerk') { const b = s.objs.find(b => b.id === o); if (!b || !CLERK_AT.includes(b.k)) return '找不到這間店'; if (clerkOf(s, b)) return '這間店已有店員'; }
  if (v.q) s.gold += v.q.r; // 委託中退休，報酬退回
  for (const k in v.eq) if (v.eq[k]) addItem(s, v.eq[k]); // 裝備留在倉庫
  s.fame += fameOf(v); s.vs = s.vs.filter(x => x !== v);
  for (const k in s.love) if (k.split('-').includes(String(id))) delete s.love[k];
  s.old.unshift({ id: v.id, n: v.n, g: v.g, job: v.job, lv: v.lv, gen: v.gen, look: v.look, pa: v.pa, role, o: role === 'clerk' ? o : undefined });
  const gone = s.old.filter(p => p.role === 'gone'); if (gone.length > 60) s.old.splice(s.old.indexOf(gone.at(-1)), 1); // 家譜只留最近 60 位離村者
  const where = role === 'clerk' ? `在${KIND[s.objs.find(b => b.id === o).k].n}當店員` : role === 'coach' ? '成為教官' : '離開村莊';
  note(s, `${v.n}以 Lv.${v.lv} 退休，${where}。名聲 +${fameOf(v)}`); return '';
}
function dismiss(s, id) { const p = s.old.find(p => p.id === id && p.role !== 'gone'); if (!p) return '找不到這位'; p.role = 'gone'; delete p.o; note(s, `${p.n}離開了村莊`); return ''; }

// ---- 好感、結婚、後代 ----
const pairKey = (a, b) => a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
const loveOf = (s, a, b) => s.love[pairKey(a, b)] || 0;
const addLove = (s, a, b, n) => { const k = pairKey(a, b); s.love[k] = Math.min(LOVE, (s.love[k] || 0) + n); };
const mateOf = (s, v) => v.mate != null ? s.vs.find(o => o.id === v.mate) : null;
function match(a, b) { // 相性 0～2：職業互補 +1、個性合得來 +1
  const tr = [a.tr, b.tr].sort().join('+');
  return (JOBS[a.job].type !== JOBS[b.job].type ? 1 : 0) + (GOOD_TRAIT.includes(tr) ? 1 : 0);
}
const childJob = (a, b) => PAIR_JOB[[a.job, b.job].sort().join('+')];
function childOdds(s, a, b) { // [最低品級, 最高品級, 升一級的機率]
  const lo = Math.max(a.g, b.g), cap = Math.min(a.g, b.g) >= 5 ? 6 : Math.min(a.g, b.g) >= 4 ? 5 : 4;
  return [Math.min(lo, cap), Math.min(lo + 1, cap), .1 + .05 * match(a, b) + .05 * Math.max(0, best(s, 'church') - 1) + (loveOf(s, a, b) >= LOVE ? .1 : 0)];
}
const childAb = (a, b) => Math.min(3, Math.round((Math.max(a.ab, b.ab) + .3) * 10) / 10);
function canWed(s, a, b) {
  if (!best(s, 'church')) return '需要教堂';
  if (a === b || !a || !b) return '找不到村民';
  if (a.mate != null || b.mate != null) return '已經結婚了';
  if (s.gold < wedFee(a, b)) return '金幣不足';
  return '';
}
function wed(s, ida, idb) {
  const a = s.vs.find(v => v.id === ida), b = s.vs.find(v => v.id === idb), why = canWed(s, a, b); if (why) return why;
  s.gold -= wedFee(a, b); a.mate = b.id; b.mate = a.id; talk(a, line(a, 'wed'), 5); b.next = [line(b, 'wed'), 1.8];
  s.wed.push({ a: a.id, b: b.id, out: (a.lv <= b.lv ? a : b).id }); // 預設等級低的一方在孩子出生時退休；什麼時候生由村長決定
  note(s, `${a.n}和${b.n}在教堂舉行了婚禮！`); return '';
}
function birth(s, w, role = 'coach') { // 迎接孩子：w.out 退休（role 教官或離開），孩子加入村莊
  const a = s.vs.find(v => v.id === w.a), b = s.vs.find(v => v.id === w.b);
  if (!a || !b) { s.wed = s.wed.filter(x => x !== w); return '找不到村民'; }
  const out = w.out === b.id ? b : a;
  if (out.q?.type === 'boss' && !out.q.wait) return `${out.n}討伐魔王中，回來後再迎接孩子`;
  if (role === 'coach' && s.old.filter(p => p.role === 'coach').length >= coachMax(s)) role = 'gone';
  const [lo, hi, up] = childOdds(s, a, b), g = Math.random() < up ? hi : lo, job = childJob(a, b) || pickOne([a.job, b.job]);
  const t = traveler(s, Math.min(4, g), job); t.g = g;
  for (const k in STATS) t.st[k] += GRADES[g].sum / 5 - GRADES[Math.min(4, g)].sum / 5 + .1 * (a.st[k] + b.st[k]); // 繼承父母能力各 10%
  const keep = [...a.tal, ...b.tal].filter(x => x !== 'star'); t.tal = keep.length ? [pickOne(keep)] : [];
  while (t.tal.length < GRADES[g].tal) { const x = pickOne(TAL_POOL.filter(x => !t.tal.includes(x))); if (!x) break; t.tal.push(x); }
  if (g === 6) t.tal.push('star');
  const pa = Math.random() < .5 ? a : b;
  t.tr = pickOne([a.tr, b.tr]); t.look = [JOBS[job].hide ? pa.look[0] : t.look[0], a.look[1], b.look[2]];
  s.wed = s.wed.filter(x => x !== w); a.mate = b.mate = null;
  retire(s, out.id, role);
  const c = newMan(s, t); Object.assign(c, { gen: Math.max(a.gen, b.gen) + 1, ab: childAb(a, b), pa: [a.n, b.n], sayT: 6 }); c.say = line(c, 'baby'); s.vs.push(c);
  note(s, `${a.n}和${b.n}的孩子${c.n}（${GRADES[g].n} ${JOBS[job].n}）誕生了！`); return '';
}
// 覺醒：用覺醒石升品級，最高 S；SS、SSS 只能靠後代
const awakeCost = v => [v.g + 1, 20 * (v.g + 1)]; // [覺醒石, 需要等級]
function awaken(s, v) {
  const [n, lv] = awakeCost(v);
  if (v.g >= 4) return '已是最高品級'; if (v.lv < lv) return `需要 Lv.${lv}`; if (have(s, 'awaken') < n) return '覺醒石不足';
  gain(s, 'awaken', -n); v.g++;
  while (v.tal.length < GRADES[v.g].tal) { const t = pickOne(TAL_POOL.filter(t => !v.tal.includes(t))); v.tal.push(t); }
  note(s, `${v.n}覺醒為 ${GRADES[v.g].n} 級！`); return '';
}

// ---- 裝備 ----
function findItem(s, id) {
  const it = s.items.find(i => i.id === id) || s.shelf.find(i => i.id === id); if (it) return { it };
  for (const v of s.vs) for (const k in v.eq) if (v.eq[k]?.id === id) return { it: v.eq[k], v };
  return {};
}
function equip(s, v, id) {
  const it = s.items.find(i => i.id === id); if (!it) return '找不到裝備';
  s.items = s.items.filter(i => i !== it); if (v.eq[it.k]) s.items.push(v.eq[it.k]); v.eq[it.k] = it; return '';
}
function unequip(s, v, k) {
  if (!v.eq[k]) return ''; if (s.items.length >= BAG) return '倉庫已滿';
  s.items.push(v.eq[k]); v.eq[k] = null; return '';
}
// 鐵匠鋪製作 → 放上武器店／防具店的貨架 → 村民自己來買
const SHOP_OF = { w: 'shop', a: 'armor', c: 'armor' };
const shelfCap = (s, k) => 3 * best(s, SHOP_OF[k]);
const shelfUsed = (s, k) => s.shelf.filter(x => SHOP_OF[x.k] === SHOP_OF[k]).length;
// 製作：品質用抽的。投入量（標準、×2、×4）和添加素材會提高好品質的機率；鐵匠鋪等級決定最高品質
const ADD = [1, 2, 4];
const EXTRAS = ['stone', ...REGIONS.slice(3).map(r => r.m), ...REGIONS.map((r, i) => 'b' + i), 'awaken']; // 強化石、毒沼以後的特產、魔王素材、覺醒石
const isBoss = k => /^b\d$/.test(k);
const extraPts = k => k === 'stone' ? 10 : k === 'awaken' ? 50 : isBoss(k) ? 30 + 3 * +k[1] : k ? 8 + 4 * REGIONS.findIndex(r => r.m === k) : 0;
const extraNeed = (k, star) => k === 'awaken' ? 1 : isBoss(k) ? star : 5 * star;
const craftCost = (k, star, add = 0) => { const m = ADD[add], n = 4 * star * m; return [20 * (1 + 20 * (star - 1)) * m, k === 'w' ? 2 * n : n, k === 'w' ? n : 2 * n, star > 1 ? ['ore', 5 * star * m] : undefined]; };
function craftOdds(lv, add, ex) { // [普通, 精良, 稀有, 史詩, 傳說] 的機率；加了覺醒石的 Lv.3 鐵匠鋪才做得出傳說
  const pts = [0, 15, 30][add] + extraPts(ex), cap = lv + ((ex === 'awaken' || isBoss(ex)) && lv >= 3 ? 1 : 0), out = [];
  let left = 1;
  for (let q = 0; q < 5; q++) { const up = q < cap ? Math.min(.95, [.4, .25, .1, .05][q] + pts / 100 * [.7, .5, .37, .2][q]) : 0; out.push(left * (1 - up)); left *= up; }
  return out;
}
function craft(s, k, star, add = 0, ex = '') {
  const lv = best(s, 'smith'); if (!lv) return '需要鐵匠鋪';
  if (!GEAR[k] || !(star >= 1 && star <= topStar(s))) return '還不能製作這個星階'; if (!ADD[add] || (ex && !EXTRAS.includes(ex))) return '無效的設定'; if (star >= 4 && !isBoss(ex)) return '★4 以上需要添加魔王素材';
  const c = craftCost(k, star, add); if (!afford(s, c) || (ex && have(s, ex) < extraNeed(ex, star))) return '材料不足';
  const shelf = shelfUsed(s, k) < shelfCap(s, k);
  if (!shelf && s.items.length >= BAG) return '貨架和倉庫都滿了';
  const p = craftOdds(lv, add, ex); let r = Math.random(), q = 0;
  while (q < 4 && p[q + 1] > 0 && (r -= p[q]) >= 0) q++;
  s.cnt.bad = q ? 0 : (s.cnt.bad || 0) + 1; if (s.cnt.bad >= 10) { q = 1; s.cnt.bad = 0; } // 保底：連續 10 次普通，這次至少精良
  const it = { id: s.iid++, k, star, q };
  spend(s, c); if (ex) gain(s, ex, -extraNeed(ex, star)); (shelf ? s.shelf : s.items).push(it);
  s.news = [`做好了 ${itemName(it)}${shelf ? '，放上貨架' : '，放進倉庫'}`, s.clock + 6]; note(s, `鐵匠鋪做好了${itemName(it)}${shelf ? '，放上貨架' : '，放進倉庫'}`); return '';
}
function shelve(s, id) {
  const it = s.items.find(i => i.id === id); if (!it) return '找不到裝備';
  if (!best(s, SHOP_OF[it.k])) return `需要${KIND[SHOP_OF[it.k]].n}`; if (shelfUsed(s, it.k) >= shelfCap(s, it.k)) return '貨架已滿（升級商店）';
  s.items = s.items.filter(i => i !== it); s.shelf.push(it); return '';
}
function unshelve(s, id) {
  const it = s.shelf.find(i => i.id === id); if (!it) return '找不到裝備'; if (s.items.length >= BAG) return '倉庫已滿';
  s.shelf = s.shelf.filter(i => i !== it); s.items.push(it); return '';
}
const forgeCost = it => [80 * (it.q + 1) ** 2 * (1 + 20 * (it.star - 1)), 4 * (it.q + 1) * it.star]; // [金, 強化石]
function forge(s, id) { // 鐵匠鋪：提升一階品質
  const { it } = findItem(s, id), lv = best(s, 'smith'); if (!it) return '找不到裝備'; if (!lv) return '需要鐵匠鋪';
  if (it.q >= lv) return it.q >= 4 ? '已是最高品質' : '鐵匠鋪等級不足';
  const [g, n] = forgeCost(it); if (s.gold < g || have(s, 'stone') < n) return '材料不足';
  s.gold -= g; gain(s, 'stone', -n); it.q++; return '';
}
function melt(s, id) { // 大鍋：分解成強化石
  if (!best(s, 'pot')) return '需要大鍋';
  const it = s.items.find(i => i.id === id); if (!it) return '找不到裝備';
  s.items = s.items.filter(i => i !== it); gain(s, 'stone', meltValue(it)); return '';
}

// ---- 世界：區域、升星、委託 ----
const bossOpen = (s, i, star) => star <= s.reg[i].win || (star === s.reg[i].st && s.reg[i].ex >= LAIR);
const starCost = (s, i) => { const n = s.reg[i].st; return [3000 * n * n, 0, 0, [REGIONS[i].m, 40 * n]]; };
function upStar(s, i) {
  const r = s.reg[i];
  if (r.st >= 5) return '已是最高星級'; if (r.win < r.st || r.frag < 1) return `需要打倒 ★${r.st} 魔王取得地圖碎片`;
  if (!afford(s, starCost(s, i))) return '材料不足';
  spend(s, starCost(s, i)); r.frag--; r.st++; r.ex = 0; note(s, `${REGIONS[i].n}升為 ★${r.st}`); return '';
}
function post(s, tier, kind, star = s.reg[tier].st) { // kind：keep 常駐、once 單次、boss 魔王
  if (!open(s, tier)) return null;
  if (kind === 'keep' && s.qs.filter(q => !q.once).length >= slots(s)) return null;
  if (kind === 'once' && s.qs.filter(q => q.once && q.type !== 'boss').length >= ONCE) return null;
  if (kind === 'boss' && (!bossOpen(s, tier, star) || s.qs.some(q => q.type === 'boss' && q.tier === tier))) return null;
  const type = kind === 'boss' ? 'boss' : Object.keys(TYPES).find(k => k !== 'boss' && !s.qs.some(q => q.tier === tier && q.type === k)) || 'gather';
  const q = { id: s.qid++, type, tier, star, r: 0 }; if (kind !== 'keep') q.once = 1;
  q.r = Math.round(baseOf(q) * (q.once ? 2 : 1)); s.qs.push(q); return q;
}
function newGame() {
  const s = { ver: 7, raid: { at: 1800 }, year: { n: 1, fame: 0, done: 0 }, ach: {}, cnt: { raid: 0, top: 0, job: 0 }, cup: [], speed: 1, shelf: [], love: {}, wed: [], old: [], saved: 0, clock: 0, rev: 0, land: 0, gold: 220, wood: 30, hide: 0, fame: 0, mat: {}, items: [], iid: 1, qid: 1, nid: 3, vid: 0, pity: 0, road: {},
    reg: REGIONS.map((r, i) => ({ st: i ? 0 : 1, ex: 0, win: 0, frag: 0 })),
    objs: [{ id: 1, k: 'guild', x: 15, y: 6, lv: 1 }, { id: 2, k: 'house', x: 10, y: 6, lv: 1 }],
    qs: [{ id: 0, type: 'gather', tier: 0, star: 1, r: 8 }], vs: [], inv: [], invAt: 90, log: [], done: 0, hurt: 0, ups: 0, mark: null };
  s.vs.push(newMan(s, traveler(s, 1, 'sword')), newMan(s, traveler(s, 1, 'herb')));
  s.vs[1].x += TS;
  const rd = (x, y) => { s.road[at(x, y)] = 1; };
  for (let y = 3; y < 6; y++) rd(17, y);
  for (let y = 5; y < 10; y++) rd(14, y);
  for (let x = 14; x < 18; x++) rd(x, 5);
  for (let x = 11; x < 18; x++) rd(x, 9);
  s.mark = stats(s); return s;
}
const stats = s => ({ gold: s.gold, wood: s.wood, hide: s.hide, done: s.done, hurt: s.hurt });
// 舊存檔（第二階段）：地圖往右下搬 5 格、往上 4 格，任務中的村民回村、獎金退回
function migrate(o) {
  if (o?.ver === 6) { Object.assign(o, { ver: 7, raid: { at: o.clock + 900 }, year: { n: Math.floor(o.clock / YEAR) + 1, fame: o.fame, done: o.done }, ach: {}, cnt: { raid: 0, top: 0, job: 0 }, cup: [], speed: 1 }); return o; } // 第五階段：魔物來襲、年度評選、成就
  if (o?.ver === 5) { o.ver = 6; o.shelf = []; for (const w of o.wed) delete w.at; return migrate(o); } // 加入貨架；生孩子改由村長決定
  if (o?.ver === 4) { Object.assign(o, { ver: 5, love: {}, wed: [], old: [] }); return migrate(o); } // 第三階段 → 第四階段：只多出好感、婚姻、退休名單
  if (o?.ver !== 3) return o;
  const sh = k => at(k % 24 + 5, Math.floor(k / 24) - 4);
  o.road = Object.fromEntries(Object.entries(o.road || {}).map(([k, r]) => [sh(+k), r]));
  for (const b of o.objs || []) { b.x += 5; b.y -= 4; }
  o.iid = 1; o.items = []; o.mat = {};
  const exp = o.exp || 0;
  o.reg = REGIONS.map((r, i) => ({ st: i === 0 || (i === 1 && exp >= 20) || (i === 2 && exp >= 110) ? 1 : 0, ex: i === 0 ? Math.min(LAIR, exp / 3) : 0, win: 0, frag: 0 }));
  for (const v of o.vs || []) {
    if (v.q) o.gold += v.q.r;
    Object.assign(v, { q: null, path: [], goal: null, act: 'idle', left: 1, x: mid(...GATE)[0], y: mid(...GATE)[1], eq: { w: v.gear ? { id: o.iid++, k: 'w', star: 1, q: Math.min(2, v.gear - 1) } : null, a: null, c: null } });
    delete v.gear;
  }
  o.qs = (o.qs || []).filter(q => o.reg[q.tier]?.st).map(q => ({ ...q, star: 1 }));
  delete o.exp; o.ver = 4; return migrate(o);
}

// 村民對委託的評分；畫面上「誰想接」也用同一個函式
function judge(s, v, q) {
  const tr = v.tr, L = lvOf(q.tier, q.star), boss = q.type === 'boss';
  const pay = 22 * Math.min(3, q.r / baseOf(q)) * (tr === 'greedy' ? 1.5 : 1);
  const joined = s.vs.some(o => o !== v && o.q?.id === q.id), mate = (tr === 'loyal' && joined ? 24 : 0) + (boss && joined ? 18 : 0); // 魔王隊伍有人在等，比較想加入
  const like = (tr === 'curious' && q.type === 'explore' ? 22 : tr === 'timid' && q.type === 'gather' ? 10 : tr === 'bold' && (q.type === 'hunt' || boss) ? 16 : 0) + (q.once ? 8 : 0);
  const skill = goodAt(v, q.type) ? 14 : 0, wife = mateOf(s, v), duo = wife && wife.q?.id === q.id ? 20 : 0;
  const top = Math.max(...s.reg.map((r, i) => r.st ? lvOf(i, r.st)[1] : 0));
  const easy = !boss && v.lv > L[1] + 15 && top > L[1] + 20 ? 16 : 0; // 有更難的地方可去，就嫌太簡單
  const fear = Math.max(0, (boss ? 1.2 : 1.1) - rel(v, q)) * 60 * ({ timid: 1.6, greedy: .7, bold: .5 }[tr] || 1);
  const tired = (100 - Math.min(v.en, v.full, v.hp)) * (tr === 'lazy' ? .4 : .25);
  const sc = pay + mate + like + skill + duo - fear - tired - easy, ok = sc >= 24;
  const why = ok
    ? [[duo * 3, '和另一半一起'], [pay, '報酬不錯'], [mate * 2, boss ? '隊友在等我' : '有伴同行'], [like * 2, boss ? '一起打倒牠！' : q.once ? '單次委託！' : tr === 'curious' ? '想去看看' : tr === 'bold' ? '來一較高下' : '交給我吧'], [skill * 2, '我的拿手活']].sort((a, b) => b[0] - a[0])[0][1]
    : fear > 8 && fear >= tired ? '太危險了' : tired > 12 ? '有點累' : easy ? '太簡單了' : '報酬太少';
  return { ok, score: sc, why };
}
function spot(s, goal) {
  if (goal.o != null) return door(s.objs.find(o => o.id === goal.o));
  if (goal.r != null) return [EXIT[goal.n % 2], 0]; // 出村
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
  go(s, v, { xy: [GATE[0], TOP + (g[at(GATE[0], TOP)] ? -1 : 0)] }, 'idle', 3, say);
}
const takers = (s, q) => s.vs.filter(o => o.q?.id === q.id).length;
const cap = q => q.type === 'boss' ? size(q) : q.once ? 1 : 2;
// 商店賣的裝備：星階跟著最高星級，品質看商店等級
function wish(s, v) { // 貨架上比身上好、而且買得起的裝備，挑提升最多的
  let w = null;
  for (const it of s.shelf) {
    const up = bonus(it) - gb(v, it.k), o = up > 1e-9 && v.cash >= price(it) && pick(s, v, SHOP_OF[it.k]);
    if (o && (!w || up > w.up)) w = { o, it, up };
  }
  return w;
}
function wantOf(s, v) { // 貨架上沒有合適的，就向村長提出需求：錢夠買、提升最多的一件
  let w = null, top = Math.max(1, best(s, 'smith'));
  for (const k in GEAR) for (let star = 1; star <= topStar(s); star++) for (let q = 0; q <= top; q++) {
    const it = { k, star, q }, up = bonus(it) - gb(v, k);
    if (up > 1e-9 && price(it) <= v.cash && (!w || up > w.up)) w = { ...it, up };
  }
  if (w) delete w.up; return w;
}
function decide(s, v) {
  const home = pick(s, v, 'house', true);
  if (v.hp < 50 || v.en < 30) {
    const inn = pick(s, v, 'inn');
    if (inn && v.cash >= 5 * inn.lv) return go(s, v, { o: inn.id }, 'inn', (16 - 3 * inn.lv) * (combo(s, inn).length ? 1.15 : 1), v.hp < 50 ? '受傷了，去休息' : '好睏，去旅館');
    return go(s, v, { o: home.id }, 'nap', 24, '回家睡覺');
  }
  if (v.full < 35) {
    const f = pick(s, v, 'food');
    if (f && v.cash >= 4 * f.lv) return go(s, v, { o: f.id }, 'eat', 7, '肚子餓了');
    return go(s, v, { o: home.id }, 'bread', 14, '回家吃乾糧');
  }
  const w = wish(s, v);
  if (w) return go(s, v, { o: w.o.id, it: w.it.id }, 'buy', 5, `買${GEAR[w.it.k].n}！`);
  const want = wantOf(s, v), was = v.want; v.want = want || undefined;
  if (want && (!was || itemName(was) !== itemName(want) || was.star !== want.star)) { v.say = `想要${itemName(want)}`; v.sayT = 4; }
  if (raidSoon(s)) return wander(s, v, line(v, 'warn'));
  const all = s.qs.map(q => ({ q, ...judge(s, v, q), full: takers(s, q) >= cap(q) || q.fight, luck: rnd(-5, 5) - (q.type === v.last ? 6 : 0) }));
  const can = all.filter(a => a.ok && !a.full && s.gold >= a.q.r).sort((a, b) => b.score + b.luck - a.score - a.luck);
  if (can[0]) {
    const { q, why } = can[0], tot = 2 * TRAVEL(q.tier) + TYPES[q.type].time;
    if (!go(s, v, { r: q.tier, n: v.id }, 'quest', q.type === 'boss' ? 150 : tot, Math.random() < .5 ? TYPES[q.type].n + '！' + why : line(v, 'go', q.type))) return;
    s.gold -= q.r; // 接下時先付報酬，失敗退回
    v.q = { ...q, tot }; if (q.type === 'boss') v.q.wait = 1; v.last = q.type; return;
  }
  const why = !all.length ? '沒有委託呢' : all.some(a => a.ok && !a.full) ? '村庫付不出報酬' : all.every(a => a.full) ? '委託都有人接了' : all.find(a => !a.ok).why;
  if (Math.random() < .25 && chat(s, v)) return wander(s, v);
  wander(s, v, why === '村庫付不出報酬' || Math.random() < .4 ? why : line(v, 'idle')); // 沒事做時多半閒聊，重要的原因一定說
}
// 魔王戰：隊伍在村口集合，人數到齊才出發；勝率看全隊平均實力
const bossWin = (ps, q) => Math.min(.97, Math.max(.02, 3 * ps.reduce((a, v) => a + rel(v, q), 0) / ps.length - 2.4)); // 平均剛好達標 60%
function muster(s) {
  for (const q of s.qs) if (q.type === 'boss' && !q.fight) {
    const ps = s.vs.filter(v => v.q?.id === q.id && v.act === 'quest' && !v.path.length);
    if (ps.length < size(q)) continue;
    const win = Math.random() < bossWin(ps, q); q.fight = 1;
    ps.forEach((v, j) => { Object.assign(v.q, { wait: 0, win, lead: j === 0 }); v.left = v.q.tot; });
    note(s, `${ps.map(v => v.n).join('、')}出發討伐${REGIONS[q.tier].mon[2]}`);
  }
}
function questDone(s, v) {
  const q = v.q, R = REGIONS[q.tier], m = mulOf(q), T = TYPES[q.type], good = goodAt(v, q.type) ? 1.5 : 1, boss = q.type === 'boss';
  const pals = s.vs.filter(o => o !== v && o.q?.id === q.id && !o.q.wait);
  v.q = null; v.en -= (16 + q.tier * 2) * (v.tal.includes('early') ? .85 : 1) * fx('en'); v.full -= 14;
  if (q.wait) { s.gold += q.r; v.say = '等不到隊友…'; v.sayT = 4; return; } // 魔王隊伍沒湊齊，退回報酬
  const L = lvOf(q.tier, q.star), lv = Math.max(L[0], Math.min(L[1], v.lv)); // 經驗看區域等級，但不超過自己的等級
  let xp = 70 * lv * v.ab * (good > 1 ? 1.2 : 1) * (v.tal.includes('study') ? 1.2 : 1) * (1 + gb(v, 'c')) * (boss ? 3 : 1) * coachBoost(s, v) * fx('xp');
  if (!q.wait) for (const o of pals) addLove(s, v, o, (boss ? 10 : 4) * (v.tr === 'loyal' ? 1.5 : 1));
  const hurt = boss ? !q.win || Math.random() < risk(v, q) * .5 : Math.random() < risk(v, q);
  if (hurt) { v.hp = 25; s.hurt++; talk(v, line(v, 'hurt')); }
  if (boss ? !q.win : hurt) {
    s.gold += q.r; xp *= .2;
    if (boss) { talk(v, line(v, 'lose')); if (q.lead) { const Q = s.qs.find(x => x.id === q.id); if (Q) Q.fight = 0; note(s, `討伐${R.mon[2]}失敗，隊伍撤退`); } }
    else note(s, `${v.n}在${R.n}受傷撤退，報酬退回`);
  } else if (boss) {
    v.cash += q.r;
    if (q.lead) {
      const r = s.reg[q.tier]; s.gold += Math.round(feeOf(q) * fx('gold')); s.fame += Math.round(10 * m); gain(s, R.m, Math.round(10 * q.star * (q.tier < 2 ? m : 1))); s.done++;
      const got = [];
      for (let i = 0; i < 1 + (q.star > 2); i++) { const it = rollItem(s, q.star, 2.2); addItem(s, it); got.push(itemName(it)); }
      gain(s, 'b' + q.tier, 1 + q.star); got.push(`${MATS['b' + q.tier]} ×${1 + q.star}`);
      if (Math.random() < .3 + .1 * q.star) { gain(s, 'awaken', 1); got.push('覺醒石'); }
      if (q.star === r.win + 1) {
        r.win = q.star; r.frag++; got.push('地圖碎片');
        const nx = s.reg[q.tier + 1]; if (q.star === 1 && nx && !nx.st) { nx.st = 1; note(s, `通往${REGIONS[q.tier + 1].n}的道路開通了！`); }
      }
      s.qs = s.qs.filter(x => x.id !== q.id);
      note(s, `打倒了${R.mon[2]}！獲得 ${got.join('、')}`);
    }
    talk(v, line(v, 'win'), 5);
  } else {
    const k = q.once ? 2 : 1, got = { wood: 0, hide: 0, fame: Math.round(m * k), coin: 0, spec: 0 };
    if (q.type === 'gather') { got.wood = Math.round(3 * m * good * k); got.coin = 2 * m; got.spec = Math.round(2 * good * k * q.star); }
    if (q.type === 'hunt') { got.hide = Math.round(2 * m * good * k); got.coin = 9 * m; got.spec = Math.round(good * k * q.star); }
    if (q.type === 'explore') {
      got.fame = Math.round(2 * m * k); got.coin = 6 * m; const r = s.reg[q.tier];
      if (q.star === r.st && r.win < r.st && r.ex < LAIR) { r.ex += good * k; if (r.ex >= LAIR) note(s, `${v.n}找到了${R.n}的魔王巢穴！`); }
    }
    if (q.tier < 2) got.spec = 0;
    s.gold += Math.round(feeOf(q) * fx('gold')); s.wood += got.wood; s.hide += got.hide; s.fame += got.fame; if (got.spec) gain(s, R.m, got.spec); v.cash += q.r + got.coin; s.done++;
    let drop = '';
    if (Math.random() < .05 * k) { const it = rollItem(s, q.star, 1); addItem(s, it); drop = itemName(it); note(s, `${v.n}帶回了${drop}`); }
    if (q.once) { s.qs = s.qs.filter(x => x.id !== q.id); note(s, `${v.n}完成單次委託：${R.n}${T.n}`); }
    const what = drop || (got.spec ? `${MATS[R.m]} +${got.spec}` : got.wood ? `木材 +${got.wood}` : got.hide ? `獸材 +${got.hide}` : `名聲 +${got.fame}`);
    note(s, `${v.n}完成${R.n}${T.n}：${what}`); talk(v, Math.random() < .35 ? line(v, 'back', q.tier) : what);
  }
  grow(s, v, xp, q.type);
}
function grow(s, v, xp, type) {
  v.xp += Math.round(xp);
  const was = v.lv; while (v.lv < 999 && v.xp >= xpNeed(v)) { v.xp -= xpNeed(v); levelUp(s, v, type); }
  if (v.lv > was) { note(s, `${v.n}升到 Lv.${v.lv}`); if (!(v.sayT > 0)) talk(v, line(v, 'lv')); }
}
function finish(s, v) {
  const act = v.act, o = s.objs.find(o => o.id === v.goal?.o), goal = v.goal;
  const pay = c => { c = Math.min(v.cash, c); v.cash -= c; c = Math.round(c * (1 + charm(s, o) + clerkBoost(s, o) + comboPay(s, o))); s.gold += c; return c; };
  v.act = 'idle'; v.left = .5; v.goal = null;
  if (act === 'inn') { pay(5 * o.lv); v.en = v.hp = 100; }
  else if (act === 'nap') { const n = combo(s, o).length ? 100 : 80; v.en = Math.max(v.en, n); v.hp = Math.max(v.hp, n); }
  else if (act === 'eat') { pay(4 * o.lv); v.full = Math.min(100, 80 + o.lv * 10); }
  else if (act === 'bread') v.full = 65;
  else if (act === 'buy') {
    const it = s.shelf.find(x => x.id === goal.it);
    if (it && v.cash >= price(it) && bonus(it) > gb(v, it.k)) {
      const asked = v.want && v.want.k === it.k && bonus(it) >= bonus(v.want);
      const got = pay(price(it)); s.shelf = s.shelf.filter(x => x !== it); if (v.eq[it.k]) addItem(s, v.eq[it.k]);
      v.eq[it.k] = it; if (asked) v.want = undefined; talk(v, asked ? '終於買到了！' : line(v, 'buy')); note(s, `${v.n}買了${itemName(it)}，村庫 +${got} 金`);
    } else { v.say = '被買走了…'; v.sayT = 3; }
  }
  else if (act === 'quest') questDone(s, v);
}
// ---- 村民對話：依個性、事件、區域，好感高的兩人碰面會聊兩句 ----
const TALK = {
  go: {
    gather: { greedy: ['能撿到值錢的東西嗎？', '採得越多賺越多！'], timid: ['採集的話應該不危險吧…', '我會快去快回的'], curious: ['不知道會找到什麼呢', '說不定有沒見過的草藥！'],
      loyal: ['村裡的材料就交給我', '大家需要的我都帶回來'], lazy: ['採集還算輕鬆…', '慢慢採就好了吧'], bold: ['看我採得比誰都多！', '採集也要拿第一'] },
    hunt: { greedy: ['魔物身上應該有好東西', '討伐的報酬可不少'], timid: ['我、我會小心的…', '希望別遇到太兇的…'], curious: ['想看看那邊的魔物長怎樣', '來研究一下牠們的弱點'],
      loyal: ['我去保護大家！', '為了村子出發！'], lazy: ['打完就回來睡覺', '速戰速決吧'], bold: ['讓我來一較高下！', '魔物們，等著吧！'] },
    explore: { greedy: ['找找看有沒有寶箱', '探索說不定能發大財'], timid: ['不要迷路就好…', '地圖我帶好了…'], curious: ['未知的地方最棒了！', '那一帶還沒去過呢'],
      loyal: ['我去幫大家探路', '回來告訴大家路況'], lazy: ['走慢一點也沒關係吧', '邊走邊休息好了'], bold: ['最深處由我來踏破！', '沒有我去不了的地方'] },
    boss: { greedy: ['魔王的寶物歸我了！', '這筆報酬值得拚'], timid: ['大家在的話…我會加油', '好可怕…但我不能退縮'], curious: ['終於能見到魔王了', '魔王到底有多強呢'],
      loyal: ['我會守住大家的背後', '一起活著回來！'], lazy: ['這次不能偷懶了', '打完要休息三天'], bold: ['魔王，我來了！', '這一戰我等很久了'] },
  },
  idle: { greedy: ['存款又多了一點', '哪裡有賺錢的委託呢', '想買更好的裝備'], timid: ['今天也平安無事…', '村子裡最安全了', '外面的魔物好可怕'],
    curious: ['那棟新房子是什麼？', '今天有什麼新鮮事嗎', '好想去更遠的地方看看'], loyal: ['大家今天都好嗎？', '有需要幫忙的嗎', '這個村子真好'],
    lazy: ['好想睡午覺…', '今天就放個假吧', '呼啊…'], bold: ['手好癢，想打一場', '我又變強了', '下次換更難的委託'],
    all: ['天氣真好', '今天吃什麼呢', '村子越來越熱鬧了', '聽說公會來了新委託', '散步真舒服', '要去餐廳坐坐嗎'] },
  back: [['草原的風好舒服', '角兔又在亂跳了'], ['森林裡霧好大', '差點被蘑菇怪絆倒'], ['礦坑裡好暗…', '全身都是灰塵'], ['毒沼的味道好難聞', '還好沒被毒蛇咬到'], ['沙子跑進鞋子裡了', '遺跡裡有好多奇怪的文字'],
    ['冷死了，好想泡熱水', '雪山的景色好漂亮'], ['熱到快融化了', '火山那邊好燙'], ['海底神殿好神秘', '頭髮都濕透了'], ['從天空島看下來好高', '雷鳥的叫聲好響'], ['魔界的空氣好沉重', '能活著回來真好']],
  lv: { greedy: ['升級了，報酬能更高吧？'], timid: ['我也變強了一點…'], curious: ['升級了！想學更多'], loyal: ['能幫上更多忙了'], lazy: ['升級了…可以休息了嗎'], bold: ['又變強了！'],
    all: ['升級了！', '感覺身體變輕了', '力量湧上來了'] },
  buy: ['買到了！', '這個好用！', '穿起來剛剛好', '錢花得值得'],
  hurt: ['好痛…', '失手了…', '下次不會輸的', '得先回去治療'],
  win: ['勝利！', '我們做到了！', '魔王被打倒了！', '大家辛苦了！'],
  lose: ['可惡…', '下次一定贏', '魔王太強了…'],
  warn: ['魔物要來了，留在村裡', '要守住村子！', '大家準備迎擊！'],
  guard: ['擊退了！', '村子守住了！', '哼，不堪一擊'],
  fall: ['守不住…', '對不起，大家…', '下次一定守住'],
  recall: ['趕回來了！', '村子沒事吧？', '我回來幫忙了！'],
  hello: ['請多指教！', '今天開始住在這裡了', '終於找到落腳的地方'],
  wed: ['我會讓妳幸福的', '以後請多指教', '好緊張…'],
  baby: ['我會努力的！', '請多指教！', '我會成為跟媽媽一樣的冒險者'],
  feast: ['好香！', '今天的料理好好吃', '吃飽就有力氣了', '這道菜是誰做的？'],
  job: ['新的職業，新的開始', '這身衣服還不太習慣', '要重新學很多東西呢'],
  pair: [['今天要一起出委託嗎？', '好啊，一起去！'], ['上次多虧有妳', '彼此彼此啦'], ['要不要去餐廳吃點東西？', '正好我也餓了'], ['妳最近進步好多', '真的嗎？好開心'], ['明天會放晴嗎？', '應該會吧'], ['下次一起打魔王吧', '一言為定！']],
  mate: [['今天也辛苦了', '妳也是，早點休息'], ['有妳在真好', '我也這麼覺得'], ['孩子出生後要教她什麼呢？', '當然是先學會吃飯！'], ['一起去散步吧', '嗯，走吧']],
  kin: [['媽媽，我今天又變強了！', '真了不起'], ['我出門了！', '路上小心喔'], ['我想跟媽媽一樣厲害', '妳一定會比我更強']],
};
function line(v, k, sub) { let t = TALK[k]; if (sub != null) t = t[sub]; return pickOne(Array.isArray(t) ? t : [...(t[v.tr] || []), ...(t.all || [])]); }
const talk = (v, text, t = 4) => { v.say = text; v.sayT = t; };
function chat(s, v) { // 附近有好感高、夫妻或母女的村民，就聊兩句；回傳是否聊了
  for (const o of s.vs) {
    if (o === v || o.act !== 'idle' || o.sayT > 0 || o.next || Math.abs(o.x - v.x) > 4 * TS || Math.abs(o.y - v.y) > 4 * TS) continue;
    const kind = v.mate === o.id ? 'mate' : v.pa?.includes(o.n) || o.pa?.includes(v.n) ? 'kin' : loveOf(s, v, o) >= 60 ? 'pair' : '';
    if (!kind) continue;
    const [a, b] = pickOne(TALK[kind]), [x, y] = kind === 'kin' && o.pa?.includes(v.n) ? [o, v] : [v, o]; // 母女對話由孩子先開口
    talk(x, a); y.next = [b, 1.8]; return true;
  }
  return false;
}

// ---- 料理：在餐廳用素材做料理，效果持續一段時間（同時只有一道） ----
const DISH = [ // [名稱, 材料, 數量, 說明, 效果]
  ['草原燉肉', 'hide', 40, '討伐 +15%', { hunt: 1.15 }], ['森林蘑菇湯', 'wood', 60, '採集 +15%', { gather: 1.15 }], ['礦工便當', 'ore', 30, '體力消耗 −30%', { en: .7 }],
  ['藥草粥', 'poison', 30, '受傷率 −30%', { risk: .7 }], ['古代香料茶', 'relic', 30, '探索 +15%', { explore: 1.15 }], ['雪花冰', 'ice', 30, '經驗值 +20%', { xp: 1.2 }],
  ['火山咖哩', 'fire', 30, '所有委託 +10%', { hunt: 1.1, gather: 1.1, explore: 1.1 }], ['海鮮大餐', 'pearl', 30, '委託金 +20%', { gold: 1.2 }],
  ['雲朵舒芙蕾', 'feather', 30, '移動速度 +30%', { speed: 1.3 }], ['魔界辣鍋', 'demon', 30, '經驗值 +50%', { xp: 1.5 }],
];
let FEAST = {}; // shortcut: 料理效果放在全域，score、risk 不用多傳 s；每次 step 更新。同時模擬多個村莊時要先 step 該村
const fx = k => FEAST[k] || 1;
const dishTime = s => DAY * (1 + .5 * (best(s, 'food') - 1)); // 餐廳越高級，效果越久
function cook(s, i) {
  const d = DISH[i]; if (!d) return '找不到料理'; if (!best(s, 'food')) return '需要餐廳'; if (have(s, d[1]) < d[2]) return '材料不足';
  gain(s, d[1], -d[2]); s.dish = { i, until: s.clock + dishTime(s) }; FEAST = d[4];
  note(s, `餐廳做了${d[0]}（${d[3]}）`); for (const v of s.vs) if (!v.q && Math.random() < .6) talk(v, line(v, 'feast'));
  return '';
}

// ---- 魔物來襲：每隔一段時間有魔物攻向村口，留在村裡的村民迎擊 ----
const RAID = [1500, 2400], WARN = 60; // 間隔 25～40 分鐘；來襲前 60 秒預告
const raidSoon = s => s.reg[0].win > 0 && s.raid.at - s.clock <= WARN;
function raidFoe(s) { // 依村民平均等級，挑打得過的最難區域
  const avg = s.vs.reduce((a, v) => a + v.lv, 0) / Math.max(1, s.vs.length); let f = [0, 1];
  s.reg.forEach((r, i) => { for (let st = 1; st <= r.st; st++) if (lvOf(i, st)[0] <= avg + 10 && lvOf(i, st)[0] >= lvOf(...f)[0]) f = [i, st]; });
  return { tier: f[0], star: f[1], n: 2 + Math.floor(s.vs.length / 2) };
}
const guards = s => s.vs.filter(v => !v.q || v.q.wait); // 在村裡的人（魔王隊伍在村口集合的也算）
const raidOdds = (s, f) => { const q = { type: 'hunt', ...f }; return Math.min(.95, Math.max(.05, 1.5 * guards(s).reduce((a, v) => a + rel(v, q), 0) / f.n - .8)); };
function recall(s) { // 叫出委託中的村民趕回村（魔王戰除外），報酬退回
  let n = 0;
  for (const v of s.vs) if (v.q && v.q.type !== 'boss') { s.gold += v.q.r; v.q = null; Object.assign(v, { act: 'idle', left: .5, path: [], goal: null }); talk(v, line(v, 'recall')); [v.x, v.y] = mid(...GATE); n++; }
  return n;
}
function raidTick(s) {
  if (s.clock < s.raid.at - WARN) return;
  if (!s.reg[0].win) { s.raid.at = s.clock + 600; return; } // 打倒第一隻魔王後才會來襲
  if (!s.raid.foe) { s.raid.foe = raidFoe(s); const R = REGIONS[s.raid.foe.tier]; note(s, `${R.mon[0]}和${R.mon[1]}正朝村莊過來！`); }
  if (s.clock < s.raid.at) return;
  const f = s.raid.foe, q = { type: 'hunt', ...f }, R = REGIONS[f.tier], m = mulOf(q), ps = guards(s), win = ps.length > 0 && Math.random() < raidOdds(s, f);
  if (win) {
    const gold = Math.round(feeOf(q) * f.n * 1.5), got = [`金 +${gold}`]; s.gold += gold; s.fame += Math.round(2 * m * f.n); s.cnt.raid++;
    if (f.tier < 2) { s.hide += Math.round(2 * m * f.n); got.push('獸材'); } else { gain(s, R.m, 2 * f.n * f.star); got.push(MATS[R.m]); }
    if (Math.random() < .5) { const it = rollItem(s, f.star, 1.5); addItem(s, it); got.push(itemName(it)); }
    if (Math.random() < .2) { gain(s, 'awaken', 1); got.push('覺醒石'); }
    s.news = [`擊退了魔物！${got.join('、')}`, s.clock + 20];
  } else { s.cnt.lost = (s.cnt.lost || 0) + 1; const lost = Math.floor(s.gold * .1); s.gold -= lost; s.news = [`村莊被魔物攻破，損失 ${lost} 金`, s.clock + 20]; }
  const L = lvOf(f.tier, f.star);
  for (const v of ps) {
    if (!win || Math.random() < risk(v, q) * .5) { v.hp = Math.min(v.hp, 25); s.hurt++; }
    talk(v, line(v, win ? 'guard' : 'fall'), 5);
    grow(s, v, 70 * Math.max(L[0], Math.min(L[1], v.lv)) * v.ab * coachBoost(s, v) * (win ? 1.5 : .3), 'hunt');
  }
  note(s, s.news[0]); s.raid = { at: s.clock + rnd(...RAID) };
}

// ---- 年度評選：12 天一年，和鄰近村莊比這一年的名聲與完成委託 ----
const YEAR = 12 * DAY;
const RIVALS = ['橡木村', '白石鎮', '風車村', '港口鎮'];
const yearScore = s => Math.round(s.fame - s.year.fame + 2 * (s.done - s.year.done));
const rivalScore = (n, i) => Math.round(6000 * 1.1 ** (n - 1) * [1.4, 1, .7, .45][i]);
const PRIZE = [[3000, 3], [1500, 2], [800, 1], [400, 0], [200, 0]]; // 第 1～5 名：[金 × 年數, 覺醒石]
function yearTick(s) {
  const n = s.year.n; if (s.clock < n * YEAR) return;
  const me = yearScore(s), rank = 1 + RIVALS.filter((r, i) => rivalScore(n, i) > me).length, [g, a] = PRIZE[rank - 1];
  s.gold += g * n; if (a) gain(s, 'awaken', a); if (rank === 1) s.cnt.top++;
  s.cup.unshift({ y: n, rank, sc: me }); s.cup.length = Math.min(s.cup.length, 5);
  s.news = [`第 ${n} 年度評選：第 ${rank} 名！獎勵 金 ${g * n}${a ? `・覺醒石 ${a}` : ''}`, s.clock + 30]; note(s, s.news[0]);
  s.year = { n: n + 1, fame: s.fame, done: s.done };
}

// ---- 轉職：Lv.30 以上可換職業，等級與能力保留；當過組合職業可轉隱藏職業 ----
const jobCost = v => 1000 * v.gen * (1 + Math.floor(v.lv / 100));
const jobsFor = v => Object.keys(JOBS).filter(j => j !== v.job && (!JOBS[j].hide || Object.entries(PAIR_JOB).some(([p, h]) => h === j && p.split('+').every(x => x === v.job || v.past?.includes(x)))));
function changeJob(s, v, job) {
  if (v.lv < 30) return '需要 Lv.30'; if (v.q) return '委託中無法轉職'; if (!jobsFor(v).includes(job)) return '無法轉為這個職業'; if (s.gold < jobCost(v)) return '金幣不足';
  s.gold -= jobCost(v); v.past ||= []; if (!v.past.includes(v.job)) v.past.push(v.job);
  if (!JOBS[job].hide) v.look[0] = Math.min(5, Object.keys(JOBS).indexOf(job)) * STYLES + v.look[0] % STYLES;
  note(s, `${v.n}從${JOBS[v.job].n}轉職為${JOBS[job].n}`); talk(v, line(v, 'job')); v.job = job; v.want = undefined; s.cnt.job++; return '';
}

// ---- 倍速：打倒魔界 ★1 魔王後 2 倍，★5 後 3 倍 ----
const speedMax = s => s.reg[9].win >= 5 ? 3 : s.reg[9].win ? 2 : 1;

// ---- 成就：達成時自動領獎。只能往後加，存檔用索引記錄 ----
const allMen = s => [...s.vs, ...s.old];
const ACH = [
  ['新手村長', '完成 10 件委託', s => s.done >= 10, [200, 0]],
  ['熟練村長', '完成 100 件委託', s => s.done >= 100, [1000, 1]],
  ['傳奇村長', '完成 1000 件委託', s => s.done >= 1000, [10000, 3]],
  ['熱鬧起來了', '村民達到 6 人', s => s.vs.length >= 6, [300, 0]],
  ['小鎮', '村民達到 12 人', s => s.vs.length >= 12, [2000, 1]],
  ['大城鎮', '村民達到 20 人', s => s.vs.length >= 20, [8000, 2]],
  ['初次討伐', '打倒第一隻魔王', s => s.reg[0].win > 0, [300, 0]],
  ['星之碎片', '把任一區域升到 ★2', s => s.reg.some(r => r.st >= 2), [1000, 1]],
  ['魔界征服', '打倒深淵魔王', s => s.reg[9].win > 0, [50000, 5]],
  ['全境 ★5', '十個區域都升到 ★5', s => s.reg.every(r => r.st >= 5), [200000, 10]],
  ['百戰鍊磨', '村民到達 Lv.100', s => allMen(s).some(v => v.lv >= 100), [3000, 1]],
  ['英雄', '村民到達 Lv.500', s => allMen(s).some(v => v.lv >= 500), [50000, 3]],
  ['極限', '村民到達 Lv.999', s => allMen(s).some(v => v.lv >= 999), [200000, 10]],
  ['守護者', '擊退魔物來襲', s => s.cnt.raid >= 1, [500, 0]],
  ['鐵壁之村', '擊退魔物來襲 10 次', s => s.cnt.raid >= 10, [5000, 2]],
  ['第一場婚禮', '在教堂舉行婚禮', s => s.wed.length > 0 || allMen(s).some(v => v.gen > 1), [1000, 0]],
  ['三代同堂', '第 3 代村民誕生', s => allMen(s).some(v => v.gen >= 3), [10000, 2]],
  ['天之驕子', '培養出 SS 級村民', s => allMen(s).some(v => v.g >= 5), [5000, 2]],
  ['天選之人', '培養出 SSS 級村民', s => allMen(s).some(v => v.g >= 6), [50000, 5]],
  ['新的道路', '第一次轉職', s => s.cnt.job >= 1, [1000, 0]],
  ['隱藏職業', '出現魔劍士、遊俠或鍊金術師', s => allMen(s).some(v => JOBS[v.job].hide), [5000, 2]],
  ['名匠', '擁有史詩品質的裝備', s => [...s.items, ...s.shelf, ...s.vs.flatMap(v => Object.values(v.eq))].some(it => it?.q >= 3), [5000, 1]],
  ['年度最佳村莊', '年度評選第 1 名', s => s.cnt.top >= 1, [10000, 3]],
  ['大城市', '村莊擴張到 32×32', s => s.land >= 4, [10000, 2]],
  ['名聲遠播', '名聲達到 1 萬', s => s.fame >= 1e4, [5000, 2]],
];
function checkAch(s) {
  ACH.forEach(([n, , f, [g, a]], i) => {
    if (s.ach[i] || !f(s)) return;
    s.ach[i] = day(s); s.gold += g; if (a) gain(s, 'awaken', a);
    note(s, `成就達成：${n}（金 ${g}${a ? `・覺醒石 ${a}` : ''}）`); if (!(s.news?.[1] > s.clock)) s.news = [`成就達成：${n}`, s.clock + 8];
  });
}
// 只在畫面開著時呼叫；沒有離線補算
function step(s, dt) {
  const was = day(s); s.clock += dt; FEAST = s.dish && s.clock < s.dish.until ? DISH[s.dish.i][4] : {};
  if (day(s) > was) {
    const m = s.mark, d = k => Math.floor(s[k]) - Math.floor(m[k]), f = n => (n >= 0 ? '+' : '') + n;
    note(s, `日結：完成 ${d('done')}・受傷 ${d('hurt')}・金幣 ${f(d('gold'))}・木材 ${f(d('wood'))}・獸材 ${f(d('hide'))}`);
    s.mark = stats(s);
  }
  if (s.clock >= s.invAt) visit(s);
  muster(s); raidTick(s); yearTick(s);
  if (Math.floor(s.clock) > Math.floor(s.clock - dt)) checkAch(s);
  s.gold += s.vs.length * .04 * dt; // 微量稅收，避免村庫歸零後卡死
  for (const v of s.vs) {
    if (v.next && (v.next[1] -= dt) <= 0) { talk(v, v.next[0]); v.next = null; }
    v.sayT -= dt; v.en = Math.max(0, v.en - .05 * dt); v.full = Math.max(0, v.full - .12 * dt);
    let t = dt;
    while (v.path.length && t > 0) {
      const [x, y] = v.path[0], d = Math.hypot(x - v.x, y - v.y), sp = SPEED * 84 / STEP[roadAt(s, cell(v.x), cell(v.y))] * fx('speed');
      if (d <= sp * t) { v.x = x; v.y = y; v.path.shift(); t -= d / sp; }
      else { v.x += (x - v.x) / d * sp * t; v.y += (y - v.y) / d * sp * t; t = 0; }
    }
    if (!v.path.length && (v.left -= dt) <= 0) v.act === 'idle' ? decide(s, v) : finish(s, v);
  }
}
// 村民在委託中的哪個階段：wait 集合、go 去程、work 現場、back 回程
function phase(v) {
  const q = v.q; if (!q || v.act !== 'quest' || v.path.length) return null;
  if (q.wait) return 'wait';
  const tr = TRAVEL(q.tier), gone = q.tot - v.left;
  return gone < tr ? 'go' : gone < q.tot - tr ? 'work' : 'back';
}
const okItem = it => it && GEAR[it.k] && QUAL[it.q] && it.star >= 1 && it.star <= 5;
const okMan = v => v && typeof v.n === 'string' && GRADES[v.g] && JOBS[v.job] && TRAITS[v.tr] && Array.isArray(v.tal) && v.st && Object.keys(STATS).every(k => Number.isFinite(v.st[k])) && Array.isArray(v.look);
const validSave = o => !!(o && o.ver === 7 && o.raid && o.year && o.ach && o.cnt && Array.isArray(o.cup) && Array.isArray(o.shelf) && o.shelf.every(okItem) && o.love && Array.isArray(o.wed) && Array.isArray(o.old) && Array.isArray(o.vs) && Array.isArray(o.qs) && Array.isArray(o.objs) && Array.isArray(o.log) && Array.isArray(o.inv) && o.road && o.mat
  && Array.isArray(o.reg) && o.reg.length === REGIONS.length && Array.isArray(o.items) && o.items.every(okItem)
  && o.vs.every(v => okMan(v) && Array.isArray(v.path) && v.eq && Object.keys(GEAR).every(k => v.eq[k] === null || okItem(v.eq[k]))) && o.inv.every(okMan)
  && o.qs.every(q => TYPES[q.type] && REGIONS[q.tier] && q.star >= 1) && o.objs.every(b => KIND[b.k]) && o.objs.some(b => b.k === 'house'));
