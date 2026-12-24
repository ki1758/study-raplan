// 안드로이드 아이콘 만들기 (한 번만 실행, 결과는 저장소에 들어 있음): node scripts/make-icons.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const res = path.join(__dirname, '../android/app/src/main/res');
const lines = [112, 192, 272, 352, 432].map(y => `<rect x="-200" y="${y - 3}" width="912" height="7" fill="#d6e6f5"/>`).join('');
const paw = `<g fill="#ffb3c1" stroke="#26303a" stroke-width="17"><ellipse cx="136" cy="224" rx="40" ry="52"/><ellipse cx="216" cy="136" rx="40" ry="56"/><ellipse cx="328" cy="136" rx="40" ry="56"/><ellipse cx="409" cy="224" rx="40" ry="52"/><ellipse cx="272" cy="344" rx="120" ry="96"/></g>`;
const at = k => `translate(256 256) scale(${k}) translate(-272 -256)`;
const svg = (body, o = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${o}${body}</svg>`;
const bg = `<rect width="512" height="512" fill="#fffdf5"/>${lines}`;
const kinds = {
  ic_launcher: [48, svg(`<g clip-path="url(#c)">${bg}<g transform="${at(.8)}">${paw}</g></g>`, '<defs><clipPath id="c"><rect x="16" y="16" width="480" height="480" rx="96"/></clipPath></defs>')],
  ic_launcher_round: [48, svg(`<g clip-path="url(#c)">${bg}<g transform="${at(.72)}">${paw}</g></g>`, '<defs><clipPath id="c"><circle cx="256" cy="256" r="240"/></clipPath></defs>')],
  ic_launcher_foreground: [108, svg(`<g transform="${at(.56)}">${paw}</g>`)],
  ic_launcher_back: [108, svg(bg)]
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) for (const [n, [dp, s]] of Object.entries(kinds)) {
    const px = Math.round(dp * k); await p.setViewportSize({ width: px, height: px });
    await p.setContent(`<style>*{margin:0}body{width:${px}px;height:${px}px;overflow:hidden}svg{display:block}</style>${s}`);
    fs.mkdirSync(`${res}/mipmap-${d}`, { recursive: true }); await p.screenshot({ path: `${res}/mipmap-${d}/${n}.png`, omitBackground: true });
  }
  await b.close();
})();
