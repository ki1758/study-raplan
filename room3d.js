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
  cv.setAttribute('aria-label', '고양이가 노는 3D 방. 고양이를 누르면 돌보기 메뉴가 나와요');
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
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 6); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f3e4c8', roughness: 1 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), wallMat); back.position.set(0, 5, -2.6); back.receiveShadow = true; scene.add(back);
  const base = new THREE.Mesh(new THREE.BoxGeometry(40, 0.18, 0.06), new THREE.MeshStandardMaterial({ color: '#e2cba3' })); base.position.set(0, 0.09, -2.57); scene.add(base);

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
  const rugShape = new THREE.Shape(); { const w = 3.4, d = 2.0, r = 0.3, x = -w / 2, y = -d / 2;
    rugShape.moveTo(x + r, y); rugShape.lineTo(x + w - r, y); rugShape.quadraticCurveTo(x + w, y, x + w, y + r); rugShape.lineTo(x + w, y + d - r);
    rugShape.quadraticCurveTo(x + w, y + d, x + w - r, y + d); rugShape.lineTo(x + r, y + d); rugShape.quadraticCurveTo(x, y + d, x, y + d - r);
    rugShape.lineTo(x, y + r); rugShape.quadraticCurveTo(x, y, x + r, y); }
  const rugGeo = new THREE.ExtrudeGeometry(rugShape, { depth: 0.04, bevelEnabled: false });
  { const p = rugGeo.attributes.position, uv = rugGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 1.7) / 3.4, (p.getY(i) + 1.0) / 2.0); }
  const rug = new THREE.Mesh(rugGeo, new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.001, 0.05); rug.receiveShadow = true; scene.add(rug);
  const fringeMat = new THREE.MeshStandardMaterial({ color: '#f6e7c8' });
  for (let i = 0; i < 21; i++) for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.14), fringeMat); f.position.set(-1.45 + i * 0.145, 0.01, 0.05 + s * 1.07); scene.add(f);
  }

  // ---- 가구: 밥그릇·물그릇(앞 오른쪽), 캣타워(뒤 왼쪽), 캣휠(뒤 오른쪽) ----
  const T = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const shadowy = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
  const bowl = (x, z, col) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.2, 28, 1, true), T(col)); outer.position.y = 0.1; g.add(outer);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.035, 8, 28), T(col)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; g.add(rim);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.31, 24), T('#e8e2d6')); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.02; g.add(bottom);
    scene.add(shadowy(g)); return g;
  };
  const foodBowl = bowl(2.3, 1.75, '#2f6fd0'), waterBowl = bowl(-2.3, 1.75, '#2f9e6a'); // 카펫과 떨어지게 양쪽 앞
  const kibble = new THREE.Group(); foodBowl.add(kibble);
  const kMat = [T('#a0632e'), T('#7b4a22'), T('#c27a3a')];
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.05 + (i % 6) * 0.045; const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055), kMat[i % 3]); k.position.set(Math.cos(a) * r, 0.1 + (i % 3) * 0.035, Math.sin(a) * r); kibble.add(k); }
  kibble.visible = false;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.14, 28), new THREE.MeshStandardMaterial({ color: '#6ec6f0', transparent: true, opacity: 0.85, roughness: 0.1 }));
  water.position.y = 0.09; waterBowl.add(water); water.visible = false;
  // 캣타워
  const tower = new THREE.Group(); tower.position.set(-3.3, 0, -1.6); scene.add(tower);
  const sisal = T('#d8b98a'), plush = T('#8a6bb8'), plushL = T('#a68bd0');
  const post = (x, z, h) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 14), sisal); p.position.set(x, h / 2, z); tower.add(p); };
  const plat = (x, y, z, w, d) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), plush); p.position.set(x, y, z); tower.add(p); return p; };
  plat(0, 0.06, 0, 1.6, 1.1);
  post(-0.45, 0, 1.85); post(0.45, 0, 1.0);
  const P1 = { x: 0.45, y: 1.06, z: 0.05 }, P2 = { x: -0.35, y: 1.91, z: 0.05 };
  plat(P1.x, 1.0, 0.05, 1.15, 1.0); plat(P2.x, 1.85, 0.05, 1.2, 1.0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), T('#ff8fb1')); ball.position.set(0.3, 0.6, 0.5); tower.add(ball);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4), T('#555')); string.position.set(0.3, 0.8, 0.5); tower.add(string);
  shadowy(tower);
  // 캣휠 (고양이가 안에서 달리면 바퀴가 돈다)
  const wheelBase = new THREE.Group(); wheelBase.position.set(3.35, 0, -1.6); scene.add(wheelBase);
  const WR = 1.15, WY = 1.3;
  const wheel = new THREE.Group(); wheel.position.y = WY; wheelBase.add(wheel);
  const wood = T('#e7c08a');
  for (const zz of [-0.55, 0.55]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(WR, 0.06, 10, 48), wood); ring.position.z = zz; wheel.add(ring);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, WR * 2, 0.05), wood); s.rotation.z = i * Math.PI / 6; s.position.z = zz; wheel.add(s); } }
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 1.1), T(i % 2 ? '#d9a86a' : '#e7c08a')); s.position.set(Math.cos(a) * (WR - 0.02), Math.sin(a) * (WR - 0.02), 0); s.rotation.z = a; wheel.add(s); }
  for (const zz of [-0.7, 0.7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, WY + 0.1, 0.12), T('#b98a55')); leg.position.set(0, (WY + 0.1) / 2, zz); wheelBase.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.16), T('#b98a55')); foot.position.set(0, 0.05, zz); wheelBase.add(foot); }
  shadowy(wheelBase);
  // 츄르
  const churu = new THREE.Group(); churu.position.set(0.3, 0.1, 1.85); churu.rotation.y = 0.5; churu.scale.setScalar(2); scene.add(churu);
  { const pack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.16), T('#ffffff')); churu.add(pack);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.165), T('#e0402f')); band.position.x = -0.18; churu.add(band);
    const paste = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), T('#d98a4a')); paste.scale.set(1.4, 0.5, 1); paste.position.set(0.42, 0.02, 0); churu.add(paste); }
  shadowy(churu); churu.visible = false;

  // ---- 고양이 ----
  const M = c => new THREE.MeshToonMaterial({ color: c });
  const orange = M('#f2a541'), dark = M('#cf7a2c'), white = M('#fff8ee'), pink = M('#ff9fb0'), black = new THREE.MeshBasicMaterial({ color: '#1e1a17' }), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const sph = (r, m, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
  const cat = new THREE.Group(); scene.add(cat);
  const rig = new THREE.Group(); cat.add(rig);           // 몸 전체 (점프·기울기)
  const body = new THREE.Group(); rig.add(body);
  const torso = sph(0.36, orange, 0.95, 0.85, 1.35); body.add(torso);
  const belly = sph(0.3, white, 0.8, 0.7, 1.1); belly.position.set(0, -0.08, 0.08); body.add(belly);
  // 머리
  const head = new THREE.Group(); head.position.set(0, 0.28, 0.48); body.add(head);
  head.add(sph(0.3, orange, 1.05, 0.92, 0.95));
  for (const x of [-0.07, 0, 0.07]) { const m = sph(0.03, dark, 0.7, 1.6, 0.5); m.position.set(x, 0.2, 0.18); m.rotation.x = -0.6; head.add(m); } // 이마 줄무늬
  const cheekL = sph(0.12, white, 1.1, 0.8, 0.8); cheekL.position.set(-0.08, -0.1, 0.22); head.add(cheekL);
  const cheekR = cheekL.clone(); cheekR.position.x = 0.08; head.add(cheekR);
  const nose = sph(0.035, pink, 1.2, 0.8, 0.8); nose.position.set(0, -0.03, 0.3); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: '#8a2a3a' })); mouth.position.set(0, -0.13, 0.25); mouth.visible = false; head.add(mouth);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.12, 0.05, 0.25); head.add(eye);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), black); ball.scale.set(0.9, 1.15, 0.6); eye.add(ball);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), shine); hl.position.set(0.015, 0.025, 0.03); eye.add(hl);
    eyes.push(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), orange); ear.position.set(s * 0.17, 0.25, -0.02); ear.rotation.set(-0.1, Math.PI / 4, s * -0.35); ear.castShadow = true; head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), pink); inner.position.set(s * 0.165, 0.235, 0.03); inner.rotation.copy(ear.rotation); head.add(inner);
    for (const a of [-0.12, 0.08]) { // 수염
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22), black); w.rotation.z = Math.PI / 2 + a * s; w.position.set(s * 0.22, -0.06 + a * 0.2, 0.22); head.add(w);
    }
  }
  // 다리 (어깨·엉덩이 관절에서 회전)
  const legs = [], paws = [];
  for (const [x, z, front] of [[-0.17, 0.3, 1], [0.17, 0.3, 1], [-0.17, -0.3, 0], [0.17, -0.3, 0]]) {
    const hip = new THREE.Group(); hip.position.set(x, -0.12, z); body.add(hip);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 4, 10), front ? orange : orange); leg.position.y = -0.17; leg.castShadow = true; hip.add(leg);
    const paw = sph(0.08, white, 1, 0.7, 1.2); paw.position.set(0, -0.33, 0.03); hip.add(paw); paws.push(paw);
    legs.push({ hip, front });
  }
  // 꼬리 (마디가 이어진 사슬)
  const tail = []; let parent = body;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i ? 0.1 : 0.05, i ? 0 : -0.45); parent.add(seg);
    const m = sph(0.068 - i * 0.003, i >= 5 ? dark : orange, 1, 1.7, 1); m.position.y = 0.06; seg.add(m);
    tail.push(seg); parent = seg;
  }
  // 잠잘 때 Zzz
  const zTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 48px sans-serif'; g.fillStyle = '#2f6fd0'; g.fillText('z', 14, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const zs = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true })); s.scale.setScalar(0.18 + i * 0.05); s.visible = false; scene.add(s); return s; });
  const heart = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.font = '48px sans-serif'; g.fillText('❤', 6, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.setScalar(0.25); s.visible = false; scene.add(s); return s; })();


  // ---- 시크릿 아이템 (호감도 보상): 이름표·양말·모자·나비넥타이·망토·선글라스·왕관·날개 ----
  const acc = {};
  { const red = M('#e0402f'), gold = new THREE.MeshStandardMaterial({ color: '#f5c542', metalness: 0.6, roughness: 0.3 });
    const g = new THREE.Group(); // 이름표: 빨간 목걸이 + 금색 발바닥 이름표
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 28), red); collar.rotation.x = Math.PI / 2 - 0.35; g.add(collar);
    const tagTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.fillStyle = '#f5c542'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#b8860b'; x.lineWidth = 8; x.stroke();
      x.fillStyle = '#8a4b14'; x.beginPath(); x.ellipse(64, 78, 22, 18, 0, 0, 7); x.fill();
      for (const [px, py] of [[34, 50], [52, 36], [76, 36], [94, 50]]) { x.beginPath(); x.ellipse(px, py, 9, 11, 0, 0, 7); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const tag = new THREE.Mesh(new THREE.CircleGeometry(0.11, 28), new THREE.MeshBasicMaterial({ map: tagTex })); tag.position.set(0, -0.28, 0.21); tag.rotation.x = -0.15; g.add(tag);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.012, 6, 12), gold); ring.position.set(0, -0.16, 0.2); g.add(ring);
    g.position.set(0, 0.2, 0.42); body.add(g); acc.tag = g; // 이름표: 빨간 목걸이 + 발바닥 그림 금색 이름표
    const sockMat = M('#7ec8f0'); acc.socks = { visible: false, set on(v) { paws.forEach(p => p.material = v ? sockMat : white); } };
    const hat = new THREE.Group(); // 모자: 파란 털모자 + 방울
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 20), M('#2f6fd0')); cone.position.y = 0.17; hat.add(cone);
    const rimH = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), M('#ffffff')); rimH.rotation.x = Math.PI / 2; hat.add(rimH);
    const pom = sph(0.06, M('#ffffff')); pom.position.y = 0.36; hat.add(pom);
    hat.position.set(0.02, 0.27, -0.02); hat.rotation.z = -0.25; head.add(hat); acc.hat = hat;
    const bow = new THREE.Group(); // 나비넥타이
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), M('#ff5d8f')); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.07; bow.add(w); }
    bow.add(sph(0.035, M('#d6336c'))); bow.position.set(0, 0.08, 0.66); body.add(bow); acc.bow = bow;
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.75, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshToonMaterial({ color: '#c92a2a', side: THREE.DoubleSide }));
    cape.rotation.x = Math.PI / 2 - 0.15; cape.position.set(0, 0.1, -0.05); body.add(cape); acc.cape = cape; // 망토
    const sg = new THREE.Group(); const lens = new THREE.MeshBasicMaterial({ color: '#111' });
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), lens); l.rotation.x = Math.PI / 2; l.position.x = s * 0.12; sg.add(l); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), lens); sg.add(bar);
    sg.position.set(0, 0.06, 0.3); head.add(sg); acc.glasses = sg; // 선글라스
    const crown = new THREE.Group(); // 왕관
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 20, 1, true), gold); crown.add(band);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), gold); sp.position.set(Math.cos(a) * 0.15, 0.09, Math.sin(a) * 0.15); crown.add(sp);
      const gem = sph(0.02, M(i % 2 ? '#e0402f' : '#2f6fd0')); gem.position.set(Math.cos(a) * 0.155, 0, Math.sin(a) * 0.155); crown.add(gem); }
    crown.position.set(0, 0.3, -0.02); head.add(crown); acc.crown = crown;
    const wings = new THREE.Group(); // 날개
    const wm = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffd23f', emissiveIntensity: 0.35, roughness: 0.6 });
    for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.18, 0.25, -0.05); const w = sph(0.3, wm, 1.2, 0.35, 0.7); w.position.set(s * 0.3, 0.12, 0); w.rotation.z = s * 0.5; piv.add(w); wings.add(piv); }
    body.add(wings); acc.wings = wings;
    for (const k of ['tag', 'hat', 'bow', 'cape', 'glasses', 'crown', 'wings']) acc[k].visible = false;
    shadowy(g); shadowy(hat); shadowy(crown); shadowy(wings);
  }
  let worn = '';
  function wear() {
    const it = (window.Pet && window.Pet.items()) || [], key = it.join(',');
    if (key === worn) return; worn = key;
    for (const k of ['tag', 'bow', 'cape', 'glasses', 'wings']) acc[k].visible = it.includes(k);
    acc.crown.visible = it.includes('crown'); acc.hat.visible = it.includes('hat') && !it.includes('crown'); // 왕관을 받으면 모자 대신 왕관
    acc.socks.on = it.includes('socks');
  }
  cat.scale.setScalar(1.55);

  // ---- 자세(파라미터를 목표값으로 부드럽게 옮김) ----
  const P = { bodyY: 0.5, pitch: 0, headPitch: 0, front: 0, hind: 0, tailUp: 1, eye: 1, curl: 0, crouch: 0, side: 0, mouth: 0 };
  const base0 = { bodyY: 0.5, pitch: 0, headPitch: 0, front: 0, hind: 0, tailUp: 1, eye: 1, curl: 0, crouch: 0, side: 0, mouth: 0 };
  const pose = o => Object.assign({}, base0, o);
  const POSE = {
    stand: pose({}),
    sit: pose({ bodyY: 0.55, pitch: -0.65, headPitch: 0.55, front: 0.6, hind: -1.3, tailUp: -0.2 }),
    sleep: pose({ bodyY: 0.24, headPitch: 0.35, front: -1.35, hind: 1.35, tailUp: -0.6, eye: 0.08, curl: 1 }),
    crouch: pose({ bodyY: 0.36, pitch: 0.12, headPitch: -0.2, front: -0.6, hind: 0.9, tailUp: 0.4, eye: 1.2, crouch: 1 }),
    lie: pose({ bodyY: 0.3, headPitch: 0.2, front: -0.25, hind: 0.25, tailUp: -0.4, eye: 0.55, side: 1.35 }),
    roll: pose({ bodyY: 0.36, headPitch: 0.2, front: -0.9, hind: 0.9, tailUp: 0, eye: 1 }),
    loaf: pose({ bodyY: 0.27, headPitch: 0.12, front: -1.45, hind: 1.45, tailUp: -0.5, eye: 0.55 }),
    yawn: pose({ bodyY: 0.55, pitch: -0.65, headPitch: -0.15, front: 0.6, hind: -1.3, tailUp: -0.2, eye: 0.08, mouth: 1 }),
    groom: pose({ bodyY: 0.55, pitch: -0.65, headPitch: 0.95, front: 0.6, hind: -1.3, tailUp: -0.2, eye: 0.35 }),
    purr: pose({ bodyY: 0.55, pitch: -0.65, headPitch: 0.3, front: 0.6, hind: -1.3, tailUp: 0.9, eye: 0.08 }),
    eat: pose({ bodyY: 0.42, pitch: 0.3, headPitch: 0.75, front: -0.25, hind: 0.35, tailUp: 0.9, eye: 0.45 })
  };

  let W = 360, mode = 'sit', until = 0, target = new THREE.Vector3(), jumpT = -1, spin = 0, flip = 0, phase = 0, blinkAt = 0, modeT0 = 0, rollA = 0;
  const bounds = () => ({ x: Math.min(2.4, 0.8 * (W / H)), zMin: -0.9, zMax: 1.3 });
  // 고양이가 가구를 뚫고 지나가지 않게: 가구 둘레(원)를 피해서 다닌다
  const OBST = () => [[foodBowl.position.x, foodBowl.position.z, 0.45], [waterBowl.position.x, waterBowl.position.z, 0.45],
    [tower.position.x, tower.position.z, 1.0], [wheelBase.position.x, wheelBase.position.z, 1.35], ...(churu.visible ? [[churu.position.x, churu.position.z, 0.8]] : [])];
  const CAT_R = 0.6;
  const blocked = (x, z) => OBST().some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + CAT_R);
  const pushOut = () => { for (const [ox, oz, r] of OBST()) { const dx = cat.position.x - ox, dz = cat.position.z - oz, d = Math.hypot(dx, dz), R = r + CAT_R; if (d < R && d > 1e-4) { cat.position.x = ox + dx / d * R; cat.position.z = oz + dz / d * R; } } };
  const pick = () => { const b = bounds(); for (let k = 0; k < 30; k++) { target.set((Math.random() * 2 - 1) * b.x, 0, b.zMin + Math.random() * (b.zMax - b.zMin)); if (!blocked(target.x, target.z)) return; } target.set(0, 0, 0.2); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 혼자 놀기: 앉기·걷기·뛰기·사냥놀이·잠·눕기·구르기·점프·식빵 자세·덤블링·하품·그루밍
  const MODES = [['sit', 12], ['walk', 16], ['run', 9], ['play', 9], ['sleep', 6], ['lie', 8], ['roll', 7], ['jump', 7], ['loaf', 7], ['flip', 6], ['yawn', 6], ['groom', 7]];
  const MSUM = MODES.reduce((a, m) => a + m[1], 0);
  let lastMode = '';
  function think(now) {
    let m; do { let r = Math.random() * MSUM; m = MODES.find(x => (r -= x[1]) < 0)[0]; } while (m === lastMode);
    lastMode = m; mode = m; modeT0 = now; jumpT = -1; spin = 0; flip = 0; rollA = 0;
    if (m === 'sit') until = now + rnd(3000, 5000);
    else if (m === 'walk') { pick(); until = now + 14000; }
    else if (m === 'run') { pick(); until = now + 9000; }
    else if (m === 'play') { until = now + rnd(4500, 6500); spin = Math.random() < 0.5 ? 1 : 0; }
    else if (m === 'sleep') until = now + rnd(5000, 8000);
    else if (m === 'lie') until = now + rnd(4000, 6000);
    else if (m === 'roll') until = now + 2600;
    else if (m === 'jump') until = now + 3600;
    else if (m === 'loaf') until = now + rnd(4000, 6000);
    else if (m === 'flip') until = now + 3000;
    else if (m === 'yawn') until = now + 2600;
    else if (m === 'groom') until = now + rnd(3500, 5000);
  }

  // ---- 돌보기 동작 (밥·물·놀기·간식) ----
  const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
  const wp = (o, dx, dz, dy = 0) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return V(v.x + dx, v.z + dz, dy); };
  let act = null; // { steps:[...], i, t0 }
  const CARE = {
    food: () => { kibble.visible = true; kibble.scale.setScalar(1); return [
      { m: 'goto', to: wp(foodBowl, 0, -0.95), speed: 2.2, say: '밥이다옹!' },
      { m: 'face', ang: 0 },
      { m: 'eat', dur: 5200, say: '냠냠냠 맛있다옹~', tick: t => { kibble.scale.setScalar(Math.max(0.05, 1 - t)); kibble.children.forEach((k, i) => k.visible = i / kibble.children.length > t); }, end: () => { kibble.visible = false; } },
      { m: 'pose', p: 'sit', dur: 1500, say: '잘 먹었다냥!', heart: 1 }]; },
    water: () => { water.visible = true; water.scale.set(1, 1, 1); water.position.y = 0.09; return [
      { m: 'goto', to: wp(waterBowl, 0, -0.95), speed: 0.9, say: '목말랐어옹' },
      { m: 'face', ang: 0 },
      { m: 'drink', dur: 5000, say: '할짝할짝 시원하다옹~', tick: t => { const s = Math.max(0.05, 1 - t); water.scale.y = s; water.position.y = 0.02 + 0.07 * s; }, end: () => { water.visible = false; } },
      { m: 'pose', p: 'sit', dur: 1500, say: '기분 좋다냥', heart: 1 }]; },
    play: () => { const wb = wheelBase.position, tw = tower.position; // 캣휠과 캣타워 중 하나만 무작위로
      return Math.random() < 0.5 ? [
      { m: 'goto', to: V(wb.x - 1.6, wb.z + 0.2), speed: 2.4, say: '놀아준다고? 신난다옹!' },
      { m: 'hop', to: V(wb.x - 0.1, wb.z, WY - WR + 0.08), h: 0.5, dur: 600 },
      { m: 'wheel', dur: 5200, say: '다다다다닥!', heart: 1 },
      { m: 'hop', to: V(wb.x - 1.7, wb.z + 0.5), h: 0.6, dur: 650 },
      { m: 'pose', p: 'sit', dur: 1200, say: '재밌었다냥!' }] : [
      { m: 'goto', to: V(tw.x + P1.x + 1.1, tw.z + 0.6), speed: 2.4, say: '놀아준다고? 신난다옹!' },
      { m: 'hop', to: V(tw.x + P1.x, tw.z + P1.z, P1.y), h: 0.7, dur: 700 },
      { m: 'perch', dur: 3600, say: '여기가 제일 높다옹!', heart: 1 },
      { m: 'hop', to: V(tw.x + 1.4, tw.z + 1.3), h: 0.5, dur: 900 },
      { m: 'pose', p: 'sit', dur: 1200, say: '재밌었다냥!' }]; },
    pet: () => [
      { m: 'goto', to: V(0, 0.9), speed: 1.2, say: '쓰다듬어 주는 거야옹?' },
      { m: 'face', ang: 0 },
      { m: 'pose', p: 'purr', dur: 4200, say: '골골골~ 너무 좋아옹', heart: 1 },
      { m: 'pose', p: 'sit', dur: 2200, say: null, heart: 1, gift: 1 }],
    snack: () => { churu.visible = true; churu.scale.setScalar(2); const c = churu.position; return [
      { m: 'goto', to: V(c.x, c.z - 1.2), speed: 2.6, say: '츄르다!! 츄르 좋아옹!' },
      { m: 'face', ang: 0 },
      { m: 'eat', dur: 4800, say: '츄릅츄릅 최고야옹~', heart: 1, tick: t => churu.scale.set(2 * Math.max(0.05, 1 - t * 0.9), 2, 2), end: () => { churu.visible = false; } },
      { m: 'pose', p: 'sit', dur: 1600, say: '또 주세옹!', heart: 1 }]; }
  };
  let heartOn = 0, heartAt = 0;
  function puff() { // 분홍 하트가 머리 위로 퐁퐁
    head.getWorldPosition(tmp); tmp.project(cam);
    const h = document.createElement('i'); h.className = 'puff'; h.textContent = '♥';
    h.style.left = ((tmp.x + 1) / 2 * box.clientWidth + (Math.random() * 50 - 25)) + 'px'; h.style.top = ((1 - tmp.y) / 2 * box.clientHeight - 20) + 'px';
    box.appendChild(h); setTimeout(() => h.remove(), 1300);
  }
  function startStep(now) {
    const s = act.steps[act.i]; act.t0 = now;
    if (!s) { act = null; mode = 'sit'; until = now + 2500; cat.position.y = 0; return; }
    if (s.say) say(s.say);
    if (s.gift) { const nm = window.Pet && window.Pet.lastGift(); say(nm ? `${nm} 받았다옹! 3일 동안 입을게옹!` : '고마워옹! 사랑해옹~'); }
    if (s.m === 'hop') s.from = cat.position.clone();
    heartOn = s.heart ? 1 : 0;
  }
  function startCare(kind) {
    const f = CARE[kind]; if (!f) return;
    if (act) { const s = act.steps[act.i]; s && s.end && s.end(); }
    act = { steps: f(), i: 0, t0: 0 }; mode = 'care'; jumpT = -1; spin = 0; flip = 0; rollA = 0;
    startStep(performance.now()); wake();
  }
  const turnTo = (ang, dt, r = 7) => { let da = ang - cat.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); cat.rotation.y += da * Math.min(1, dt * r); return Math.abs(da); };
  function walkTo(to, sp, dt) {
    const d = to.clone().sub(cat.position); d.y = 0;
    if (d.length() < 0.06) return true;
    const da = turnTo(Math.atan2(d.x, d.z), dt, 6);
    const mv = Math.min(d.length(), sp * dt * (da < 1.2 ? 1 : 0.3));
    cat.position.x += Math.sin(cat.rotation.y) * mv; cat.position.z += Math.cos(cat.rotation.y) * mv;
    return false;
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  let last = 0, raf = 0, box = null;

  // ---- 고양이가 말 걸기 ----
  const LINES = [
    '빨리 공부하고 놀아주세요!', '오늘 학습지 다 하면 같이 놀자옹~', '한 쪽만 더 풀어 볼까냥?', '집중! 다 끝내면 꾹꾹이 해줄게옹',
    '공부하는 모습 멋져옹!', '조금만 더 힘내! 거의 다 왔다냥', '틀려도 괜찮아, 다시 풀면 돼옹', '숙제 다 하면 츄르 주세요옹~',
    '연필 들고 시작해 볼까냥?', '오늘 계획 끝내면 같이 낮잠 자자옹', '어려운 문제는 천천히 다시 읽어 봐옹', '꾸준히 하는 게 제일 멋져냥',
    '나는 기다릴게, 공부 먼저 해옹', '다 풀면 도장 받으러 가자냥!'
  ];
  const DONE_LINES = [
    '오늘 학습지 다 끝냈다옹! 최고야!', '도장 받았네? 정말 멋져냥!', '이제 같이 놀자옹~ 꾹꾹이 해줄게', '오늘도 해냈다냥! 내일도 기대할게',
    '수고했어옹, 츄르로 축하하자!', '다 끝낸 친구는 쉬어도 돼냥', '내가 다 봤다옹, 오늘 정말 열심히 했어', '푹 쉬고 내일 또 만나자냥'
  ];
  let lastLine = -1, sayUntil = 0;
  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.setAttribute('role', 'status');
  const love = document.createElement('div'); love.className = 'love'; love.title = '호감도: 창을 새로 열 때마다 1씩 올라요';
  function say(text) {
    let line = text;
    if (!line) {
      const left = window.todayLeft | 0, total = window.todayTotal | 0;
      if (total > 0 && left === 0) { let i; do i = Math.random() * DONE_LINES.length | 0; while (i + 100 === lastLine && DONE_LINES.length > 1); lastLine = i + 100; line = DONE_LINES[i]; }
      else if (left > 0 && lastLine !== -2 && Math.random() < 0.3) { line = `오늘 남은 학습지가 ${left}개야옹. 같이 힘내자!`; lastLine = -2; }
      else { let i; do i = Math.random() * LINES.length | 0; while (i === lastLine && LINES.length > 1); lastLine = i; line = LINES[i]; }
    }
    bubble.textContent = line;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    bubble.style.display = 'block'; sayUntil = performance.now() + 3200; fitBubble();
  }
  function fitBubble(maxW) { // 말풍선 글자는 한 줄로: 자리가 모자라면 글자를 줄인다
    if (!box) return; const lim = maxW || box.clientWidth - 16; let f = 18;
    bubble.style.fontSize = f + 'px';
    while (bubble.offsetWidth > lim && f > 10) { f -= 1; bubble.style.fontSize = f + 'px'; }
  }
  function talk(now) {
    if (act) return;
    mode = 'talk'; until = now + 6500; jumpT = -1; spin = 0; flip = 0; rollA = 0; say(); sayUntil = until;
  }

  // ---- 고양이 메뉴: 밥주기·물주기·놀아주기·간식주기 (진도 확인하면 개수가 늘어남) ----
  const ITEMS = [['food', '🍚', '밥주기'], ['water', '💧', '물주기'], ['play', '🧶', '놀아주기'], ['snack', '🍡', '간식주기']];
  const menu = document.createElement('div'); menu.className = 'petmenu'; menu.setAttribute('role', 'menu'); menu.hidden = true;
  menu.innerHTML = '<p class="pm-t">무엇을 해 줄까요?</p>' + ITEMS.map(([k, ic, nm]) => `<button type="button" role="menuitem" data-pet="${k}"><span class="pm-i">${ic}</span>${nm}<b>0</b></button>`).join('')
    + '<button type="button" role="menuitem" class="pm-sec" data-pet="secret"><span class="pm-i">🎁</span><span class="pm-sl">시크릿 보상</span><b>🔒</b></button>'
    + '<p class="pm-h">학습지를 완료하면 하나씩, 점수도 1점씩 늘어요</p>';
  let menuTimer = 0;
  function openMenu() {
    const c = (window.Pet && window.Pet.counts()) || {};
    menu.querySelectorAll('button:not(.pm-sec)').forEach(b => { const n = c[b.dataset.pet] | 0; b.querySelector('b').textContent = n; b.disabled = n <= 0 || !!act; });
    const sec = (window.Pet && window.Pet.secret()) || { done: true }, sb = menu.querySelector('.pm-sec');
    sb.querySelector('.pm-sl').textContent = sec.done ? '시크릿 보상 다 모았어요' : sec.ready ? `시크릿 보상: ${sec.name}` : `다음 보상: ${sec.name} (❤${sec.need})`;
    sb.querySelector('b').textContent = sec.done ? '' : sec.ready ? 'OPEN' : '🔒 ' + ((window.Pet && window.Pet.love()) | 0) + '/' + sec.need; sb.disabled = !sec.ready || !!act;
    menu.hidden = false; clearTimeout(menuTimer); menuTimer = setTimeout(() => menu.hidden = true, 8000);
  }
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    e.stopPropagation();
    if (b.dataset.pet === 'secret') { if (window.Pet && window.Pet.claim()) { menu.hidden = true; startCare('pet'); } return; }
    if (window.Pet && window.Pet.use(b.dataset.pet)) { menu.hidden = true; startCare(b.dataset.pet); }
  });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== cv) menu.hidden = true; });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
  const hitCat = e => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    if (ray.intersectObject(cat, true).length) return true;
    head.getWorldPosition(tmp); tmp.project(cam);
    const hx = (tmp.x + 1) / 2 * r.width, hy = (1 - tmp.y) / 2 * r.height;
    return Math.hypot(e.clientX - r.left - hx, e.clientY - r.top - hy) < 46;
  };
  // 마우스: 고양이에 올리면 말하고, 누르면 메뉴. 방 밖으로 나가면 다시 혼자 논다. 터치 화면은 고양이를 누르면 메뉴, 빈 곳을 누르면 말풍선.
  let onCat = false, inRoom = false;
  const wake = () => { if (!raf && cv.isConnected) { last = 0; raf = requestAnimationFrame(frame); } };
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    inRoom = true;
    const h = hitCat(e); cv.style.cursor = h ? 'pointer' : 'default';
    if (h && !onCat) { talk(performance.now()); wake(); }
    onCat = h;
  });
  cv.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    inRoom = false; onCat = false; cv.style.cursor = 'default';
    if (mode === 'talk') until = 0;
    bubble.style.display = 'none'; sayUntil = 0;
  });
  cv.addEventListener('pointerdown', e => {
    if (hitCat(e)) { openMenu(); wake(); return; } // 고양이를 누르면 메뉴
    menu.hidden = true;
    // 터치 화면: 고양이 말고 빈 곳을 누르면 말풍선, 누를 때마다 다른 말
    if (e.pointerType !== 'mouse') { if (act) say(); else talk(performance.now()); wake(); }
  });

  function frame(now) {
    raf = 0;
    if (!cv.isConnected || document.hidden) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (mode === 'talk' && inRoom) until = Math.max(until, now + 500);
    if (!act && now > until) { think(now); }
    if (now > sayUntil && mode !== 'talk') bubble.style.display = 'none';
    let speed = 0, want = POSE.stand, runLook = false, wheelSpin = 0, eatBob = 0;
    const t = (now - modeT0) / 1000;
    if (act) {
      const s = act.steps[act.i], st = (now - act.t0);
      let done = false;
      if (s.m === 'goto') { speed = s.speed; runLook = s.speed > 1.5; done = walkTo(s.to, s.speed, dt); }
      else if (s.m === 'face') { want = POSE.stand; done = turnTo(s.ang, dt, 8) < 0.05 || st > 900; }
      else if (s.m === 'eat' || s.m === 'drink') { want = POSE.eat; const k = Math.min(1, st / s.dur); s.tick && s.tick(k); eatBob = s.m === 'eat' ? Math.sin(now / 90) * 0.12 : Math.sin(now / 160) * 0.08; done = k >= 1; if (done && s.end) s.end(); }
      else if (s.m === 'pose') { want = POSE[s.p]; done = st > s.dur; }
      else if (s.m === 'hop') { const k = Math.min(1, st / s.dur); want = POSE.crouch;
        cat.position.x = lerp(s.from.x, s.to.x, k); cat.position.z = lerp(s.from.z, s.to.z, k); cat.position.y = lerp(s.from.y, s.to.y, k) + Math.sin(k * Math.PI) * s.h;
        const d = s.to.clone().sub(s.from); if (Math.hypot(d.x, d.z) > 0.05) turnTo(Math.atan2(d.x, d.z), dt, 10); done = k >= 1; }
      else if (s.m === 'wheel') { want = POSE.stand; speed = 2.4; runLook = true; turnTo(-Math.PI / 2, dt, 10); wheelSpin = 1; done = st > s.dur; }
      else if (s.m === 'perch') { want = POSE.sit; turnTo(0.3, dt, 4); done = st > s.dur; }
      if (done) { act.i++; startStep(now); }
    }
    else if (mode === 'sit') want = POSE.sit;
    else if (mode === 'talk') { want = POSE.sit; turnTo(Math.atan2(cam.position.x - cat.position.x, cam.position.z - cat.position.z), dt, 7); }
    else if (mode === 'sleep') want = POSE.sleep;
    else if (mode === 'lie') want = POSE.lie;
    else if (mode === 'loaf') want = POSE.loaf;
    else if (mode === 'yawn') want = t < 1.9 ? POSE.yawn : POSE.sit;
    else if (mode === 'groom') want = POSE.groom;
    else if (mode === 'roll') { want = POSE.roll; const k = Math.min(1, Math.max(0, (t - 0.4) / 1.8)); rollA = k * Math.PI * 4; if (k > 0 && k < 1) { cat.position.x += Math.cos(cat.rotation.y) * dt * 0.9; cat.position.z -= Math.sin(cat.rotation.y) * dt * 0.9; } }
    else if (mode === 'jump' || mode === 'flip') {
      flip = mode === 'flip' ? 1 : 0;
      if (jumpT < 0) { want = POSE.crouch; if (t > (mode === 'flip' ? 0.7 : 0.45) && Math.random() < dt * 4) jumpT = 0; }
      else { jumpT += dt * (mode === 'flip' ? 1.15 : 1.7); if (jumpT >= 1) { jumpT = -1; modeT0 = now - (mode === 'flip' ? 0 : 0.3) * 1000; if (mode === 'flip') until = Math.min(until, now + 600); } }
    }
    else if (mode === 'walk' || mode === 'run') {
      speed = mode === 'run' ? 2.2 : 0.75; runLook = mode === 'run';
      if (walkTo(target, speed, dt)) until = 0;
    } else if (mode === 'play') {
      if (spin) { cat.rotation.y += dt * 5.5; speed = 1.6; }
      else {
        if (jumpT < 0) { want = POSE.crouch; if (Math.random() < dt * 1.2) jumpT = 0; }
        else { jumpT += dt * 1.6; if (jumpT >= 1) { jumpT = -1; cat.rotation.y += rnd(-2, 2); } }
      }
    }
    if (!act) { const b = bounds(); cat.position.x = Math.max(-b.x, Math.min(b.x, cat.position.x)); cat.position.z = Math.max(b.zMin, Math.min(b.zMax, cat.position.z)); cat.position.y = 0; pushOut(); }
    if (wheelSpin) wheel.rotation.z += dt * 4.2;
    const k = Math.min(1, dt * 5);
    for (const key in P) P[key] = lerp(P[key], want[key], k);
    phase += dt * (speed ? (runLook ? 13 : mode === 'play' ? 11 : 7) : 0);
    // 몸 배치
    const jump = jumpT >= 0 ? Math.sin(jumpT * Math.PI) : 0;
    const jh = mode === 'flip' ? 1.25 : mode === 'jump' ? 1.0 : 0.9;
    rig.position.y = P.bodyY + jump * jh + (speed ? Math.abs(Math.sin(phase)) * (runLook ? 0.08 : 0.03) : 0);
    rig.position.z = jumpT >= 0 && mode === 'play' ? jumpT * 0.6 : 0;
    rig.rotation.x = P.pitch + (jumpT >= 0 ? (flip ? -jumpT * Math.PI * 2 : -Math.cos(jumpT * Math.PI) * 0.35) : 0);
    rig.rotation.z = P.curl * 0.15 + P.side + rollA;
    body.scale.set(1, 1 - P.curl * 0.12, 1 - P.curl * 0.18);
    head.rotation.x = P.headPitch + eatBob + (mode === 'sit' ? Math.sin(now / 900) * 0.05 : 0) + (mode === 'groom' ? Math.sin(now / 160) * 0.12 : 0) + (speed ? Math.sin(phase * 2) * 0.04 : 0);
    head.rotation.y = P.curl * 0.9 + (mode === 'sit' && !act ? Math.sin(now / 1700) * 0.35 : 0) + (mode === 'groom' ? -0.35 : 0);
    const purring = act && (act.steps[act.i] || {}).p === 'purr';
    head.rotation.z = mode === 'talk' ? Math.sin(now / 500) * 0.08 + 0.1 : purring ? Math.sin(now / 300) * 0.25 : 0;
    if (acc.wings.visible) acc.wings.children.forEach((w, i) => w.rotation.y = (i ? -1 : 1) * (0.2 + Math.sin(now / 180) * 0.25));
    head.position.set(P.curl * -0.12, 0.28 - P.curl * 0.12, 0.48 - P.curl * 0.05);
    mouth.visible = P.mouth > 0.05; mouth.scale.set(1, 0.2 + P.mouth * 1.1 * (0.85 + Math.sin(now / 200) * 0.15), 0.6);
    legs.forEach((l, i) => {
      const base = l.front ? P.front : P.hind;
      const sw = speed ? Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * (runLook ? 0.9 : 0.5) : 0;
      const air = jumpT >= 0 ? (l.front ? -0.9 : 0.9) * jump : 0;
      const lick = mode === 'groom' && i === 0 ? -1.1 + Math.sin(now / 160) * 0.15 : 0;
      l.hip.rotation.x = base + sw + air + lick;
    });
    tail.forEach((s, i) => {
      const happy = act && (act.steps[act.i] || {}).m !== 'goto';
      const wag = Math.sin(now / (mode === 'play' || happy ? 120 : 380) + i * 0.6) * (mode === 'sleep' ? 0.05 : 0.22);
      s.rotation.x = i === 0 ? -0.9 * P.tailUp - 0.5 - (1 - P.tailUp) * 0.6 : (P.tailUp > 0.3 ? -0.18 : 0.12) + (i > 3 ? 0.25 * P.tailUp : 0);
      s.rotation.z = wag + P.curl * 0.35;
    });
    if (now > blinkAt) blinkAt = now + rnd(2200, 5000);
    const blink = blinkAt - now < 120 ? 0.1 : 1;
    eyes.forEach(e => e.scale.y = Math.max(0.06, P.eye * blink));
    zs.forEach((z, i) => {
      z.visible = mode === 'sleep' && P.curl > 0.6;
      const tt = ((now / 1600) + i / 3) % 1;
      z.position.set(cat.position.x + 0.3 + tt * 0.4, 0.9 + tt * 0.9, cat.position.z); z.material.opacity = 1 - tt;
    });
    heart.visible = false; wear();
    if (heartOn && box && now > heartAt) { heartAt = now + 280; puff(); }
    heart.position.set(cat.position.x, cat.position.y + rig.position.y * 1.25 + 1.1 + (heartOn ? Math.sin(now / 400) * 0.1 : 0), cat.position.z);
    renderer.render(scene, cam);
    if (box) { // 호감도: 머리 위 하트
      head.getWorldPosition(tmp); tmp.y += 0.62; tmp.project(cam);
      const lx = (tmp.x + 1) / 2 * box.clientWidth, ly = (1 - tmp.y) / 2 * box.clientHeight;
      const lv = (window.Pet && window.Pet.love()) | 0, txt = String(lv);
      if (love.dataset.v !== txt) { love.dataset.v = txt; love.innerHTML = '<small>호감도</small><span>❤ ' + txt + '</span>'; }
      const bubbleOn = bubble.style.display === 'block';
      love.style.display = bubbleOn ? 'none' : 'block';
      love.style.left = Math.max(24, Math.min(box.clientWidth - 24, lx)) + 'px'; love.style.top = Math.max(26, ly) + 'px';
      if (window.Pet && window.Pet.gained && !bubbleOn && box.clientWidth) { // 앱을 새로 열어 호감도가 오르면 +1 ❤가 떠오름
        window.Pet.gained = 0; const p = document.createElement('i'); p.className = 'plus1'; p.textContent = '+1 ❤';
        p.style.left = love.style.left; p.style.top = love.style.top; box.appendChild(p); setTimeout(() => p.remove(), 2200); }
    }
    if (bubble.style.display === 'block' && box) {
      head.getWorldPosition(tmp); const hc = tmp.clone().project(cam); tmp.y += 0.5; tmp.project(cam);
      const bw = box.clientWidth, bh = box.clientHeight, bH = bubble.offsetHeight, bW = bubble.offsetWidth;
      const hx = (hc.x + 1) / 2 * bw, hy = (1 - hc.y) / 2 * bh, ty = (1 - tmp.y) / 2 * bh;
      let cls = 'up', L = hx, Tp = ty;
      if (ty - bH < 4) {
        const gap = 62, avR = bw - hx - gap - 6, avL = hx - gap - 6, right = avR >= avL;
        fitBubble(Math.max(90, (right ? avR : avL) - 10));
        cls = right ? 'side-r' : 'side-l'; L = right ? hx + gap : hx - gap;
        Tp = Math.max(bubble.offsetHeight / 2 + 4, Math.min(bh - bubble.offsetHeight / 2 - 4, hy));
      } else { L = Math.max(bW / 2 + 4, Math.min(bw - bW / 2 - 4, hx)); }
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
    cam.fov = W / h < 1.4 ? 46 : W / h > 2.4 ? 30 : 36; cam.updateProjectionMatrix();
  }

  function mount(el) {
    box = el;
    if (cv.parentNode !== el) { el.appendChild(cv); el.appendChild(bubble); el.appendChild(menu); el.appendChild(love); }
    resize();
    if (!until && !act) { cat.position.set(0, 0, 0.3); think(performance.now()); }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { mode = 'sit'; for (const key in P) P[key] = POSE.sit[key]; renderer.render(scene, cam); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && box && cv.isConnected && !raf) { last = 0; raf = requestAnimationFrame(frame); } });
  addEventListener('resize', () => { if (box && cv.isConnected) resize(); });

  window.Room = { mount, care: k => startCare(k) };
  const el = document.getElementById('roomBox');
  if (el) mount(el);
}
