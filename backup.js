// GitHub 자동 백업. 토큰은 코드에 넣지 않고 이 기기에만 저장한다.
// 여러 기기가 같은 백업을 쓸 수 있다: 마지막으로 읽거나 쓴 백업(sha)을 기억해 두고, 그 사이 다른 기기가 바꿨으면 덮어쓰지 않고 멈춘다.
{
const CFG = 'study-replan.backup';
const B = {};
let cfg = {}, timer = null, pending = null, busy = false, seq = 0;
try { cfg = JSON.parse(localStorage.getItem(CFG) || '{}'); } catch (_) {}
B.status = cfg.last ? '마지막 백업 ' + cfg.last : (cfg.token ? '백업 준비됨' : '꺼져 있음');
B.on = () => !!(cfg.token && cfg.repo);
B.repo = () => cfg.repo || '';
B.onstatus = () => {};
B.onconflict = () => {};
B.conflict = null; // {data, sha}: 다른 기기가 바꿔 놓은 백업. 부모님이 고를 때까지 저장을 멈춘다
B.hold = B.on();   // 앱을 열고 백업을 먼저 확인할 때까지 저장을 미룬다
const setStatus = s => { B.status = s; B.onstatus(s); };
const saveCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (_) {} };
const devId = () => { if (!cfg.dev) { cfg.dev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); saveCfg(); } return cfg.dev; };
const call = (path, method, body) => fetch(`https://api.github.com/repos/${cfg.repo}/contents/${path}`, {
  method, cache: 'no-store',
  headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  body: body ? JSON.stringify(body) : undefined
});
const enc = s => { const b = new TextEncoder().encode(s); let t = ''; b.forEach(c => t += String.fromCharCode(c)); return btoa(t); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));
const stamp = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const empty = d => !d || !((d.books && d.books.length) || (d.records && d.records.length));
const get = async () => { const r = await call('backup.json', 'GET'); if (r.status === 404) return null; if (r.status !== 200) throw r.status; const j = await r.json(); return { sha: j.sha, data: JSON.parse(dec(j.content)) }; };
const adopt = g => { cfg.sha = g.sha; cfg.hrev = g.data.hrev | 0; saveCfg(); };
// 백업이 이 기기가 쓴 것이거나, 다른 기기가 앱을 열기만 해서 바뀐 것(hrev 그대로)이면 이 기기 것으로 이어서 저장해도 된다
const safe = (g, d) => g.sha === cfg.sha || (cfg.hrev != null && (g.data.hrev | 0) === cfg.hrev)
  || (g.data.rev | 0) <= (d.rev | 0) && (g.data.dev ? g.data.dev === cfg.dev : !cfg.sha);
const stop = g => { B.conflict = g; setStatus('다른 기기에서 바뀐 백업이 있어서 멈췄어요. 어느 기록을 쓸지 골라 주세요.'); B.onconflict(); };

B.setup = async (token, repo) => {
  const old = cfg;
  cfg = { dev: old.dev, token: token.trim(), repo: repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '') };
  let g;
  try { g = await get(); }
  catch (e) {
    cfg = old; saveCfg();
    throw new Error(e === 401 || e === 403 ? '토큰이 맞지 않거나 이 저장소 권한이 없어요.' : typeof e === 'number' ? '저장소를 찾을 수 없어요. 이름을 확인해 주세요.' : '인터넷 연결을 확인해 주세요.');
  }
  saveCfg(); B.hold = false; B.conflict = null; B.bad = false;
  setStatus('백업 준비됨');
  return g;
};
// 백업 저장소의 다른 파일 읽기 (알림용 공개 열쇠 vapid-public.txt)
B.read = async path => {
  if (!B.on()) return null;
  const r = await call(path, 'GET');
  return r.status === 200 ? dec((await r.json()).content) : null;
};
B.off = () => { clearTimeout(timer); pending = null; cfg = { dev: cfg.dev }; saveCfg(); B.hold = false; B.conflict = null; B.bad = false; setStatus('꺼져 있음'); };
B.empty = empty;
B.adopt = adopt;
B.ask = stop;

// 다른 기기가 바꾼 것이 있는지 확인. 이 기기에 아직 못 올린 변경이 없으면 {data}를 돌려줘 그대로 불러오게 하고, 있으면 멈추고 묻는다
B.check = async (get0, busyUI) => {
  if (!B.on() || busy || B.conflict) return null;
  try {
    const g = await get(), local = get0(), dirty = !!cfg.dirty; // 기다리는 동안 바뀌었을 수 있어 받은 뒤에 읽는다
    if (!g) return null;
    if (g.sha === cfg.sha) return empty(local) && !dirty && !empty(g.data) ? g.data : null;
    if (busyUI()) return null; // 입력 중이면 건드리지 않는다. 저장할 때 다시 걸러진다
    const first = cfg.hrev == null; // v30 이전부터 백업을 쓰던 기기
    if (!empty(local) && (dirty || first) && safe(g, local)) { adopt(g); return null; }
    if (empty(local) || (!dirty && !first)) { clearTimeout(timer); pending = null; adopt(g); return g.data; }
    stop(g); return null;
  } catch (_) { return null; }
  finally { B.hold = false; if (pending && !B.conflict) B.schedule(pending, true); }
};

async function push(data) {
  if (busy) return;
  if (empty(data) && !cfg.sha) { pending = null; return; } // 기록이 하나도 없는 기기가 남은 백업을 지우지 않게
  busy = true; pending = null;
  const at = seq;
  const put = sha => call('backup.json', 'PUT', { message: '자동 백업 ' + stamp(), content: enc(JSON.stringify(Object.assign({}, data, { dev: devId(), at: stamp() }))), sha: sha || undefined });
  try {
    let r = await put(cfg.sha);
    if (r.status === 409 || r.status === 422) {
      const g = await get();
      if (g && !safe(g, data)) { stop(g); return; }
      r = await put(g && g.sha);
    }
    if (!r.ok) throw r.status;
    cfg.sha = (await r.json()).content.sha; cfg.hrev = data.hrev | 0; cfg.last = stamp(); if (at === seq) cfg.dirty = 0; saveCfg(); B.bad = false;
    setStatus('마지막 백업 ' + cfg.last);
  } catch (e) {
    B.bad = true;
    const last = cfg.last ? ` 마지막 백업은 ${cfg.last}이에요.` : '';
    setStatus((e === 401 || e === 403 || e === 404 ? '백업 실패: GitHub 토큰이 만료됐거나 권한이 없어요. 백업을 껐다가 새 토큰으로 켜 주세요.' : '백업 실패: 인터넷 연결을 확인해 주세요. 다음에 바뀔 때 다시 시도해요.') + last);
  } finally {
    busy = false;
    if (pending && !B.conflict) push(pending);
  }
}
// 바뀔 때마다 3초 모아서 한 번 저장. soft: 앱을 열 때 저절로 바뀐 것(날짜 넘김·호감도)이라 충돌로 치지 않음
B.schedule = (data, soft) => {
  if (!B.on()) return;
  seq++; pending = data;
  if (!soft && !cfg.dirty) { cfg.dirty = 1; saveCfg(); }
  clearTimeout(timer);
  if (B.hold || B.conflict) return;
  timer = setTimeout(() => { if (pending) push(pending); }, 3000);
};
// 앱을 내릴 때 기다리지 않고 바로 저장
B.flush = () => { if (pending && B.on() && !B.hold && !B.conflict) { clearTimeout(timer); push(pending); } };
// 부모님이 고른 결과: 백업 쪽을 쓰면 그 내용을 돌려주고, 이 기기 쪽을 쓰면 덮어써서 저장
B.resolve = (useRemote, local) => {
  const g = B.conflict; if (!g) return null;
  B.conflict = null; adopt(g); setStatus('백업 준비됨');
  if (useRemote) { pending = null; cfg.dirty = 0; saveCfg(); return g.data; }
  local.hrev = Math.max(local.hrev | 0, g.data.hrev | 0) + 1;
  B.schedule(local); return null;
};
window.Backup = B;
}
