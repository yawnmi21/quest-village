// 畫面素材：全部由 Codex 繪製，經 art/codex/cut.py 縮成遊戲大小。村民用頭髮、衣服換色做出隨機外觀。
const FILES = {
  tiles: 'art/game/tiles.png',
  guild: 'art/game/b-guild.png', inn: 'art/game/b-inn.png', house: 'art/game/b-house.png', food: 'art/game/b-food.png', shop: 'art/game/b-shop.png',
  flower: 'art/game/d-flower.png', bush: 'art/game/d-bush.png', planter: 'art/game/d-planter.png', tree: 'art/game/d-tree.png', fence: 'art/game/d-fence.png', sign: 'art/game/d-sign.png',
  rock: 'art/game/d-rock.png', fire: 'art/game/d-fire.png', pine: 'art/game/d-pine.png', boulder: 'art/game/d-boulder.png', mine: 'art/game/d-mine.png', well: 'art/game/d-well.png',
  gold: 'art/game/i-gold.png', wood: 'art/game/i-wood.png', hide: 'art/game/i-hide.png', fame: 'art/game/i-fame.png', ore: 'art/game/i-ore.png', herb: 'art/game/i-herb.png', scroll: 'art/game/i-scroll.png', bed: 'art/game/i-bed.png',
  armor: 'art/game/b-armor.png', smith: 'art/game/b-smith.png', pot: 'art/game/b-pot.png', church: 'art/game/b-church.png', world: 'art/game/world.png',
  relic: 'art/game/i-relic.png', ice: 'art/game/i-ice.png', 'i-fire': 'art/game/i-fire.png', // 營火（裝飾）也叫 fire，素材圖用 i-fire pearl: 'art/game/i-pearl.png', feather: 'art/game/i-feather.png',
  demon: 'art/game/i-demon.png', poison: 'art/game/i-poison.png', stone: 'art/game/i-stone.png', awaken: 'art/game/i-awaken.png', frag: 'art/game/i-frag.png',
  fountain: 'art/game/d-fountain.png', statue: 'art/game/d-statue.png', icesc: 'art/game/d-icesc.png', brazier: 'art/game/d-brazier.png', windmill: 'art/game/d-windmill.png', obelisk: 'art/game/d-obelisk.png',
  dish0: 'art/game/i-dish0.png', dish1: 'art/game/i-dish1.png', dish2: 'art/game/i-dish2.png', dish3: 'art/game/i-dish3.png', dish4: 'art/game/i-dish4.png', dish5: 'art/game/i-dish5.png', dish6: 'art/game/i-dish6.png', dish7: 'art/game/i-dish7.png', dish8: 'art/game/i-dish8.png', dish9: 'art/game/i-dish9.png',
  w1: 'art/game/i-w1.png', w2: 'art/game/i-w2.png', w3: 'art/game/i-w3.png', w4: 'art/game/i-w4.png', w5: 'art/game/i-w5.png',
  a1: 'art/game/i-a1.png', a2: 'art/game/i-a2.png', a3: 'art/game/i-a3.png', a4: 'art/game/i-a4.png', a5: 'art/game/i-a5.png',
  c1: 'art/game/i-c1.png', c2: 'art/game/i-c2.png', c3: 'art/game/i-c3.png', c4: 'art/game/i-c4.png', c5: 'art/game/i-c5.png',
  'r-0': 'art/game/r-0.png', 'r-1': 'art/game/r-1.png', 'r-2': 'art/game/r-2.png', 'r-3': 'art/game/r-3.png', 'r-4': 'art/game/r-4.png',
  'r-5': 'art/game/r-5.png', 'r-6': 'art/game/r-6.png', 'r-7': 'art/game/r-7.png', 'r-8': 'art/game/r-8.png', 'r-9': 'art/game/r-9.png',
  'm-0-0': 'art/game/m-0-0.png', 'm-0-1': 'art/game/m-0-1.png', 'm-0-2': 'art/game/m-0-2.png', 'm-1-0': 'art/game/m-1-0.png', 'm-1-1': 'art/game/m-1-1.png', 'm-1-2': 'art/game/m-1-2.png',
  'm-2-0': 'art/game/m-2-0.png', 'm-2-1': 'art/game/m-2-1.png', 'm-2-2': 'art/game/m-2-2.png', 'm-3-0': 'art/game/m-3-0.png', 'm-3-1': 'art/game/m-3-1.png', 'm-3-2': 'art/game/m-3-2.png',
  'm-4-0': 'art/game/m-4-0.png', 'm-4-1': 'art/game/m-4-1.png', 'm-4-2': 'art/game/m-4-2.png', 'm-5-0': 'art/game/m-5-0.png', 'm-5-1': 'art/game/m-5-1.png', 'm-5-2': 'art/game/m-5-2.png',
  'm-6-0': 'art/game/m-6-0.png', 'm-6-1': 'art/game/m-6-1.png', 'm-6-2': 'art/game/m-6-2.png', 'm-7-0': 'art/game/m-7-0.png', 'm-7-1': 'art/game/m-7-1.png', 'm-7-2': 'art/game/m-7-2.png',
  'm-8-0': 'art/game/m-8-0.png', 'm-8-1': 'art/game/m-8-1.png', 'm-8-2': 'art/game/m-8-2.png', 'm-9-0': 'art/game/m-9-0.png', 'm-9-1': 'art/game/m-9-1.png', 'm-9-2': 'art/game/m-9-2.png',
  'v-sword-pony': 'art/game/v-sword-pony.png', 'v-sword-bob': 'art/game/v-sword-bob.png', 'v-sword-long': 'art/game/v-sword-long.png',
  'v-archer-pony': 'art/game/v-archer-pony.png', 'v-archer-bob': 'art/game/v-archer-bob.png', 'v-archer-long': 'art/game/v-archer-long.png',
  'v-miner-pony': 'art/game/v-miner-pony.png', 'v-miner-bob': 'art/game/v-miner-bob.png', 'v-miner-long': 'art/game/v-miner-long.png',
  'v-herb-pony': 'art/game/v-herb-pony.png', 'v-herb-bob': 'art/game/v-herb-bob.png', 'v-herb-long': 'art/game/v-herb-long.png',
  'v-mage-pony': 'art/game/v-mage-pony.png', 'v-mage-bob': 'art/game/v-mage-bob.png', 'v-mage-long': 'art/game/v-mage-long.png',
  'v-explorer-pony': 'art/game/v-explorer-pony.png', 'v-explorer-bob': 'art/game/v-explorer-bob.png', 'v-explorer-long': 'art/game/v-explorer-long.png',
};
const IMG = {};
const artReady = Promise.all(Object.keys(FILES).map(k => new Promise(ok => { const im = IMG[k] = new Image(); im.onload = im.onerror = ok; im.src = FILES[k]; })));
const SHEETS = Object.keys(JOBS).flatMap(j => ['pony', 'bob', 'long'].map(h => `v-${j}-${h}`)); // 順序對應 look[0]

// ---- 村民換色：[暗, 中, 亮] ----
const HAIR_COL = [['#4a2c22', '#8a5a3c', '#c99064'], ['#9c6a1e', '#e2b244', '#fff0a8'], ['#1c1a2a', '#3a3850', '#707090'], ['#6a1a1a', '#c4422c', '#f48054'],
  ['#8a3a5a', '#e27aa2', '#ffc6dc'], ['#62627a', '#b8bccc', '#f6f8ff'], ['#1a2a6a', '#3a62c4', '#86b4f4'], ['#3a1a5a', '#7c4cb4', '#c49cf4']];
const CLOTH_COL = [['#6a1c22', '#c0383a', '#f07468'], ['#1c2c6a', '#3a5cc0', '#7aa4f0'], ['#1e4a2a', '#3c8c48', '#84cc7c'],
  ['#3e2260', '#7a4cb0', '#b694e8'], ['#4a2e1c', '#8a5a34', '#c8945c'], ['#14484a', '#2a8a86', '#6ccac0']];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const ramp = (c, t) => { const [a, b, d] = c.map(hex), u = Math.min(1, Math.max(0, (t - .25) / .6)); return u < .5 ? a.map((n, i) => n + (b[i] - n) * u * 2) : b.map((n, i) => n + (d[i] - n) * (u - .5) * 2); };
const LOOK = {};
function lookOf(look) { // 回傳 96×176 的走路圖：3 欄（左腳、站、右腳）× 4 列（下、左、右、上），每格 32×44
  const k = look.join('-'); if (LOOK[k]) return LOOK[k];
  const im = IMG[SHEETS[look[0]]]?.naturalWidth ? IMG[SHEETS[look[0]]] : IMG['v-sword-pony'], c = document.createElement('canvas'); c.width = 96; c.height = 176;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, 96, 176), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3]; if (a !== 254 && a !== 253) continue;
    const col = ramp(a === 254 ? HAIR_COL[look[1]] : CLOTH_COL[look[2]], p[i] / 255);
    p[i] = col[0]; p[i + 1] = col[1]; p[i + 2] = col[2]; p[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); return LOOK[k] = c;
}
const ROW = { d: 0, l: 1, r: 2, u: 3 };
const FACE = {};
const faceOf = look => FACE[look.join('-')] ||= (() => { const c = document.createElement('canvas'); c.width = 24; c.height = 22; c.getContext('2d').drawImage(lookOf(look), 36, 3, 24, 22, 0, 0, 24, 22); return c.toDataURL(); })();

// ---- 星級換色：魔物色相旋轉、場景蓋一層色調 ----
const HUE = [0, 45, 150, 220, 290], TINT = ['', '#ff9a4020', '#3050c038', '#8030c040', '#c0102850'];
const MON = {};
function monOf(i, j, star) { // 第 i 區第 j 隻魔物，★2 以上換顏色
  const k = `${i}-${j}-${star}`, im = IMG[`m-${i}-${j}`]; if (MON[k]) return MON[k];
  if (star === 1 || !im?.naturalWidth) return MON[k] = im;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, a = HUE[star - 1] * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const m = [.213 + cs * .787 - sn * .213, .715 - cs * .715 - sn * .715, .072 - cs * .072 + sn * .928, .213 - cs * .213 + sn * .143, .715 + cs * .285 + sn * .14, .072 - cs * .072 - sn * .283, .213 - cs * .213 - sn * .787, .715 - cs * .715 + sn * .715, .072 + cs * .928 + sn * .072];
  for (let i = 0; i < p.length; i += 4) { const [r, g2, b] = [p[i], p[i + 1], p[i + 2]]; p[i] = r * m[0] + g2 * m[1] + b * m[2]; p[i + 1] = r * m[3] + g2 * m[4] + b * m[5]; p[i + 2] = r * m[6] + g2 * m[7] + b * m[8]; }
  g.putImageData(d, 0, 0); return MON[k] = c;
}
// 世界地圖上各區的位置（world.png 的比例座標），最後一個是村莊
const WORLD_XY = [[25, 74], [73, 73], [84, 54], [52, 55], [19, 54], [17, 31], [45, 31], [81, 33], [70, 14], [27, 12], [49, 88]];

// ---- 地面：整張預先畫好，地圖變動時才重畫 ----
const tileAt = (G, col, row, x, y) => G.drawImage(IMG.tiles, col * 32, row * 32, 32, 32, x * TS, y * TS, TS, TS);
const hash = (x, y) => (x * 73856093 ^ y * 19349663) >>> 0;
function sprite(G, k, cx, by) { const im = IMG[k]; G.drawImage(im, Math.round(cx - im.width / 2), Math.round(by - im.height)); }
function paintGround(G, s) {
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) tileAt(G, hash(x, y) % 7 ? 0 : 1 + hash(y, x) % 3, 0, x, y);
  const road = (x, y) => y === GATE[1] || (y < GATE[1] && EXIT.includes(x)) || !!s.road[at(x, y)];
  // 道路：沒接到路的那一側畫深色邊
  const tile = (x, y, kind) => {
    tileAt(G, hash(x, y) % 4, kind, x, y);
    const [dn, rt, lf, up] = DIRS.map(([i, j]) => !inMap(x + i, y + j) || road(x + i, y + j));
    G.fillStyle = kind === 1 ? '#b0703a' : '#6e6472';
    if (!up) G.fillRect(x * TS, y * TS, TS, 2); if (!dn) G.fillRect(x * TS, y * TS + TS - 2, TS, 2);
    if (!lf) G.fillRect(x * TS, y * TS, 2, TS); if (!rt) G.fillRect(x * TS + TS - 2, y * TS, 2, TS);
  };
  for (let x = 0; x < MW; x++) tile(x, GATE[1], 1);
  for (const x of EXIT) for (let y = 0; y < GATE[1]; y++) tile(x, y, 1);
  for (const k in s.road) tile(k % MW, Math.floor(k / MW), s.road[k]);
  // 村外的樹：大路以北，以及還沒開拓的土地
  for (let x = 0; x < MW; x++) if (Math.abs(x - 16.5) > 2) sprite(G, (x * 5) % 3 ? 'tree' : 'pine', x * TS + 16 + (x % 2) * 4, 30 + (x % 3) * 6);
  for (let x = 0; x < MW; x++) if (!EXIT.includes(x)) sprite(G, 'fence', x * TS + 16, TOP * TS + 6);
  for (let y = TOP + 1; y < MH + 1; y++) for (let x = y % 2; x < MW + 1; x += 2) {
    const free = (a, b) => inMap(a, b) && inLand(s, a, b);
    if (y < MH && !free(x, y) && !free(x - 1, y) && !free(x, y - 1) && !free(x - 1, y - 1)) sprite(G, (x * 3 + y) % 4 ? 'tree' : 'pine', x * TS + (y % 3) * 3, y * TS + 30);
  }
}
