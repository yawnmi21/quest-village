// 執行：node sim.test.js [小時]— 檢查規則、亂蓋亂拆不會卡住村民，並用機器人印出節奏（預設模擬 12 小時）
const fs = require('fs'), assert = require('assert'), path = require('path');
const names = 'KIND,REGIONS,GRADES,JOBS,TS,MW,MH,TOP,LAIR,at,newGame,step,judge,open,baseOf,slots,best,beds,blocked,place,moveObj,removeObj,removeRoad,upgrade,expand,solid,reach,route,door,charm,validSave,inLand,objAt,changed,traveler,hire,lock,visit,retire,feeFor,finish,score,ref,risk,xpNeed,levelUp,cell,lvOf,post,bossOpen,upStar,starCost,migrate,equip,unequip,forge,melt,bonus,awaken,rollItem,addItem,phase,have,gain,size,afford,wed,canWed,addLove,loveOf,birth,match,childOdds,childJob,dismiss,coachBoost,clerkBoost,DAY,LOVE,craft,shelve,unshelve,wantOf,wish,craftCost,craftOdds,shelfCap,line,TALK,chat,TRAITS,MATS,cook,DISH,invested,combo,comboPay,recall,raidOdds,raidFoe,yearScore,changeJob,jobsFor,checkAch,ACH,YEAR,speedMax';
const g = new Function(fs.readFileSync(path.join(__dirname, 'sim.js'), 'utf8') + `;return {${names}}`)();
const rich = () => Object.assign(g.newGame(), { gold: 1e6, wood: 1e6, hide: 1e6, mat: { ore: 1e6, ice: 1e6, stone: 1e6, awaken: 99 } });
const T = g.TS, H = Number(process.argv[2] || 12);
const fixed = (n, f) => { const r = Math.random; Math.random = () => n; try { return f(); } finally { Math.random = r; } };

// 開局：兩位 C 級，一位討伐、一位採集；存檔可還原
let s = g.newGame();
assert.deepEqual(s.vs.map(v => [v.g, g.JOBS[v.job].type]), [[1, 'hunt'], [1, 'gather']]);
assert(s.objs.every(o => !g.blocked(s, o.k, o.x, o.y, o.id))); assert(g.validSave(JSON.parse(JSON.stringify(s)))); assert(!g.validSave({ ver: 3 }));
assert(s.vs.every(v => g.route(s, v, g.door(s.objs[0])))); // 開局就走得到公會
// 區域等級：每區 20 級，每星 +200 級
assert.deepEqual(g.lvOf(0, 1), [1, 20]); assert.deepEqual(g.lvOf(1, 1), [21, 40]); assert.deepEqual(g.lvOf(0, 5), [801, 820]); assert.deepEqual(g.lvOf(9, 5), [981, 1000]);
// 能力總和符合品級，每項至少 2，專長能力比較高
for (let i = 0; i < 200; i++) { const t = g.traveler(s, i % 5, 'sword'), sum = Object.values(t.st).reduce((a, b) => a + b);
  assert(Math.abs(sum - g.GRADES[t.g].sum) < 1e-9 && Object.values(t.st).every(n => n >= 2) && t.tal.length === g.GRADES[t.g].tal); }
const avg = k => { let n = 0; for (let i = 0; i < 400; i++) n += g.traveler(s, 1, 'sword').st[k]; return n / 400; };
assert(avg('str') > avg('int') * 1.3); // 期望值約 1.5 倍
// 公會 Lv.1 的機率與保底
s = g.newGame(); const cnt = [0, 0, 0, 0, 0]; let run = 0, worst = 0;
for (let i = 0; i < 20000; i++) { const t = g.traveler(s); cnt[t.g]++; run = t.g >= 3 ? 0 : run + 1; worst = Math.max(worst, run); }
assert(Math.abs(cnt[0] / 200 - 60) < 3 && Math.abs(cnt[1] / 200 - 30) < 3 && cnt[4] === 0 && worst < 30, JSON.stringify(cnt));
// 招募：要床位、要錢；保留的旅人留到下一批
s = g.newGame(); g.visit(s); assert.equal(s.inv.length, 3);
assert.equal(g.hire(s, 0), '床位不足');
s.objs[1].lv = 2; s.gold = 0; assert.equal(g.hire(s, 0), '金幣不足');
s.gold = 1e4; const who = s.inv[0].n; assert.equal(g.hire(s, 0), ''); assert.equal(s.vs.at(-1).n, who); assert.equal(s.vs.length, 3);
g.lock(s, 1); const kept = s.inv[1]; g.visit(s); assert(s.inv.includes(kept) && s.inv.length === 3);
s.vs[2].eq.w = { id: 99, k: 'w', star: 1, q: 0 }; assert.equal(g.retire(s, s.vs[2].id), ''); assert.equal(s.vs.length, 2); assert.equal(s.items[0].id, 99); // 退休後裝備留在倉庫
// 委託評分：報酬越高越想接；能力不夠會怕
s = g.newGame(); const q = { id: 9, type: 'hunt', tier: 0, star: 1, r: 12 };
assert(g.judge(s, s.vs[0], { ...q, r: 30 }).score > g.judge(s, s.vs[0], q).score);
assert.equal(g.judge(s, s.vs[1], { ...q, tier: 2, r: 48 }).why, '太危險了');
assert(g.risk(s.vs[0], q) < g.risk(s.vs[0], { ...q, tier: 2 }));
// 防具降低受傷率、武器提高成功率
const v1 = s.vs[0], r0 = g.risk(v1, { ...q, tier: 1 }), sc0 = g.score(v1, 'hunt');
v1.eq.a = { id: 1, k: 'a', star: 1, q: 2 }; v1.eq.w = { id: 2, k: 'w', star: 1, q: 0 };
assert(g.risk(v1, { ...q, tier: 1 }) < r0 && g.score(v1, 'hunt') > sc0);
// 單次委託：完成後消失，報酬較高
s = g.newGame(); const v0 = s.vs[0]; v0.st.str = v0.st.con = 999;
s.qs = [{ id: 5, type: 'hunt', tier: 0, star: 1, r: 12, once: 1 }]; v0.q = { ...s.qs[0], tot: 50 }; v0.act = 'quest'; const gold = s.gold;
fixed(.5, () => g.finish(s, v0)); assert.equal(s.qs.length, 0); assert.equal(s.gold - gold, Math.round(12 * 4.5));
// 升級：S 級長得比 D 級快，能力偏向剛做完的任務
const man = gr => Object.assign(g.traveler(s, gr, 'mage'), { lv: 1, st: { str: 5, con: 5, agi: 5, luk: 5, int: 5 } });
const d = man(0), S = man(4); for (let i = 0; i < 50; i++) { g.levelUp(s, d, 'hunt'); g.levelUp(s, S, 'hunt'); }
const tot = v => Object.values(v.st).reduce((a, b) => a + b);
assert(Math.abs((tot(S) - 25) / (tot(d) - 25) - 2) < 1e-9); assert(d.st.str > d.st.luk);
// 覺醒：覺醒石＋等級，最高 S
s = rich(); const aw = s.vs[0]; assert.equal(g.awaken(s, aw), '需要 Lv.40'); aw.lv = 40; assert.equal(g.awaken(s, aw), ''); assert.equal(aw.g, 2); assert.equal(aw.tal.length, 1);
aw.g = 4; assert.equal(g.awaken(s, aw), '已是最高品級');

// 魔王：探索找到巢穴 → 組隊 → 勝利後開通下一區、拿到地圖碎片 → 升星
s = rich(); assert(!g.bossOpen(s, 0, 1)); assert.equal(g.post(s, 0, 'boss'), null);
s.reg[0].ex = g.LAIR; const bq = g.post(s, 0, 'boss'); assert(bq && bq.type === 'boss'); assert.equal(g.size(bq), 2);
s.qs = [bq]; for (const v of s.vs) { v.st.str = v.st.con = v.st.agi = v.st.int = v.st.luk = 500; v.hp = v.en = v.full = 100; v.cash = 0; v.tr = 'bold'; }
fixed(.01, () => { for (let i = 0; i < 4000 && s.reg[0].win < 1; i++) g.step(s, .5); });
assert.equal(s.reg[0].win, 1, '兩人組隊打倒草原魔王'); assert.equal(s.reg[1].st, 1); assert.equal(s.reg[0].frag, 1); assert(!s.qs.some(x => x.type === 'boss'));
assert(s.items.length >= 1 && s.items.every(it => it.star === 1));
assert.equal(g.upStar(s, 0), ''); assert.equal(s.reg[0].st, 2); assert.equal(s.reg[0].frag, 0); assert.equal(s.reg[0].ex, 0);
assert(g.upStar(s, 0).includes('★2')); // 下一星要再打一次魔王
// 魔王隊伍湊不齊：等一陣子後退回報酬
s = g.newGame(); s.reg[0].ex = g.LAIR; s.qs = [g.post(s, 0, 'boss')]; const w = s.vs[0]; s.vs = [w];
Object.assign(w, { tr: 'bold', hp: 100, en: 100, full: 100 }); w.st.str = w.st.con = 500;
for (let i = 0; i < 1000 && !w.q; i++) g.step(s, .5); assert(w.q, '有人接魔王委託'); const paid = s.gold;
for (let i = 0; i < 1000 && w.q; i++) g.step(s, .5); assert(!w.q && s.gold > paid, '等不到隊友就退回');
// 委託欄位
s = g.newGame(); assert.equal(g.post(s, 0, 'keep').type, 'hunt'); assert.equal(g.post(s, 0, 'keep'), null); assert(g.post(s, 0, 'once')); assert(g.post(s, 0, 'once')); assert.equal(g.post(s, 0, 'once'), null);
assert.equal(g.post(s, 1, 'keep'), null); // 還沒開通

// 裝備：穿上、卸下、鐵匠強化有上限、大鍋分解
s = rich(); const it = { id: 50, k: 'w', star: 2, q: 0 }; s.items.push(it); const e = s.vs[0];
assert.equal(g.equip(s, e, 50), ''); assert.equal(e.eq.w, it); assert.equal(s.items.length, 0);
// 製作品質：機率加總 1、不超過鐵匠鋪等級；投入越多好品質越多；覺醒石讓 Lv.3 做得出傳說；連續 10 次普通保底
{ for (const [lv, a, e] of [[1, 0, ''], [2, 2, 'stone'], [3, 1, 'demon'], [3, 2, 'awaken']]) { const p = g.craftOdds(lv, a, e); assert(Math.abs(p.reduce((x, y) => x + y) - 1) < 1e-9 && p.slice(lv + (e === 'awaken' ? 1 : 0) + 1).every(x => x === 0)); }
  assert(g.craftOdds(3, 2, 'demon')[0] < g.craftOdds(3, 0, '')[0]); assert(g.craftOdds(3, 0, 'awaken')[4] > 0);
  const s4 = rich(); s4.objs.push({ id: 93, k: 'smith', x: 0, y: 0, lv: 3 }); const qs = fixed(.01, () => Array.from({ length: 10 }, () => (g.craft(s4, 'w', 1), s4.items.at(-1).q)));
  assert.deepEqual(qs, [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]); const st = g.have(s4, 'stone'); g.craft(s4, 'a', 1, 0, 'stone'); assert.equal(st - g.have(s4, 'stone'), 5); }
// 建築 MAX：Lv.3 之後要特殊材料，拆除時特殊材料也退一半
{ const s7 = rich(); s7.mat.b6 = 10; g.place(s7, 'smith', 20, 12); const sm = s7.objs.at(-1); assert(g.upgrade(s7, sm.id) && g.upgrade(s7, sm.id) && g.upgrade(s7, sm.id)); assert.equal(sm.lv, 4); assert(!g.upgrade(s7, sm.id));
  assert.equal(s7.mat.b6, 0); assert(g.craftOdds(4, 0, '')[4] > 0, 'MAX 鐵匠鋪做得出傳說'); const ore = s7.mat.ore; assert.equal(g.removeObj(s7, sm.id), ''); assert.equal(s7.mat.b6, 5); assert.equal(s7.mat.ore - ore, 260); }
// 料理：用素材做，效果持續到時間結束
{ const s8 = rich(); s8.hide = 100; s8.objs.push({ id: 95, k: 'food', x: 0, y: 0, lv: 1 }); const v = s8.vs[0], base = g.score(v, 'hunt'); assert.equal(g.cook(s8, 0), ''); assert.equal(s8.hide, 60);
  assert(Math.abs(g.score(v, 'hunt') / base - 1.15) < 1e-9); assert.equal(g.cook(s8, 3), '材料不足'); s8.clock = s8.dish.until; g.step(s8, .1); assert(Math.abs(g.score(v, 'hunt') - base) < 1e-9); }
// 高級裝飾：加成較高，合計上限 50%
{ const s9 = rich(); s9.mat.pearl = 999; s9.mat.demon = 999; g.place(s9, 'food', 13, 12); const f = s9.objs.at(-1);
  assert.equal(g.place(s9, 'fountain', 16, 12), ''); assert.equal(g.charm(s9, f), .08); g.place(s9, 'obelisk', 12, 11); g.place(s9, 'obelisk', 13, 11); for (let x = 14; x < 18; x++) g.place(s9, 'obelisk', x, 11); assert.equal(g.charm(s9, f), .5); }
// 魔王素材：★4 以上必須添加；Lv.3 加了可能做出傳說
{ const s5 = rich(); s5.objs.push({ id: 94, k: 'smith', x: 0, y: 0, lv: 3 }); s5.reg[0].st = 4; s5.mat.b0 = 10;
  assert.equal(g.craft(s5, 'w', 4), '★4 以上需要添加魔王素材'); assert.equal(g.craft(s5, 'w', 4, 0, 'b0'), ''); assert.equal(s5.mat.b0, 6); assert(g.craftOdds(3, 0, 'b0')[4] > 0); assert(g.MATS.b9); }
// 對話：每種個性、每個事件都有台詞；夫妻碰面會一來一往
{ const v = { tr: 'bold' }; for (const tr in g.TRAITS) { v.tr = tr; for (const k of ['idle', 'lv']) assert(g.line(v, k)); for (const ty of ['gather', 'hunt', 'explore', 'boss']) assert(g.line(v, 'go', ty)); }
  for (let i = 0; i < 10; i++) assert(g.line(v, 'back', i));
  const s6 = g.newGame(), [a, b] = s6.vs; a.mate = b.id; b.mate = a.id; b.act = 'idle'; b.sayT = 0; b.x = a.x; b.y = a.y; assert(g.chat(s6, a)); assert(a.say && b.next);
  g.step(s6, 2); assert.equal(b.next, null); }
// 鐵匠鋪製作 → 貨架 → 村民自己買；貨架沒有就提出需求
{ const s3 = rich(); s3.objs.push({ id: 91, k: 'smith', x: 0, y: 0, lv: 1 }); const v = s3.vs[0]; v.cash = 5000;
  assert.equal(g.craft(s3, 'w', 1, 0, 'ore'), '無效的設定'); assert.equal(g.craft(s3, 'w', 2, 0), '還不能製作這個星階');
  assert.equal(fixed(.5, () => g.craft(s3, 'w', 1, 1)), ''); assert.equal(s3.items.length, 1, '沒有武器店就放倉庫'); assert.equal(s3.items[0].q, 1); assert.match(g.shelve(s3, s3.items[0].id), /需要武器店/);
  assert.deepEqual(g.wantOf(s3, v), { k: 'w', star: 1, q: 1 }); assert.equal(g.wish(s3, v), null);
  s3.objs.push({ id: 92, k: 'shop', x: 20, y: 12, lv: 1 }); assert.equal(g.shelve(s3, s3.items[0].id), ''); assert.equal(g.shelfCap(s3, 'w'), 3);
  assert.equal(g.wish(s3, v).it.q, 1); assert.equal(g.unshelve(s3, s3.shelf[0].id), ''); assert.equal(s3.shelf.length, 0); }
assert.equal(g.forge(s, 50), '需要鐵匠鋪'); s.objs.push({ id: 90, k: 'smith', x: 0, y: 0, lv: 1 });
assert.equal(g.forge(s, 50), ''); assert.equal(it.q, 1); assert.equal(g.forge(s, 50), '鐵匠鋪等級不足');
assert.equal(g.unequip(s, e, 'w'), ''); assert.equal(s.items[0], it);
assert.equal(g.melt(s, 50), '需要大鍋'); s.objs.push({ id: 91, k: 'pot', x: 0, y: 0, lv: 1 }); const st0 = g.have(s, 'stone');
assert.equal(g.melt(s, 50), ''); assert.equal(g.have(s, 'stone') - st0, 4 * 2); assert.equal(s.items.length, 0);
assert(g.bonus({ k: 'w', star: 5, q: 4 }) > g.bonus({ k: 'w', star: 1, q: 4 }));
for (let i = 0; i < 70; i++) g.addItem(s, g.rollItem(s, 1, 1)); assert.equal(s.items.length, 60); // 倉庫上限

// 結婚與後代：要教堂、好感 100；孩子 Lv.1、繼承能力與品級；生產時一方退休當教官
s = rich(); { const [a, b] = s.vs; a.lv = 80; b.lv = 30; for (const k in a.st) { a.st[k] = 100; b.st[k] = 50; }
  assert.equal(g.canWed(s, a, b), '需要教堂'); g.place(s, 'church', 20, 12); assert(g.best(s, 'church'));
  g.addLove(s, a, b, 200); assert.equal(g.loveOf(s, a, b), g.LOVE);
  assert.equal(g.wed(s, a.id, b.id), ''); assert.equal(g.wed(s, a.id, b.id), '已經結婚了'); assert.match(g.retire(s, a.id), /出生前/);
  s.vs.forEach(v => { v.q = null; v.act = 'idle'; });
  assert.equal(fixed(.99, () => g.birth(s, s.wed[0])), ''); assert.equal(s.wed.length, 0);
  const c = s.vs.at(-1); assert.equal(s.vs.length, 2); assert(s.vs.includes(a) && !s.vs.includes(b), '等級低的一方退休');
  assert.equal(c.lv, 1); assert.equal(c.gen, 2); assert.equal(c.ab, 1.3); assert.deepEqual(c.pa, [a.n, b.n]); assert.equal(c.g, 1);
  assert(Object.values(c.st).reduce((x, y) => x + y) > 26 + 70, '繼承父母能力'); assert.equal(s.old[0].role, 'coach');
  assert.equal(g.coachBoost(s, c), 1.1); assert.equal(g.coachBoost(s, a), 1); assert.equal(g.dismiss(s, b.id), ''); assert.equal(g.coachBoost(s, c), 1); }
// 品級上限：S×S 才可能 SS、SS×SS 才可能 SSS；隱藏職業
{ const m = (gr, job) => ({ g: gr, job, tr: 'bold' }), s2 = g.newGame();
  assert.deepEqual(g.childOdds(s2, m(3, 'sword'), m(4, 'mage')).slice(0, 2), [4, 4]); assert.deepEqual(g.childOdds(s2, m(4, 'sword'), m(4, 'mage')).slice(0, 2), [4, 5]);
  assert.deepEqual(g.childOdds(s2, m(5, 'sword'), m(6, 'mage')).slice(0, 2), [6, 6]); assert.equal(g.childJob(m(0, 'mage'), m(0, 'sword')), 'spell'); assert.equal(g.childJob(m(0, 'mage'), m(0, 'miner')), undefined);
  assert.equal(g.match(m(0, 'sword'), { ...m(0, 'mage'), tr: 'timid' }), 2); }
// 店員：那間店收入增加，有店員就不能拆
s = rich(); { g.place(s, 'food', 20, 12); const f = s.objs.at(-1), v = s.vs[0]; v.q = null; assert.equal(g.retire(s, v.id, 'clerk', f.id), ''); assert(g.clerkBoost(s, f) > .1);
  assert.equal(g.removeObj(s, f.id), '有店員在這裡工作'); assert.equal(g.retire(s, s.vs[0].id, 'clerk', f.id), '這間店已有店員'); assert.equal(g.retire(s, s.vs[0].id, 'coach'), '需要教堂'); }

// 相鄰加成：武器店旁有鐵匠鋪收入 +15%；小屋旁有裝飾
s = rich(); g.place(s, 'shop', 10, 12); { const sh = s.objs.at(-1); assert.equal(g.comboPay(s, sh), 0); g.place(s, 'smith', 13, 12); assert.equal(g.comboPay(s, sh), .15);
  const home = s.objs.find(o => o.k === 'house'); assert.equal(g.combo(s, home).length, 0); g.place(s, 'flower', 13, 7); assert.equal(g.combo(s, home).length, 1); }
// 魔物來襲：打倒第一隻魔王後才來；預告時村民留在村裡；留守的人迎擊；可叫回委託中的村民
s = rich(); { s.raid.at = 70; for (let i = 0; i < 20; i++) g.step(s, 5); assert(!s.raid.foe && s.raid.at > 100, '還沒打倒魔王不會來');
  s.reg[0].win = 1; s.raid.at = s.clock + 30; for (const v of s.vs) { for (const k in v.st) v.st[k] = 500; v.q = null; v.act = 'idle'; v.path = []; v.left = 0; }
  g.step(s, .1); assert(s.raid.foe); assert(s.vs.every(v => !v.q), '預告時不出委託');
  const v = s.vs[0]; v.q = { id: 1, type: 'hunt', tier: 0, star: 1, r: 10 }; const g0 = s.gold; assert.equal(g.recall(s), 1); assert(!v.q && s.gold - g0 >= 10);
  assert(g.raidOdds(s, s.raid.foe) > .9); const g1 = s.gold; fixed(.01, () => g.step(s, 31)); assert.equal(s.cnt.raid, 1); assert(s.gold > g1 && s.raid.at > s.clock + 1000);
  s.raid.at = s.clock + 1; s.vs.forEach(v => { v.q = { id: 2, type: 'hunt', tier: 0, star: 1, r: 0 }; }); g.step(s, .1); g.step(s, 1); assert.match(s.news[0], /攻破/, '沒人留守就被攻破'); }
// 年度評選：12 天一年，名次越高獎勵越多
s = g.newGame(); s.fame = 1e6; s.clock = g.YEAR - .1; g.step(s, .2); assert.equal(s.cup[0].rank, 1); assert.equal(s.year.n, 2); assert.equal(s.cnt.top, 1);
// 轉職：Lv.30 以上，等級能力保留；當過劍士和法師可以轉魔劍士
s = rich(); { const v = s.vs[0]; v.q = null; assert.equal(g.changeJob(s, v, 'mage'), '需要 Lv.30'); v.lv = 30; assert(!g.jobsFor(v).includes('spell'));
  assert.equal(g.changeJob(s, v, 'mage'), ''); assert.equal(v.job, 'mage'); assert.equal(v.lv, 30); assert(g.jobsFor(v).includes('spell')); assert.equal(g.changeJob(s, v, 'spell'), ''); }
// 成就：達成自動領獎
s = g.newGame(); s.done = 10; { const g0 = s.gold; g.checkAch(s); assert(s.ach[0] && s.gold - g0 === 200); g.checkAch(s); assert.equal(s.gold - g0, 200); }
assert.equal(g.speedMax(s), 1);

// 上一版存檔轉換
const p6 = new Function(fs.readFileSync(path.join(__dirname, 'test/sim.v6.js'), 'utf8') + ';return {newGame,step}')();
{ const o = p6.newGame(); for (let i = 0; i < 400; i++) p6.step(o, .5); const m = g.migrate(JSON.parse(JSON.stringify(o))); assert(g.validSave(m)); for (let i = 0; i < 200; i++) g.step(m, .5); }
const p3 = new Function(fs.readFileSync(path.join(__dirname, 'test/sim.v5.js'), 'utf8') + ';return {newGame,step}')();
{ const o = p3.newGame(); for (let i = 0; i < 400; i++) p3.step(o, .5); const m = g.migrate(JSON.parse(JSON.stringify(o))); assert(g.validSave(m)); for (let i = 0; i < 200; i++) g.step(m, .5); }

// 第二階段存檔轉換
const old = new Function(fs.readFileSync(path.join(__dirname, 'test/sim.v3.js'), 'utf8') + ';return {newGame,step}')();
for (let r = 0; r < 5; r++) {
  const o = old.newGame(); o.exp = r * 40; o.vs[0].gear = 2; for (let i = 0; i < 400; i++) old.step(o, .5);
  const m = g.migrate(JSON.parse(JSON.stringify(o))); assert(g.validSave(m), '舊存檔轉換後有效');
  assert(m.objs.every(b => !g.blocked(m, b.k, b.x, b.y, b.id)), '建築仍在村內'); assert.equal(m.vs[0].eq.w.q, 1);
  assert.equal(m.reg[1].st, r >= 1 ? 1 : 0); for (let i = 0; i < 200; i++) g.step(m, .5);
}

// 放置規則
s = rich();
assert.equal(g.blocked(s, 'guild', 10, 12), '只能建造一座'); assert(g.blocked(s, 'food', 0, 6).includes('範圍')); assert(g.blocked(s, 'food', 16, 7).includes('重疊'));
assert.equal(g.blocked(s, 'food', 10, 16), '入口被擋住');
assert(g.blocked(s, 'bush', 11, 9).includes('入口'));
assert.equal(g.place({ ...g.newGame(), gold: 0 }, 'food', 10, 12), '資源不足');
s = rich(); g.place(s, 'food', 10, 12); const id = s.objs.at(-1).id; g.upgrade(s, id); const before = s.gold; assert.equal(g.removeObj(s, id), ''); assert.equal(s.gold - before, 125);
assert(g.removeObj(s, 1)); assert(g.removeObj(s, 2));
s = rich(); g.place(s, 'smith', 10, 12); const sm = s.objs.at(-1); g.upgrade(s, sm.id); const ore = g.have(s, 'ore'); g.removeObj(s, sm.id); assert.equal(g.have(s, 'ore') - ore, 60); // 特產材料也退一半
s = rich(); const v = s.vs[0]; v.x = 10 * T + 16; v.y = 14 * T + 24;
for (let x = 10; x < 21; x++) g.place(s, 'stone', x, 15); for (const x of [10, 20]) g.place(s, 'stone', x, 14);
assert(g.route(s, v, [20, 14]).some(p => p[1] === 15 * T + 24));
s = rich(); g.place(s, 'food', 13, 12); for (let x = 11; x < 18; x++) for (const y of [10, 11]) g.place(s, 'flower', x, y); assert.equal(g.charm(s, s.objs.find(o => o.k === 'food')), .3);
s = rich(); s.fame = 1e5; for (let i = 0; i < 4; i++) assert(g.expand(s)); assert(!g.expand(s)); assert(g.inLand(s, 1, 34) && !g.inLand(s, 0, 3)); // 擴張到 32×32

// 亂蓋、亂搬、亂拆，同時繼續模擬
for (let r = 0; r < 3; r++) {
  s = rich(); s.fame = 1e5; s.reg.forEach(x => { x.st = 1; }); const R = n => Math.floor(Math.random() * n), ks = Object.keys(g.KIND);
  for (let i = 0; i < 2500; i++) {
    const x = R(g.MW), y = g.TOP + R(33), k = R(10);
    if (k < 6) g.place(s, ks[R(ks.length)], x, y); else if (k < 8) g.moveObj(s, s.objs[R(s.objs.length)].id, x, y); else if (k < 9) g.removeObj(s, s.objs[R(s.objs.length)].id); else g.removeRoad(s, x, y);
    if (i % 600 === 599) g.expand(s);
    if (i % 300 === 0 && s.inv.length) g.hire(s, 0);
    for (let j = 0; j < 3; j++) g.step(s, .5);
    const seen = g.reach(g.solid(s));
    for (const o of s.objs) if (g.KIND[o.k].door) assert(seen[g.at(...g.door(o))], '入口被堵住');
    for (const v of s.vs) assert(seen[g.at(g.cell(v.x), g.cell(v.y))], '村民卡在走不到的地方');
  }
  assert(s.done > 10, '亂蓋時委託仍要能完成');
}

// 節奏：機器人照順序蓋房、招募、發委託、打魔王、升星、穿裝備，印出達成的分鐘
for (let r = 0; r < 2; r++) {
  s = g.newGame(); const seen = {};
  const tryPlace = k => { for (let y = g.TOP; y < g.MH - 1; y++) for (let x = 0; x < g.MW; x++) if (!g.blocked(s, k, x, y)) return g.place(s, k, x, y); };
  const order = ['food', 'inn', 'house', 'shop', 'smith', 'house', 'armor', 'house', 'pot', 'house', 'house', 'church', 'house'];
  for (let t = 1; t <= H * 3600; t++) {
    g.step(s, 1);
    if (t % 20 === 0) {
      const next = order.find((k, i, a) => s.objs.filter(o => o.k === k).length < a.slice(0, i + 1).filter(z => z === k).length + (k === 'house' ? 1 : 0) && g.afford(s, g.KIND[k].cost));
      if (!(next && tryPlace(next) === '')) { s.objs.forEach(o => g.upgrade(s, o.id)); g.expand(s); }
      if (s.vs.length < g.beds(s)) { const i = s.inv.reduce((b, x, j) => x.g > s.inv[b].g ? j : b, 0); if (s.inv[i] && s.gold > g.feeFor(s, s.inv[i]) + 150) g.hire(s, i); }
      if (s.vs.length >= g.beds(s) && s.vs.length > 4 && t % 1200 === 0) { const w = s.vs.reduce((a, b) => a.g * 99 + a.lv < b.g * 99 + b.lv ? a : b); if (s.inv.some(x => x.g > w.g)) g.retire(s, w.id); }
      // 委託：找兩人以上願意的最難區域；前線區域沒找到巢穴就派探索
      const ok = (type, tier, star) => s.vs.filter(v => g.judge(s, v, { id: -1, type, tier, star, r: g.baseOf({ type, tier, star }) * 1.2 }).ok).length;
      const spots = []; s.reg.forEach((x, i) => { for (let st = x.st; st >= 1; st--) spots.push([i, st]); });
      spots.sort((a, b) => g.lvOf(b[0], b[1])[0] - g.lvOf(a[0], a[1])[0]);
      const front = s.reg.findIndex(x => x.st && x.win < x.st && x.ex < g.LAIR);
      const keep = ['gather', 'hunt', 'explore', 'hunt'].slice(0, g.slots(s)).map((type, id) => {
        if (type === 'explore' && front >= 0) return { id, type, tier: front, star: s.reg[front].st, r: Math.round(g.baseOf({ type, tier: front, star: s.reg[front].st }) * 2) };
        const [tier, star] = spots.find(([i, st]) => ok(type, i, st) >= 2) || [0, 1];
        return { id, type, tier, star, r: Math.round(g.baseOf({ type, tier, star }) * 1.2) };
      });
      s.qs = keep.concat(s.qs.filter(q => q.once));
      if (t % 300 === 0) { const [tier, star] = spots.find(([i, st]) => ok('hunt', i, st) >= 1) || [0, 1]; g.post(s, tier, 'once', star); }
      s.reg.forEach((x, i) => { if (g.bossOpen(s, i, x.st) && x.win < x.st) g.post(s, i, 'boss'); g.upStar(s, i); });
      for (const v of s.vs) for (const it of [...s.items].sort((a, b) => g.bonus(b) - g.bonus(a))) if (g.bonus(it) > g.bonus(v.eq[it.k])) g.equip(s, v, it.id);
      for (const it of [...s.items]) if (it.q < 2 && g.shelve(s, it.id)) g.melt(s, it.id);
      for (const v of s.vs) if (v.want && !s.shelf.some(x => x.k === v.want.k && g.bonus(x) >= g.bonus(v.want))) g.craft(s, v.want.k, v.want.star, 1);
      for (const v of s.vs) for (const k in v.eq) if (v.eq[k]) g.forge(s, v.eq[k].id);
      for (const v of s.vs) g.awaken(s, v);
      for (const a of s.vs) for (const b of s.vs) if (a.lv >= 40 && b.lv >= 40 && g.loveOf(s, a, b) >= g.LOVE && !g.canWed(s, a, b)) g.wed(s, a.id, b.id);
      if (t % 600 === 0) for (const w of [...s.wed]) g.birth(s, w);
      if (t % 600 === 0) for (let i = 9; i >= 3; i--) if (!g.cook(s, i)) break;
    }
    for (const v of s.vs) assert([v.x, v.y, v.hp, v.en, v.full, v.cash, v.xp].every(Number.isFinite) && v.cash >= 0);
    assert(s.gold >= 0 && s.wood >= 0 && s.hide >= 0 && Object.values(s.mat).every(n => n >= 0));
    const mark = k => seen[k] ??= Math.round(t / 60), top = Math.max(...s.vs.map(v => v.lv));
    for (const k of ['food', 'inn', 'shop', 'armor', 'pot', 'smith']) if (g.best(s, k)) mark(g.KIND[k].n);
    for (const n of [5, 10, 16]) if (s.vs.length >= n) mark('村民' + n);
    for (const L of [10, 20, 40, 60, 80, 100, 150, 200]) if (top >= L) mark('Lv' + L);
    s.reg.forEach((x, i) => { if (x.win) mark(g.REGIONS[i].n + '魔王'); if (x.st >= 2) mark(g.REGIONS[i].n + '★2'); });
    if (s.vs.some(v => v.g >= 3)) mark('A級');
    if (g.best(s, 'church')) mark('教堂'); if (s.vs.some(v => v.mate != null)) mark('結婚'); if (s.vs.some(v => v.gen >= 2)) mark('第2代'); if (s.vs.some(v => v.gen >= 3)) mark('第3代'); if (s.vs.some(v => v.g >= 5)) mark('SS'); if (s.cnt.raid) mark('擊退'); if (s.cup.length) mark('評選'); if (s.dish) mark('料理'); if (s.objs.some(o => o.lv >= 4)) mark('MAX');
  }
  if (process.env.DUMP && r === 0) fs.writeFileSync(process.env.DUMP, JSON.stringify(s)); // 存下機器人的進度，供介面檢查用
  console.log('分鐘', JSON.stringify(seen));
  console.log('  來襲擊退', s.cnt.raid, '失守', s.cnt.lost || 0, '年度', JSON.stringify(s.cup.map(c => [c.rank, c.sc])), '成就', Object.keys(s.ach).length + '/' + g.ACH.length);
  console.log('  完成', s.done, '受傷', s.hurt, '金', s.gold | 0, '裝備', s.items.length, '材料', JSON.stringify(s.mat), '村民', s.vs.map(v => `${g.GRADES[v.g].n}${v.lv}${v.gen > 1 ? '代' + v.gen : ''}`).join(' '));
}
console.log('ok');
