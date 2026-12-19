// 첫 화면 위쪽의 작은 픽셀 방: 카펫 깔린 마루, 아이 아바타와 고양이가 알아서 움직인다.
(function (root) {
  const PAL = {
    k: '#2b2622', o: '#f2a541', d: '#c9772b', w: '#fffaf0', e: '#3b7d3b', p: '#ff9fb0', // 고양이
    h: '#5a3a22', s: '#ffd8b5', c: '#4f8fe0', C: '#3a6fb8', b: '#384c78', m: '#e0402f', y: '#ffd23f' // 아이
  };
  const fit = (rows, w) => rows.map(r => (r + '.'.repeat(w)).slice(0, w));
  const CAT_W = 16;
  // 오른쪽을 보는 고양이
  const CAT = {
    sit: [fit([
      '.........k...k..',
      '.........kk.kk..',
      '.........koooook',
      '........koeooeok',
      '........kooppook',
      '.........kowwok.',
      '........koowwok.',
      '.......kodoowok.',
      '..kk...koooooook',
      '.k..k.kodooooook',
      '.k...kooodoooook',
      '..kkkkwwkkkkwwk.'], CAT_W), null],
    walk: [], run: [], sleep: null, pounce: null
  };
  // 꼬리 살랑 (앉기 두 번째 장면)
  CAT.sit[1] = CAT.sit[0].slice(); CAT.sit[1][8] = '.kk....koooooook'; CAT.sit[1][9] = 'k..k..kodooooook'; CAT.sit[1][10] = '.....kooodoooook';
  const body = [
    '...........k...k',
    '...........kk.kk',
    '..........koooook',
    'k.........koeoeok',
    '.k........kooppok',
    '..kkkkkkkkkoowwk.',
    '..kooddooddoowok.',
    '..koooooooooooook',
    '...kooooooooooook'];
  CAT.walk = [
    fit(body.concat(['...ko.ko...ko.ko', '...kk.kk...kk.kk']), CAT_W),
    fit(body.concat(['....kok....kok..', '....kk.....kk...']), CAT_W)];
  CAT.run = [
    fit(body.concat(['..ko.........ok.', '.kk...........kk']), CAT_W),
    fit(body.concat(['.....kokok......', '.....kk.kk......']), CAT_W)];
  const sleepBody = body.slice(); sleepBody[3] = 'k.........kokkok';
  CAT.sleep = [fit(sleepBody.concat(['...kkkkkkkkkkkk.']), CAT_W)];
  CAT.pounce = [fit(['...........k...k', '...........kk.kk', '..........koooook', '.k........koeoeok',
    'k.k.......kooppok', '...kkkkkkkkoowwk.', '..kooddooddoowok.', '.kooooooooooooook', 'ko..k......ko..ko', 'k...........k...k'], CAT_W)];

  const KID_W = 10;
  const kidTop = ['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hsshhssh.', '.hsessesh.', '..ssssss..', '..sssmss..', '...ssss...',
    '..cccccc..', '.cCccccCc.', 's.cccccc.s', 's.cccccc.s', '..cccccc..', '..bbbbbb..'];
  const KID = {
    idle: [fit(kidTop.concat(['..bb..bb..', '..bb..bb..', '..kk..kk..']), KID_W)],
    walk: [fit(kidTop.concat(['..bb...bb.', '.bb....bb.', '.kk.....kk']), KID_W), fit(kidTop.concat(['..bb..bb..', '..bb..bb..', '..kk..kk..']), KID_W),
      fit(kidTop.concat(['.bb...bb..', '.bb....bb.', 'kk.....kk.']), KID_W)],
    wave: [fit(kidTop.slice(0, 9).concat(['s.cccccc..', '.scccccc.s', '..cccccc.s', '..cccccc..', '..bbbbbb..', '..bb..bb..', '..bb..bb..', '..kk..kk..']), KID_W)]
  };

  const H = 80; // 논리 픽셀 높이
  let cv, ctx, W = 160, scale = 3, raf = 0, last = 0, bg = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const floorTop = 40, floorBot = 76;
  const cat = { x: 60, y: 62, dir: 1, st: 'sit', t: 0, until: 0, tx: 0, ty: 0, f: 0, ft: 0, jump: 0 };
  const kid = { x: 30, y: 60, dir: 1, st: 'idle', t: 0, until: 0, tx: 0, ty: 0, f: 0, ft: 0 };
  const yarn = { x: 90, y: 66, vx: 0 };

  function sprite(rows, x, y, flip) {
    const w = rows[0].length;
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < w; i++) {
      const ch = rows[r][flip ? w - 1 - i : i];
      if (ch === '.' || !PAL[ch]) continue;
      ctx.fillStyle = PAL[ch]; ctx.fillRect(Math.round(x) + i, Math.round(y) + r, 1, 1);
    }
  }

  // 배경(벽·창문·마루·카펫)은 한 번만 그려 둔다
  function drawBg() {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    const g = bg.getContext('2d'), px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    px('#f3e3c3', 0, 0, W, floorTop);
    for (let x = 0; x < W; x += 8) px('#ead5ad', x, 0, 3, floorTop); // 벽지 줄무늬
    // 창문
    const wx = Math.round(W * 0.12);
    px('#8a5a32', wx - 2, 6, 30, 24); px('#9fd8ff', wx, 8, 26, 20); px('#cdeeff', wx + 2, 10, 8, 4); px('#ffffff', wx + 15, 12, 7, 3);
    px('#8a5a32', wx + 12, 8, 2, 20); px('#8a5a32', wx, 17, 26, 2);
    // 액자와 책장
    const fx = Math.round(W * 0.48); px('#6b4a2a', fx, 9, 16, 12); px('#ffd23f', fx + 2, 11, 12, 8); px('#e0402f', fx + 5, 14, 3, 3); px('#2f9e6a', fx + 9, 13, 3, 4);
    const bx = W - 34; px('#7a4f2c', bx, 6, 26, floorTop - 6);
    [[9, '#e0402f', '#2f6fd0', '#ffd23f', '#2f9e6a', '#8a5cf6'], [21, '#ff9f1c', '#22c3e6', '#e0402f', '#2f9e6a', '#ff8fb1']].forEach(([yy, ...cs]) => {
      px('#5c3a1e', bx + 2, yy + 9, 22, 2); cs.forEach((c, i) => px(c, bx + 3 + i * 4, yy, 3, 9));
    });
    // 화분
    px('#c46a3a', 6, floorTop - 8, 8, 8); px('#2f9e6a', 4, floorTop - 16, 4, 8); px('#3fbf7f', 9, floorTop - 19, 4, 11); px('#2f9e6a', 13, floorTop - 14, 3, 6);
    px('#d9c29a', 0, floorTop - 2, W, 2); // 걸레받이
    // 마루
    for (let y = floorTop, row = 0; y < H; y += 6, row++) {
      px(row % 2 ? '#c98f55' : '#c08549', 0, y, W, 6); px('#9c6a3a', 0, y + 5, W, 1);
      for (let x = (row % 3) * 13; x < W; x += 38) px('#9c6a3a', x, y, 1, 5);
    }
    // 카펫
    const cx0 = Math.round(W * 0.24), cx1 = Math.round(W * 0.76), cy0 = floorTop + 8, cy1 = H - 5;
    px('#9e2a2b', cx0, cy0, cx1 - cx0, cy1 - cy0); px('#d9483b', cx0 + 2, cy0 + 2, cx1 - cx0 - 4, cy1 - cy0 - 4);
    px('#f3c74f', cx0 + 4, cy0 + 4, cx1 - cx0 - 8, 1); px('#f3c74f', cx0 + 4, cy1 - 5, cx1 - cx0 - 8, 1);
    px('#f3c74f', cx0 + 4, cy0 + 4, 1, cy1 - cy0 - 8); px('#f3c74f', cx1 - 5, cy0 + 4, 1, cy1 - cy0 - 8);
    for (let x = cx0 + 10; x < cx1 - 10; x += 10) { const my = (cy0 + cy1) >> 1; px('#f3c74f', x, my - 1, 3, 3); px('#9e2a2b', x + 1, my, 1, 1); }
    for (let x = cx0; x < cx1; x += 3) { px('#f3e3c3', x, cy0 - 1, 1, 1); px('#f3e3c3', x, cy1, 1, 1); } // 술
    // 방석
    px('#8a5cf6', W - 30, H - 14, 16, 6); px('#a98bff', W - 29, H - 13, 14, 3);
  }

  const pickTarget = (o, near) => {
    if (near) { o.tx = Math.max(4, Math.min(W - 20, near.x + rnd(-20, 20))); o.ty = Math.max(floorTop + 4, Math.min(floorBot - 12, near.y + rnd(-4, 4))); return; }
    o.tx = rnd(4, W - 20); o.ty = rnd(floorTop + 4, floorBot - 12);
  };

  function catThink(now) {
    const r = Math.random();
    cat.jump = 0;
    if (r < 0.28) { cat.st = 'sit'; cat.until = now + rnd(2500, 5000); }
    else if (r < 0.55) { cat.st = 'walk'; pickTarget(cat); cat.until = now + 12000; }
    else if (r < 0.75) { cat.st = 'play'; cat.until = now + rnd(4000, 6500); yarn.vx = rnd(-1.4, 1.4); }
    else if (r < 0.88) { cat.st = 'run'; pickTarget(cat); cat.until = now + 8000; }
    else { cat.st = 'sleep'; cat.until = now + rnd(4000, 7000); }
  }
  function kidThink(now) {
    const r = Math.random();
    if (r < 0.4) { kid.st = 'idle'; kid.until = now + rnd(2500, 5000); }
    else if (r < 0.8) { kid.st = 'walk'; pickTarget(kid, Math.random() < 0.5 ? cat : null); kid.until = now + 12000; }
    else { kid.st = 'wave'; kid.until = now + 1800; }
  }

  function moveTo(o, sp) {
    const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy);
    if (d < sp) { o.x = o.tx; o.y = o.ty; return true; }
    o.x += dx / d * sp; o.y += dy / d * sp; if (Math.abs(dx) > 0.5) o.dir = dx > 0 ? 1 : -1;
    return false;
  }

  function step(now) {
    if (!cv || !cv.isConnected) { raf = 0; return; }
    const dt = Math.min(50, now - (last || now)); last = now;
    const k = dt / 16.7;
    if (now > cat.until) catThink(now);
    if (now > kid.until) kidThink(now);
    // 고양이
    if (cat.st === 'walk' && moveTo(cat, 0.35 * k)) cat.until = 0;
    if (cat.st === 'run' && moveTo(cat, 1.1 * k)) cat.until = 0;
    if (cat.st === 'play') {
      yarn.x += yarn.vx * k; yarn.vx *= 0.985;
      if (yarn.x < 6 || yarn.x > W - 10) { yarn.vx *= -1; yarn.x = Math.max(6, Math.min(W - 10, yarn.x)); }
      cat.tx = yarn.x - cat.dir * 14; cat.ty = yarn.y - 8;
      moveTo(cat, 0.9 * k);
      if (Math.abs(cat.x + 8 - yarn.x) < 14 && cat.jump <= 0 && Math.random() < 0.04 * k) { cat.jump = 1; yarn.vx = (cat.dir || 1) * rnd(0.8, 1.8); }
    }
    if (cat.jump > 0) cat.jump = Math.max(0, cat.jump - 0.035 * k);
    if (kid.st === 'walk' && moveTo(kid, 0.3 * k)) kid.until = 0;
    // 장면 넘기기 (픽셀 느낌 나게 천천히)
    cat.ft += dt; if (cat.ft > (cat.st === 'run' || cat.st === 'play' ? 120 : cat.st === 'sit' ? 600 : 220)) { cat.ft = 0; cat.f++; }
    kid.ft += dt; if (kid.ft > 200) { kid.ft = 0; kid.f++; }
    draw(now);
    raf = requestAnimationFrame(step);
  }

  function draw(now) {
    ctx.drawImage(bg, 0, 0);
    const things = [
      { y: yarn.y, d: () => { ctx.fillStyle = '#ff8fb1'; ctx.fillRect(Math.round(yarn.x), yarn.y, 5, 5); ctx.fillStyle = '#d65a8a'; ctx.fillRect(Math.round(yarn.x) + 1, yarn.y + 1, 3, 1); ctx.fillRect(Math.round(yarn.x) + 2, yarn.y + 3, 3, 1); } },
      { y: cat.y + 10, d: () => {
        let fr; const flip = cat.dir < 0;
        if (cat.st === 'sit') fr = CAT.sit[cat.f % 2 ? 1 : 0] || CAT.sit[0];
        else if (cat.st === 'sleep') fr = CAT.sleep[0];
        else if (cat.jump > 0) fr = CAT.pounce[0];
        else if (cat.st === 'run' || cat.st === 'play') fr = CAT.run[cat.f % 2];
        else fr = CAT.walk[cat.f % 2];
        const hop = cat.jump > 0 ? Math.sin(cat.jump * Math.PI) * 10 : 0;
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(Math.round(cat.x) + 2, Math.round(cat.y) + 11, 12, 2);
        sprite(fr, cat.x, cat.y - hop, flip);
        if (cat.st === 'sleep' && (now / 700 | 0) % 2) { ctx.fillStyle = '#2f6fd0'; const zx = Math.round(cat.x) + (flip ? 0 : 13), zy = Math.round(cat.y) - 4; ctx.fillRect(zx, zy, 3, 1); ctx.fillRect(zx + 1, zy + 1, 1, 1); ctx.fillRect(zx, zy + 2, 3, 1); }
        if (cat.st === 'play' && cat.jump > 0.5) { ctx.fillStyle = '#e0402f'; const hx = Math.round(cat.x) + 6, hy = Math.round(cat.y - hop) - 5; ctx.fillRect(hx, hy, 1, 1); ctx.fillRect(hx + 2, hy, 1, 1); ctx.fillRect(hx, hy + 1, 3, 1); ctx.fillRect(hx + 1, hy + 2, 1, 1); }
      } },
      { y: kid.y + 17, d: () => {
        const fr = kid.st === 'walk' ? KID.walk[kid.f % 3] : kid.st === 'wave' ? (kid.f % 2 ? KID.wave[0] : KID.idle[0]) : KID.idle[0];
        const bob = kid.st === 'idle' && (now / 900 | 0) % 2 ? 1 : 0;
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(Math.round(kid.x) + 1, Math.round(kid.y) + 17, 8, 2);
        sprite(fr, kid.x, kid.y + bob, kid.dir < 0);
      } }
    ];
    things.sort((a, b) => a.y - b.y).forEach(t => t.d());
  }

  function mount(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    const cssW = cv.clientWidth || 360, cssH = cv.clientHeight || 240;
    scale = Math.max(2, Math.round(cssH / H));
    const nW = Math.max(120, Math.round(cssW / (cssH / H)));
    if (nW !== W || !bg) { W = nW; drawBg(); cat.x = Math.min(cat.x, W - 20); kid.x = Math.min(kid.x, W - 14); yarn.x = Math.min(yarn.x, W - 10); }
    cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(performance.now()); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(step); }
  }

  root.Room = { mount };
})(this);
