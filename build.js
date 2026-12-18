// 執行：node build.js — 把程式與圖片包成單一檔案 dist/index.html，供私人連結使用
const fs = require('fs'), path = require('path'), read = (f, e) => fs.readFileSync(path.join(__dirname, f), e);
let html = read('index.html', 'utf8');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f, 'utf8')}</script>`);
const has = f => fs.existsSync(path.join(__dirname, f));
html = html.replace(/'(art\/[^']+\.png)'/g, (_, f) => has(f) ? `'data:image/png;base64,${read(f, 'base64')}'` : (console.warn('缺圖', f), "''"));
if (/src="(?!data:)[^"$]+\.js"|'art\//.test(html)) throw Error('還有外部檔案沒包進去');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
if (has('art/game/icon.png')) fs.copyFileSync(path.join(__dirname, 'art/game/icon.png'), path.join(__dirname, 'dist/apple-touch-icon.png')); // 加入主畫面的圖示
console.log('dist/index.html', Math.round(html.length / 1024) + ' KB');
