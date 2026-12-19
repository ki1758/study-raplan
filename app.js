{
const P = window.Plan;
const KEY = 'study-replan.v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

let S = { books: [] }, storeOk = true, view = 'today', editId = null, delId = null, today = P.today();

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = JSON.parse(raw); if (!Array.isArray(S.books)) S.books = []; }
  catch (e) { storeOk = false; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); storeOk = true; } catch (e) { storeOk = false; }
}
function syncAll() { today = P.today(); S.books.forEach(b => P.sync(b, today)); save(); }
function toast(t) { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.display = 'none', 2200); }

const active = () => S.books.filter(b => !b.done || (b.cur && b.cur.date === today));
const warns = () => S.books.map(b => [b, P.warn(b, today)]).filter(x => x[1]);

function warnBox() {
  return warns().map(([b, w]) => `<button class="alert" data-edit="${esc(b.id)}">계획 확인 필요 · ${esc(b.name)}: ${w === 'over'
    ? '마감일이 지났어요. 새 마감을 정해 주세요.'
    : '하루 분량이 처음의 2배를 넘었어요. 마감을 늘릴지 정해 주세요.'}</button>`).join('');
}

function vToday() {
  const list = S.books.filter(b => b.cur && !b.cur.zero && b.cur.date === today);
  const rows = list.map(b => {
    const c = b.cur;
    return `<div class="row${c.done ? ' done' : ''}">
      <div class="name"><b>${esc(b.name)}</b><span>${esc(P.label(b, c.a, c.b))}</span></div>
      <button class="go" data-done="${esc(b.id)}" aria-label="${esc(b.name)} ${c.done ? '완료 취소' : '완료'}">${c.done ? '완료!' : '완료'}</button>
    </div>`;
  }).join('');
  const left = list.filter(b => !b.cur.done).length;
  let empty = '';
  if (!list.length) empty = S.books.length
    ? `<div class="empty"><p class="big">오늘은 쉬는 날!</p><p>오늘 할 공부가 없어요.</p></div>`
    : `<div class="empty"><p class="big">아직 계획이 없어요</p><p>오른쪽 위 <b>계획</b>에서 문제집을 올려 주세요.</p></div>`;
  else if (!left) empty = `<div class="empty"><p class="big">오늘 공부 끝!</p><p>잘했어요. 실수로 눌렀으면 다시 누르면 취소돼요.</p></div>`;
  return (storeOk ? '' : `<p class="alert">이 브라우저는 기록을 저장할 수 없어요. 다른 브라우저(크롬 등)로 열어 주세요.</p>`) + warnBox() + rows + empty;
}

function vProg() {
  const on = S.books.filter(b => !b.done), off = S.books.filter(b => b.done);
  const card = b => {
    const T = b.to - b.from + 1, d = Math.min(T, b.pos - b.from), pct = Math.round(d / T * 100);
    const pe = P.projectedEnd(b, today), w = P.warn(b, today);
    const plus = pe ? P.diff(b.end0, pe) : null;
    const endTxt = w === 'over' ? '<span class="late">마감 지남, 새 마감 필요</span>'
      : pe ? `예상 끝나는 날 <b>${P.md(pe)}</b> (원래 ${P.md(b.end0)}${plus > 0 ? `, <span class="late">+${plus}일</span>` : plus < 0 ? `, ${plus}일` : ''})` : '';
    return `<div class="card"><h3>${esc(b.name)}</h3>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div>${d}/${T}${P.unitWord(b)} (${pct}%) · ${b.fixed ? '마감 고정' : '마감 자유'}</div>
      <div class="meta">${endTxt}</div></div>`;
  };
  return `<h2>공부 중</h2>${on.length ? on.map(card).join('') : '<p class="small">공부 중인 문제집이 없어요.</p>'}
    <h2>끝낸 문제집</h2>${off.length ? off.map(b => `<div class="card"><h3>${esc(b.name)}</h3><div class="meta">${P.md(b.start)} 시작 · <b>${P.md(b.done)}</b> 끝냄</div></div>`).join('') : '<p class="small">아직 없어요.</p>'}`;
}

function vPlan() {
  const list = S.books.map(b => `<div class="row"><div class="name"><b>${esc(b.name)}</b>
      <span class="small">${esc(P.label(b, b.from, b.to))} · ${P.md(b.start)}~${P.md(b.end)} · ${b.days.length === 7 ? '매일' : b.days.map(i => DOW[i]).join('')} · ${b.fixed ? '마감 고정' : '마감 자유'}${b.done ? ' · 끝남' : ''}</span></div>
      <button class="btn ghost" data-edit="${esc(b.id)}">수정</button>
      ${delId === b.id ? `<button class="btn red" data-delok="${esc(b.id)}">정말 삭제</button>` : `<button class="btn ghost" data-del="${esc(b.id)}" aria-label="${esc(b.name)} 삭제">삭제</button>`}
    </div>`).join('');
  return warnBox() + `<div class="btns"><button class="btn" id="add">+ 문제집 올리기</button></div>
    ${list || '<p class="small">아직 올린 문제집이 없어요.</p>'}
    <h2>백업</h2>
    <p class="small">기록은 이 기기 브라우저에만 저장돼요. 브라우저 기록을 지우면 사라지니 가끔 백업을 복사해서 카톡 나에게 보내기 등에 붙여 두세요.</p>
    <div class="btns"><button class="btn ghost" id="bk-copy">백업 복사</button></div>
    <label for="bk-in">백업 붙여넣기</label>
    <textarea id="bk-in" rows="3" placeholder="복사해 둔 백업을 여기에 붙여넣기"></textarea>
    <div class="btns"><button class="btn ghost" id="bk-load">백업으로 되돌리기</button></div>`;
}

function vForm() {
  const b = S.books.find(x => x.id === editId);
  const f = b || { name: '', unit: 'page', from: 1, to: '', units: '', starts: null, start: today, end: P.endOf(today, 30, 'd'), days: [0, 1, 2, 3, 4, 5, 6], fixed: false };
  const chk = (i) => f.days.includes(i) ? 'checked' : '';
  return `<h2>${b ? '계획 수정' : '문제집 올리기'}</h2>
  <form id="form" novalidate>
    <label for="f-name">문제집 이름</label><input id="f-name" value="${esc(f.name)}" placeholder="예: 쎈 수학 4-2" required>
    <label for="f-unit">단위</label>
    <select id="f-unit"><option value="page">쪽</option><option value="unit">단원</option><option value="count">문제 갯수</option></select>
    <div id="f-uwrap">
      <label for="f-units">단원 수</label><input id="f-units" type="number" inputmode="numeric" min="1" value="${esc(f.units || '')}">
      <label for="f-starts">단원별 시작 쪽 (선택)</label><input id="f-starts" value="${esc(f.starts ? f.starts.join(', ') : '')}" placeholder="예: 1, 22, 45, 70 — 비우면 고르게 나눠요">
    </div>
    <div class="two">
      <div><label for="f-from" id="l-from">${b ? '다음에 할' : '시작'} <span class="uw">쪽</span></label><input id="f-from" type="number" inputmode="numeric" min="1" value="${esc(b ? b.pos : f.from)}"></div>
      <div><label for="f-to">끝 <span class="uw">쪽</span></label><input id="f-to" type="number" inputmode="numeric" min="1" value="${esc(f.to)}"></div>
    </div>
    <div class="two">
      <div><label for="f-start">시작일</label><input id="f-start" type="date" value="${esc(f.start)}" ${b ? 'disabled' : ''}></div>
      <div><label for="f-end">끝나는 날</label><input id="f-end" type="date" value="${esc(f.end)}"></div>
    </div>
    <label for="f-n">기간으로 정하기</label>
    <div class="two"><input id="f-n" type="number" inputmode="numeric" min="1" placeholder="예: 30">
      <select id="f-u" aria-label="기간 단위"><option value="d">일</option><option value="w">주</option><option value="m">월</option></select></div>
    <label>공부 요일</label>
    <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" id="f-d${i}" value="${i}" ${chk(i)}><span>${DOW[i]}</span></label>`).join('')}</div>
    <label class="check"><input type="checkbox" id="f-fixed" ${f.fixed ? 'checked' : ''}>
      <span><b>마감 고정</b><br><span class="small">켜면 밀려도 끝나는 날은 그대로, 남은 날 분량이 늘어나요. 끄면 하루 분량은 그대로, 밀린 만큼 끝나는 날이 늘어나요.</span></span></label>
    <div class="preview" id="f-pre" aria-live="polite"></div>
    <div class="err" id="f-err" role="alert"></div>
    <div class="btns"><button class="btn" type="submit">${b ? '수정 저장' : '계획 만들기'}</button><button class="btn ghost" type="button" id="f-cancel">취소</button></div>
  </form>`;
}

function readForm() {
  const v = id => $(id).value.trim();
  const unit = v('f-unit');
  const f = {
    name: v('f-name'), unit, from: parseInt(v('f-from')), to: parseInt(v('f-to')),
    start: $('f-start').value, end: $('f-end').value,
    days: [0, 1, 2, 3, 4, 5, 6].filter(i => $('f-d' + i).checked), fixed: $('f-fixed').checked,
    units: unit === 'unit' ? parseInt(v('f-units')) || 0 : 0,
    starts: unit === 'unit' && v('f-starts') ? v('f-starts').split(/[,\s]+/).map(Number).filter(n => n > 0).sort((a, z) => a - z) : null
  };
  let err = '';
  if (!f.name) err = '문제집 이름을 써 주세요.';
  else if (!(f.from >= 1) || !(f.to >= f.from)) err = '쪽(번호) 범위를 확인해 주세요.';
  else if (unit === 'unit' && !(f.units >= 1)) err = '단원 수를 써 주세요.';
  else if (!f.start || !f.end || f.end < f.start) err = '끝나는 날이 시작일보다 뒤여야 해요.';
  else if (!f.days.length) err = '공부 요일을 하루 이상 골라 주세요.';
  return { f, err };
}

function preview() {
  const { f, err } = readForm();
  const word = f.unit === 'count' ? '번' : '쪽';
  document.querySelectorAll('.uw').forEach(e => e.textContent = word);
  $('f-uwrap').style.display = f.unit === 'unit' ? '' : 'none';
  const pre = $('f-pre');
  if (err) { pre.textContent = '조건을 다 채우면 하루 분량을 계산해 드려요.'; return; }
  const b = S.books.find(x => x.id === editId);
  const tmp = { start: f.start, cur: b ? b.cur : null };
  const from = P.planFrom(tmp, today);
  const n = P.studyDays(from, f.end, f.days).length;
  const R = f.to - f.from + 1;
  if (!n) { pre.textContent = '그 기간에는 공부하는 날이 없어요. 끝나는 날이나 요일을 바꿔 주세요.'; return; }
  const s = P.split(R, n), lo = Math.min(...s), hi = Math.max(...s);
  pre.innerHTML = `공부하는 날 <b>${n}일</b>, 하루 <b>${lo === hi ? lo : lo + '~' + hi}${word}</b>, 끝나는 날 <b>${P.md(f.end)}</b>`
    + (hi === 0 ? '' : lo === 0 ? `<br><span class="small">분량이 날보다 적어서 쉬는 날이 섞여요.</span>` : '');
}

function submit(e) {
  e.preventDefault();
  const { f, err } = readForm();
  if (err) { $('f-err').textContent = err; return; }
  const b = S.books.find(x => x.id === editId);
  if (b) {
    Object.assign(b, { name: f.name, unit: f.unit, to: f.to, pos: f.from, end: f.end, days: f.days, fixed: f.fixed, units: f.units, starts: f.starts });
    if (b.pos <= b.to) b.done = null;
    P.replan(b, today); P.sync(b, today);
    toast('수정했어요. 오늘부터 다시 나눴어요.');
  } else {
    const nb = P.make(f, today); P.sync(nb, today); S.books.push(nb);
    toast('계획을 만들었어요.');
  }
  save(); editId = null; go('plan');
}

function render() {
  $('date').textContent = (() => { const d = P.parse(today); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일`; })();
  ['prog', 'plan'].forEach(v => { const t = $('t-' + v); t.setAttribute('aria-current', view === v || (v === 'plan' && view === 'form') ? 'page' : 'false'); });
  $('title').firstChild.textContent = { today: '오늘 공부', prog: '진도', plan: '계획', form: '계획' }[view];
  const m = $('main');
  m.innerHTML = view === 'prog' ? vProg() : view === 'plan' ? vPlan() : view === 'form' ? vForm() : vToday();
  if (view === 'form') {
    const b = S.books.find(x => x.id === editId);
    $('f-unit').value = b ? b.unit : 'page';
    $('form').addEventListener('submit', submit);
    $('form').addEventListener('input', preview);
    $('f-n').addEventListener('input', () => { const n = parseInt($('f-n').value); if (n > 0) { $('f-end').value = P.endOf($('f-start').value || today, n, $('f-u').value); preview(); } });
    $('f-u').addEventListener('change', () => $('f-n').dispatchEvent(new Event('input')));
    $('f-cancel').addEventListener('click', () => { editId = null; go('plan'); });
    preview();
  }
  cheer();
}

function cheer() {
  const b = S.books.find(x => x.done && !x.cheered);
  if (!b) return;
  $('cheer-n').textContent = `${b.name} 문제집을 끝까지 다 풀었어요!`;
  $('cheer').classList.add('on');
  $('cheer-ok').focus();
  $('cheer-ok').onclick = () => { b.cheered = true; save(); $('cheer').classList.remove('on'); cheer(); };
}

function go(v) { view = v; delId = null; render(); scrollTo(0, 0); }

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  const id = t.dataset;
  if (t.dataset.v) { go(view === t.dataset.v || (t.dataset.v === 'plan' && view === 'form') ? 'today' : t.dataset.v); return; }
  if (id.done) {
    const b = S.books.find(x => x.id === id.done);
    if (b.cur.done) { P.undo(b, today); toast('완료를 취소했어요.'); } else P.complete(b, today);
    save(); render(); return;
  }
  if (id.edit) { editId = id.edit; go('form'); return; }
  if (id.del) { delId = id.del; render(); return; }
  if (id.delok) { S.books = S.books.filter(x => x.id !== id.delok); save(); delId = null; render(); toast('삭제했어요.'); return; }
  if (t.id === 'add') { editId = null; go('form'); return; }
  if (t.id === 'bk-copy') {
    const txt = JSON.stringify(S);
    navigator.clipboard.writeText(txt).then(() => toast('백업을 복사했어요.'), () => { $('bk-in').value = txt; $('bk-in').select(); toast('아래 칸의 글을 직접 복사해 주세요.'); });
    return;
  }
  if (t.id === 'bk-load') {
    try { const d = JSON.parse($('bk-in').value); if (!Array.isArray(d.books)) throw 0; S = d; syncAll(); render(); toast('백업으로 되돌렸어요.'); }
    catch (_) { toast('백업 글이 올바르지 않아요.'); }
  }
});
$('title').addEventListener('click', () => view !== 'today' && go('today'));
$('title').style.cursor = 'pointer';

load(); syncAll(); render();
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (_) {}
// 앱을 켜 둔 채 자정이 지나면 자동으로 다음 날로
setInterval(() => { if (P.today() !== today) { syncAll(); if (view !== 'form') render(); } }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && P.today() !== today) { syncAll(); if (view !== 'form') render(); } });
}
