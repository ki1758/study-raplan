// 웹 파일을 www/ 로 복사해 안드로이드 앱에 넣는다. 앱은 인터넷 없이도 열려야 하므로 글꼴만 파일로 바꾼다.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www');
const files = ['app.js', 'plan.js', 'backup.js', 'room3d.js', 'vendor/three.module.min.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'manifest.json',
  'fonts/black-han-sans.woff2', 'fonts/gaegu-bold.woff2', 'fonts/gowun-dodum.woff2', 'fonts/OFL.txt'];
fs.rmSync(out, { recursive: true, force: true });
for (const f of files) { const to = path.join(out, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(root, f), to); }
const face = (n, w, f) => `@font-face{font-family:"${n}";font-weight:${w};font-display:block;src:url(fonts/${f}.woff2) format("woff2")}`;
const fonts = `<style>${face('Gaegu', 700, 'gaegu-bold')}${face('Gowun Dodum', 400, 'gowun-dodum')}${face('Black Han Sans', 400, 'black-han-sans')}</style>`;
let h = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
h = h.replace(/<link rel="preconnect"[^>]*>\n/g, '').replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, fonts);
if (/fonts\.g(oogleapis|static)/.test(h) || !h.includes('gaegu-bold')) { console.error('글꼴 바꾸기 실패'); process.exit(1); }
fs.writeFileSync(path.join(out, 'index.html'), h);
console.log('www/ 준비 완료');
