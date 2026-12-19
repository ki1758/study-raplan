// 첫 화면 위쪽의 3D 방: 빈 공간에 카펫 하나, 고양이 한 마리가 알아서 앉고·걷고·뛰고·놀고·잔다.
import * as THREE from './vendor/three.module.min.js?v=1';

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (e) { renderer = null; }

if (renderer) {
  const H = 240;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement;
  cv.setAttribute('aria-label', '고양이가 노는 3D 방. 고양이를 누르면 말을 걸어요');
  cv.style.display = 'block'; cv.style.width = '100%'; cv.style.height = '100%';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f6ead6');
  const cam = new THREE.PerspectiveCamera(38, 2, 0.1, 100);

  // 빛
  scene.add(new THREE.HemisphereLight('#fff6e8', '#b98a5c', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(2.5, 6, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 20 });
  sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
  scene.add(sun);

  // 방: 마루 바닥 + 뒷벽 + 옆벽 (그 외에는 비워 둠)
  const woodTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d7a46d' : '#cf9a62'; g.fillRect(0, i * 32, 256, 32); g.fillStyle = '#b07b45'; g.fillRect(0, i * 32 + 31, 256, 1); g.fillRect(((i * 97) % 256), i * 32, 1, 32); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f3e4c8', roughness: 1 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallMat); back.position.set(0, 3, -2.6); back.receiveShadow = true; scene.add(back);
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 0.06), new THREE.MeshStandardMaterial({ color: '#e2cba3' })); base.position.set(0, 0.09, -2.57); scene.add(base);

  // 카펫 (둥근 모서리 + 테두리 무늬 + 술)
  const rugTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = '#b8323a'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#d9483b'; g.fillRect(18, 18, 476, 284);
    g.strokeStyle = '#f3c74f'; g.lineWidth = 6; g.strokeRect(34, 34, 444, 252);
    g.lineWidth = 3; g.strokeRect(48, 48, 416, 224);
    g.fillStyle = '#f3c74f';
    for (let x = 90; x < 440; x += 55) { g.save(); g.translate(x, 160); g.rotate(Math.PI / 4); g.fillRect(-14, -14, 28, 28); g.fillStyle = '#9e2a2b'; g.fillRect(-6, -6, 12, 12); g.fillStyle = '#f3c74f'; g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const rugShape = new THREE.Shape(); { const w = 4.2, d = 2.6, r = 0.35, x = -w / 2, y = -d / 2;
    rugShape.moveTo(x + r, y); rugShape.lineTo(x + w - r, y); rugShape.quadraticCurveTo(x + w, y, x + w, y + r); rugShape.lineTo(x + w, y + d - r);
    rugShape.quadraticCurveTo(x + w, y + d, x + w - r, y + d); rugShape.lineTo(x + r, y + d); rugShape.quadraticCurveTo(x, y + d, x, y + d - r);
    rugShape.lineTo(x, y + r); rugShape.quadraticCurveTo(x, y, x + r, y); }
  const rugGeo = new THREE.ExtrudeGeometry(rugShape, { depth: 0.04, bevelEnabled: false });
  { const p = rugGeo.attributes.position, uv = rugGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 2.1) / 4.2, (p.getY(i) + 1.3) / 2.6); }
  const rug = new THREE.Mesh(rugGeo, new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.001, 0.2); rug.receiveShadow = true; scene.add(rug);
  const fringeMat = new THREE.MeshStandardMaterial({ color: '#f6e7c8' });
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.14), fringeMat); f.position.set(-1.8 + i * 0.144, 0.01, 0.2 + s * 1.37); scene.add(f);
  }

  // ---- 고양이 (갈색 고등어 태비, 흰 가슴·발, 연두빛 눈) ----
  const BASE = '#8a7a66', STRIPE = '#2f2822';
  const tex = draw => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); draw(g, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const fur = (g, w, h) => { g.fillStyle = BASE; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(60,50,40,.18)' : 'rgba(200,185,160,.18)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 5); } };
  const bands = (g, w, h, n, amp) => { g.fillStyle = STRIPE; for (let i = 0; i < n; i++) { const y0 = (i + 0.5) * h / n; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 18 + i) * amp); for (let x = w; x >= 0; x -= 8) g.lineTo(x, y0 + 7 + Math.sin(x / 15 + i * 2) * amp); g.fill(); } };
  // 몸통: 등뼈를 따라 둥근 줄무늬 + 등줄기
  const bodyTex = tex((g, w, h) => { fur(g, w, h); bands(g, w, h, 9, 4); g.fillStyle = STRIPE; g.fillRect(w * 0.75 - 9, 0, 18, h); });
  const legTex = tex((g, w, h) => { fur(g, w, h); bands(g, w, h, 5, 2); });
  // 머리: 이마의 M자 줄무늬와 볼 줄무늬
  const headTex = tex((g, w, h) => {
    fur(g, w, h); g.strokeStyle = STRIPE; g.lineCap = 'round';
    const cx = w * 0.25; g.lineWidth = 6;
    [[-24, 30, -16, 78], [-8, 22, -4, 74], [8, 22, 4, 74], [24, 30, 16, 78]].forEach(([x1, y1, x2, y2]) => { g.beginPath(); g.moveTo(cx + x1, y1); g.lineTo(cx + x2, y2); g.stroke(); });
    g.lineWidth = 5; for (const sgn of [-1, 1]) for (const y of [118, 134]) { g.beginPath(); g.moveTo(cx + sgn * 58, y); g.quadraticCurveTo(cx + sgn * 80, y + 6, cx + sgn * 100, y - 4); g.stroke(); }
    g.lineWidth = 9; for (let x = 0; x < w; x += 32) { if (Math.abs(x - cx) < 40) continue; g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 6, 70); g.stroke(); }
  });
  const T = (opt) => new THREE.MeshToonMaterial(opt);
  const furM = T({ map: bodyTex }), headM = T({ map: headTex }), legM = T({ map: legTex }), baseM = T({ color: BASE }), darkM = T({ color: STRIPE });
  const white = T({ color: '#fbf8f2' }), nosePink = T({ color: '#c98a7d' }), earIn = T({ color: '#d9aaa0' });
  const black = new THREE.MeshBasicMaterial({ color: '#141210' }), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' }), iris = new THREE.MeshBasicMaterial({ color: '#a9b55a' }), irisRim = new THREE.MeshBasicMaterial({ color: '#5d6b2c' });
  const sph = (r, m, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
  const cat = new THREE.Group(); scene.add(cat);
  const rig = new THREE.Group(); cat.add(rig);           // 몸 전체 (점프·기울기)
  const body = new THREE.Group(); rig.add(body);
  const torsoGeo = new THREE.SphereGeometry(0.36, 32, 24); torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, furM); torso.scale.set(0.95, 0.85, 1.35); torso.castShadow = true; body.add(torso);
  const belly = sph(0.3, white, 0.78, 0.68, 1.1); belly.position.set(0, -0.1, 0.08); body.add(belly);
  const bib = sph(0.2, white, 1, 1.2, 0.7); bib.position.set(0, 0.02, 0.38); body.add(bib);  // 흰 가슴
  // 머리
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.5); body.add(head);
  const headGeo = new THREE.SphereGeometry(0.3, 32, 24); const skull = new THREE.Mesh(headGeo, headM); skull.scale.set(1.08, 0.92, 0.95); skull.castShadow = true; head.add(skull);
  const cheekL = sph(0.11, white, 1.1, 0.8, 0.8); cheekL.position.set(-0.075, -0.11, 0.22); head.add(cheekL);
  const cheekR = cheekL.clone(); cheekR.position.x = 0.075; head.add(cheekR);
  const chin = sph(0.07, white, 1.2, 0.7, 0.9); chin.position.set(0, -0.17, 0.18); head.add(chin);
  const nose = sph(0.04, nosePink, 1.3, 0.8, 0.8); nose.position.set(0, -0.04, 0.29); head.add(nose);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.12, 0.05, 0.245); eye.rotation.y = s * 0.28; head.add(eye);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), irisRim); rim.scale.set(1, 1, 0.4); eye.add(rim);
    const ir = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 14), iris); ir.scale.set(1, 1, 0.45); ir.position.z = 0.005; eye.add(ir);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), black); pupil.scale.set(1, 1.05, 0.5); pupil.position.z = 0.012; eye.add(pupil);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shine); hl.position.set(0.022, 0.026, 0.035); eye.add(hl);
    eyes.push(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 4), baseM); ear.position.set(s * 0.17, 0.25, -0.03); ear.rotation.set(-0.1, Math.PI / 4, s * -0.35); ear.castShadow = true; head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 4), earIn); inner.position.set(s * 0.162, 0.232, 0.025); inner.rotation.copy(ear.rotation); head.add(inner);
    const wm = new THREE.MeshBasicMaterial({ color: '#f4f1ea' });
    for (const a of [-0.14, 0, 0.12]) { // 흰 수염
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.3), wm); w.rotation.z = Math.PI / 2 + a * s; w.position.set(s * 0.24, -0.07 + a * 0.25, 0.2); head.add(w);
    }
  }
  // 다리 (어깨·엉덩이 관절에서 회전), 흰 발
  const legs = [];
  for (const [x, z, front] of [[-0.17, 0.3, 1], [0.17, 0.3, 1], [-0.17, -0.3, 0], [0.17, -0.3, 0]]) {
    const hip = new THREE.Group(); hip.position.set(x, -0.12, z); body.add(hip);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.22, 4, 12), legM); leg.position.y = -0.17; leg.castShadow = true; hip.add(leg);
    const paw = sph(0.085, white, 1, 0.7, 1.25); paw.position.set(0, -0.33, 0.03); hip.add(paw);
    legs.push({ hip, front });
  }
  // 꼬리: 줄무늬 고리 + 진한 끝
  const tail = []; let parent = body;
  for (let i = 0; i < 9; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i ? 0.08 : 0.05, i ? 0 : -0.45); parent.add(seg);
    const m = sph(0.07 - i * 0.003, i >= 7 || i % 2 ? darkM : baseM, 1, 1.45, 1); m.position.y = 0.05; seg.add(m);
    tail.push(seg); parent = seg;
  }
  // 잠잘 때 Zzz
  const zTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 48px sans-serif'; g.fillStyle = '#2f6fd0'; g.fillText('z', 14, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const zs = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true })); s.scale.setScalar(0.18 + i * 0.05); s.visible = false; scene.add(s); return s; });
  const heart = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.font = '48px sans-serif'; g.fillText('❤', 6, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.setScalar(0.25); s.visible = false; scene.add(s); return s; })();

  cat.scale.setScalar(1.55);

  // ---- 자세(파라미터를 목표값으로 부드럽게 옮김) ----
  const P = { bodyY: 0.5, pitch: 0, headPitch: 0, front: 0, hind: 0, tailUp: 1, eye: 1, curl: 0, crouch: 0 };
  const POSE = {
    stand: { bodyY: 0.5, pitch: 0, headPitch: 0, front: 0, hind: 0, tailUp: 1, eye: 1, curl: 0, crouch: 0 },
    sit: { bodyY: 0.55, pitch: -0.65, headPitch: 0.55, front: 0.6, hind: -1.3, tailUp: -0.2, eye: 1, curl: 0, crouch: 0 },
    sleep: { bodyY: 0.24, pitch: 0, headPitch: 0.35, front: -1.35, hind: 1.35, tailUp: -0.6, eye: 0.08, curl: 1, crouch: 0 },
    crouch: { bodyY: 0.36, pitch: 0.12, headPitch: -0.2, front: -0.6, hind: 0.9, tailUp: 0.4, eye: 1.2, curl: 0, crouch: 1 }
  };

  let W = 360, mode = 'sit', until = 0, target = new THREE.Vector3(), jumpT = -1, spin = 0, phase = 0, blinkAt = 0;
  const bounds = () => ({ x: Math.min(2.4, 0.8 * (W / H)), zMin: -0.9, zMax: 1.3 });
  const pick = () => { const b = bounds(); target.set((Math.random() * 2 - 1) * b.x, 0, b.zMin + Math.random() * (b.zMax - b.zMin)); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function think(now) {
    const r = Math.random();
    jumpT = -1; spin = 0;
    if (r < 0.22) { mode = 'sit'; until = now + rnd(3000, 5500); }
    else if (r < 0.48) { mode = 'walk'; pick(); until = now + 14000; }
    else if (r < 0.64) { mode = 'run'; pick(); until = now + 9000; }
    else if (r < 0.84) { mode = 'play'; until = now + rnd(4500, 7000); jumpT = -1; spin = Math.random() < 0.5 ? 1 : 0; }
    else { mode = 'sleep'; until = now + rnd(5000, 8000); }
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  let last = 0, raf = 0, box = null;

  // ---- 고양이가 말 걸기: 누르면 멈추고 정면을 보며 말풍선 ----
  const LINES = [
    '빨리 공부하고 놀아주세요!', '오늘 학습지 다 하면 같이 놀자옹~', '한 쪽만 더 풀어 볼까냥?', '집중! 다 끝내면 꾹꾹이 해줄게옹',
    '공부하는 모습 멋져옹!', '조금만 더 힘내! 거의 다 왔다냥', '틀려도 괜찮아, 다시 풀면 돼옹', '숙제 다 하면 츄르 주세요옹~',
    '연필 들고 시작해 볼까냥?', '오늘 계획 끝내면 같이 낮잠 자자옹', '어려운 문제는 천천히 다시 읽어 봐옹', '꾸준히 하는 게 제일 멋져냥',
    '나는 기다릴게, 공부 먼저 해옹', '다 풀면 도장 받으러 가자냥!'
  ];
  let lastLine = -1;
  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.setAttribute('role', 'status');
  const say = () => {
    const left = window.todayLeft | 0;
    let line;
    if (left > 0 && lastLine !== -2 && Math.random() < 0.3) { line = `오늘 남은 학습지가 ${left}개야옹. 같이 힘내자!`; lastLine = -2; }
    else { let i; do i = Math.random() * LINES.length | 0; while (i === lastLine && LINES.length > 1); lastLine = i; line = LINES[i]; }
    bubble.textContent = line;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    bubble.style.display = 'block';
  };
  function talk(now) {
    mode = 'talk'; until = now + 6500; jumpT = -1; spin = 0; say();
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
  const hitCat = e => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    if (ray.intersectObject(cat, true).length) return true;
    head.getWorldPosition(tmp); tmp.project(cam); // 작은 화면에선 머리 근처만 눌러도 됨
    const hx = (tmp.x + 1) / 2 * r.width, hy = (1 - tmp.y) / 2 * r.height;
    return Math.hypot(e.clientX - r.left - hx, e.clientY - r.top - hy) < 46;
  };
  cv.addEventListener('pointerdown', e => { if (hitCat(e)) { talk(performance.now()); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } } });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') cv.style.cursor = hitCat(e) ? 'pointer' : 'default'; });

  function frame(now) {
    raf = 0;
    if (!cv.isConnected || document.hidden) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (now > until) { bubble.style.display = 'none'; think(now); }
    let speed = 0, want = POSE.stand;
    if (mode === 'sit') want = POSE.sit;
    else if (mode === 'talk') {
      want = POSE.sit;
      const face = Math.atan2(cam.position.x - cat.position.x, cam.position.z - cat.position.z);
      let da = face - cat.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
      cat.rotation.y += da * Math.min(1, dt * 7);
    }
    else if (mode === 'sleep') want = POSE.sleep;
    else if (mode === 'walk' || mode === 'run') {
      speed = mode === 'run' ? 2.2 : 0.75;
      const d = target.clone().sub(cat.position); d.y = 0;
      if (d.length() < 0.1) until = 0;
      else {
        const ang = Math.atan2(d.x, d.z);
        let da = ang - cat.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
        cat.rotation.y += da * Math.min(1, dt * 6);
        const mv = Math.min(d.length(), speed * dt * (Math.abs(da) < 1.2 ? 1 : 0.3));
        cat.position.x += Math.sin(cat.rotation.y) * mv; cat.position.z += Math.cos(cat.rotation.y) * mv;
      }
    } else if (mode === 'play') {
      if (spin) { cat.rotation.y += dt * 5.5; speed = 1.6; } // 꼬리 잡기 빙글빙글
      else {
        if (jumpT < 0) { want = POSE.crouch; if (Math.random() < dt * 1.2) jumpT = 0; } // 웅크렸다가
        else { jumpT += dt * 1.6; speed = 0; if (jumpT >= 1) { jumpT = -1; cat.rotation.y += rnd(-2, 2); } } // 폴짝
      }
    }
    // 바깥으로 나가지 않게
    const b = bounds(); cat.position.x = Math.max(-b.x, Math.min(b.x, cat.position.x)); cat.position.z = Math.max(b.zMin, Math.min(b.zMax, cat.position.z));
    const k = Math.min(1, dt * 5);
    for (const key in P) P[key] = lerp(P[key], want[key], k);
    phase += dt * (speed ? (mode === 'run' ? 13 : mode === 'play' ? 11 : 7) : 0);
    // 몸 배치
    const jump = jumpT >= 0 ? Math.sin(jumpT * Math.PI) : 0;
    rig.position.y = P.bodyY + jump * 0.9 + (speed ? Math.abs(Math.sin(phase)) * (mode === 'run' ? 0.08 : 0.03) : 0);
    rig.position.z = jumpT >= 0 ? jumpT * 0.6 : 0;
    if (jumpT >= 1 || jumpT < 0) { /* 착지 후 위치 반영 */ }
    rig.rotation.x = P.pitch + (jumpT >= 0 ? -Math.cos(jumpT * Math.PI) * 0.35 : 0);
    rig.rotation.z = P.curl * 0.15;
    body.scale.set(1, 1 - P.curl * 0.12, 1 - P.curl * 0.18);
    head.rotation.x = P.headPitch + (mode === 'sit' ? Math.sin(now / 900) * 0.05 : 0) + (speed ? Math.sin(phase * 2) * 0.04 : 0);
    head.rotation.y = P.curl * 0.9 + (mode === 'sit' ? Math.sin(now / 1700) * 0.35 : 0);
    head.rotation.z = mode === 'talk' ? Math.sin(now / 500) * 0.08 + 0.1 : 0;
    head.position.set(P.curl * -0.12, 0.28 - P.curl * 0.12, 0.48 - P.curl * 0.05);
    legs.forEach((l, i) => {
      const base = l.front ? P.front : P.hind;
      const sw = speed ? Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * (mode === 'run' ? 0.9 : 0.5) : 0;
      const air = jumpT >= 0 ? (l.front ? -0.9 : 0.9) * jump : 0;
      l.hip.rotation.x = base + sw + air;
    });
    // 꼬리: 서 있을 땐 위로 살랑, 앉으면 바닥에 감기, 잘 땐 몸에 둘러 감기
    tail.forEach((s, i) => {
      const wag = Math.sin(now / (mode === 'play' ? 120 : 380) + i * 0.6) * (mode === 'sleep' ? 0.05 : 0.22);
      s.rotation.x = i === 0 ? -0.9 * P.tailUp - 0.5 - (1 - P.tailUp) * 0.6 : (P.tailUp > 0.3 ? -0.18 : 0.12) + (i > 3 ? 0.25 * P.tailUp : 0);
      s.rotation.z = wag + P.curl * 0.35;
    });
    // 눈 깜빡임
    if (now > blinkAt) blinkAt = now + rnd(2200, 5000);
    const blink = blinkAt - now < 120 ? 0.1 : 1;
    eyes.forEach(e => e.scale.y = Math.max(0.06, P.eye * blink));
    // Zzz / 하트
    zs.forEach((z, i) => {
      z.visible = mode === 'sleep' && P.curl > 0.6;
      const t = ((now / 1600) + i / 3) % 1;
      z.position.set(cat.position.x + 0.3 + t * 0.4, 0.9 + t * 0.9, cat.position.z); z.material.opacity = 1 - t;
    });
    heart.visible = mode === 'play' && jumpT > 0.3 && jumpT < 0.9;
    heart.position.set(cat.position.x, rig.position.y * 1.25 + 1.1, cat.position.z);
    renderer.render(scene, cam);
    if (bubble.style.display === 'block' && box) { // 말풍선: 머리 위, 자리가 없으면 얼굴 옆
      head.getWorldPosition(tmp); const hc = tmp.clone().project(cam); tmp.y += 0.5; tmp.project(cam);
      const bw = box.clientWidth, bh = box.clientHeight, bH = bubble.offsetHeight, bW = bubble.offsetWidth;
      const hx = (hc.x + 1) / 2 * bw, hy = (1 - hc.y) / 2 * bh, ty = (1 - tmp.y) / 2 * bh;
      let cls = 'up', L = hx, Tp = ty;
      if (ty - bH < 4) {
        const gap = 62, avR = bw - hx - gap - 6, avL = hx - gap - 6, right = avR >= avL;
        bubble.style.maxWidth = Math.max(100, Math.min(240, (right ? avR : avL) - 26)) + 'px';
        cls = right ? 'side-r' : 'side-l'; L = right ? hx + gap : hx - gap;
        Tp = Math.max(bubble.offsetHeight / 2 + 4, Math.min(bh - bubble.offsetHeight / 2 - 4, hy));
      } else { bubble.style.maxWidth = ''; L = Math.max(bW / 2 + 4, Math.min(bw - bW / 2 - 4, hx)); }
      if (bubble.dataset.side !== cls) { bubble.dataset.side = cls; }
      bubble.style.left = L + 'px'; bubble.style.top = Tp + 'px';
    }
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    if (!box) return;
    W = box.clientWidth || 360; const h = box.clientHeight || H;
    renderer.setSize(W, h, false);
    cam.aspect = W / h;
    cam.position.set(0, 2.9, 7.4); cam.lookAt(0, 0.75, -0.2);
    cam.fov = W / h < 1.4 ? 48 : 38; cam.updateProjectionMatrix();
  }

  function mount(el) {
    box = el;
    if (cv.parentNode !== el) { el.appendChild(cv); el.appendChild(bubble); }
    resize();
    if (!until) { cat.position.set(0, 0, 0.3); think(performance.now()); }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { mode = 'sit'; for (const key in P) P[key] = POSE.sit[key]; renderer.render(scene, cam); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && box && cv.isConnected && !raf) { last = 0; raf = requestAnimationFrame(frame); } });
  addEventListener('resize', () => { if (box && cv.isConnected) resize(); });

  window.Room = { mount };
  const el = document.getElementById('roomBox');
  if (el) mount(el);
}
