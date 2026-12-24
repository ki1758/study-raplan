{
const P = window.Plan, BK = window.Backup;
const VER = 30; // index.html의 ?v=, sw.js의 V와 같게
// 안드로이드 앱(Capacitor) 안에서 돌 때만 있는 기능
const CAP = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor : null;
const plug = n => (CAP && CAP.Plugins && CAP.Plugins[n]) || null;
const KEY = 'study-replan.v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const TITLES = { today: '오늘 학습지', prog: '진도', rec: '완료', plan: '계획', form: '계획', book: '문제집' };

let S = { books: [], records: [] }, storeOk = true, view = 'today', editId = null, bookId = null, selDate = null, delId = null, calYM = null, recSel = new Set(), recAsk = false, today = P.today();

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = JSON.parse(raw); } catch (e) { storeOk = false; }
  if (!Array.isArray(S.books)) S.books = [];
  if (!Array.isArray(S.records)) S.records = [];

}
// 다른 창이 먼저 저장했으면(rev가 다르면) 최신 데이터를 다시 읽고 나서 바꾼다: 두 창이 서로 덮어쓰지 않게
function fresh() {
  try { const raw = localStorage.getItem(KEY); if (!raw) return; const o = JSON.parse(raw);
    if ((o.rev | 0) === (S.rev | 0)) return;
    load(); normPet(); today = P.today(); S.books.forEach(b => P.sync(b, today)); } catch (_) {}
}
function save(soft) {
  S.rev = (S.rev | 0) + 1;
  if (!soft) S.hrev = (S.hrev | 0) + 1; // 사람이 바꾼 횟수 (앱을 열기만 해서 바뀐 것은 빼고)
  try { localStorage.setItem(KEY, JSON.stringify(S)); storeOk = true; } catch (e) { storeOk = false; }
  BK.schedule(S, soft);
  notiSoon();
}
function normPet() {
  if (!S.pet || typeof S.pet !== 'object') S.pet = { food: 0, water: 0, play: 0, snack: 0, next: 0, log: {} };
  if (!S.pet.log) S.pet.log = {};
  if (!(S.pet.love >= 0)) S.pet.love = 0;
  if (!(S.pet.claimed >= 0)) S.pet.claimed = 0;
  if (!Number.isFinite(S.pet.pts)) S.pet.pts = 0; // 완료 1칸 = 1점
  if (!S.pet.plog) S.pet.plog = {};               // 점수를 준 칸
  if (!S.pet.own) S.pet.own = {};                 // 점수로 산 아이템 {종류: 1 입음 / 0 벗음}
  if (!Array.isArray(S.off)) S.off = [];          // 쉬는 날 (모든 문제집 공통). 문제집 하나만 쉬는 날은 b.skip
}
// 백업에서 되살리기: 문제집·기록뿐 아니라 점수·아이템·쉬는 날·비밀번호까지
function restore(r) { const pin = S.pin; S = Object.assign({}, r); if (!Array.isArray(S.records)) S.records = []; if (!S.pin && pin) S.pin = pin; syncAll(); }
function syncAll() { today = P.today(); normPet();
  S.books.forEach(b => P.sync(b, today)); P.archive(S, today); save(true); }
function toast(t) { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.display = 'none', Math.max(2400, t.length * 95)); }
const book = id => S.books.find(x => x.id === id);
const dlabel = s => { const d = P.parse(s); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}(${DOW[d.getDay()]})`; };
const clock = () => { const n = new Date(), h = n.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(n.getMinutes()).padStart(2, '0')}`; };
const planLast = b => { const s = P.studyDays(b.start, b.end0, b.days); return s.length ? s[s.length - 1] : b.end0; };
const nameBtn = (b, cls = 'nm') => `<button class="${cls}" data-book="${esc(b.id)}">${esc(b.name)}</button>`;

function warnBox() {
  return S.books.map(b => [b, P.warn(b, today)]).filter(x => x[1]).map(([b, w]) =>
    `<button class="alert" data-book="${esc(b.id)}">계획 확인 필요 · ${esc(b.name)}: ${w === 'over'
      ? '마감일이 지났어요. 새 마감을 정해 주세요.'
      : '하루 분량이 처음의 2배를 넘었어요. 마감을 늘릴지 정해 주세요.'}</button>`).join('');
}

const PAW = '<svg class="paw" viewBox="0 0 64 64" aria-hidden="true"><g fill="#ffb3c1" stroke="#26303a" stroke-width="2.5"><ellipse cx="12" cy="27" rx="6.5" ry="8" transform="rotate(-25 12 27)"/><ellipse cx="24" cy="14" rx="6.5" ry="8.5" transform="rotate(-8 24 14)"/><ellipse cx="40" cy="14" rx="6.5" ry="8.5" transform="rotate(8 40 14)"/><ellipse cx="52" cy="27" rx="6.5" ry="8" transform="rotate(25 52 27)"/><path d="M32 30c9 0 19 9 19 18 0 7-6 11-12 10-3-.5-5-2-7-2s-4 1.5-7 2c-6 1-12-3-12-10 0-9 10-18 19-18z"/></g><text x="32" y="50" text-anchor="middle" font-size="12" font-weight="700" fill="#26303a">완료</text></svg>';
// 오늘 공부하는 요일인데 쉬는 날로 정한 문제집
const restToday = b => !b.done && isOff(b, today) && b.days.includes(P.dow(today)) && today >= b.start && P.remaining(b) > 0 && !(P.curChunk(b, today) || {}).done;
function vToday() {
  const hasCur = b => P.curChunk(b, today) && !b.cur.zero;
  const cards = S.books.filter(b => hasCur(b) || restToday(b)), list = cards.filter(b => !restToday(b));
  const left = list.filter(b => !P.curChunk(b, today).done).length;
  window.todayLeft = left; window.todayTotal = list.length;
  $('score').innerHTML = list.length ? `완료 <b>${list.length - left} / ${list.length}</b>` : '';
  const rows = cards.map((b, i) => {
    const id = esc(b.id), no = `<span class="no">${i + 1}.</span>`;
    if (restToday(b)) {
      const nx = P.schedule(b, today)[0];
      return `<div class="q off">${no}<div class="body">${nameBtn(b)}<span class="amt">오늘은 쉬어요</span>${nx ? `<span class="small">다음 공부 ${P.md(nx.date)}(${DOW[P.dow(nx.date)]}) ${esc(P.labelR(b, nx.r))}</span>` : ''}
        <div class="acts"><button class="act on" data-off="${today}" data-ob="${id}" data-on="0" aria-label="${esc(b.name)} 쉬는 날 해제">쉬는 날 해제</button></div></div></div>`;
    }
    const c = P.curChunk(b, today);
    return `<div class="q${c.done ? ' done' : ''}">${no}
      <div class="body">${nameBtn(b)}<span class="amt"><mark>${esc(P.labelR(b, c.r))}</mark></span>
        <div class="acts">${c.done ? `<button class="act ${c.pc ? 'pok' : 'pwait'}" data-par="">${c.pc ? '부모님 확인 완료 ›' : '부모님 확인 ›'}</button>`
          : `<button class="act" data-off="${today}" data-ob="${id}" data-on="1" aria-label="${esc(b.name)} 오늘 쉬는 날로">쉬는 날</button>`}</div></div>
      <button class="chk" data-done="${id}" aria-label="${esc(b.name)} ${c.done ? '완료 취소' : '완료'}">${c.done ? `<span class="stamp">참<br>잘했어요</span>${c.pc ? '' : '<span class="undo">취소</span>'}` : PAW}</button>
    </div>`;
  }).join('');
  let note = '';
  if (!cards.length) note = S.books.length
    ? `<div class="note"><big>오늘은 쉬는 날!</big>오늘 풀 학습지가 없어요.</div>`
    : `<div class="note"><big>아직 계획이 없어요</big>풀 문제집을 하나 올리면 날마다 할 분량을 나눠 줘요.<div class="btns"><button class="btn" id="add">+ 첫 문제집 올리기</button></div></div>`;
  else if (list.length && !left) note = `<div class="note"><big>오늘 학습지 끝!</big></div>`;
  const allOff = cards.length > 1 && !left && cards.every(b => restToday(b) || P.curChunk(b, today).done) && cards.some(restToday);
  const wait = S.books.filter(b => !b.cheered).reduce((n, b) => n + b.chunks.filter(c => c.n && c.done && !c.pc && c.done !== today).length, 0); // 지난날 완료했는데 아직 확인 안 한 것
  return (storeOk ? '' : `<p class="alert">이 브라우저는 기록을 저장할 수 없어요. 크롬 등 다른 브라우저로 열어 주세요.</p>`) + (BK.conflict ? '<button class="alert" data-v="plan">백업 확인 필요: 다른 기기에서 바뀐 기록이 있어요 ›</button>' : '') + warnBox()
    + `<div class="tbar"><button class="pts" data-shop="1">⭐ <b>${S.pet.pts}점</b> 아이템 가게 ›</button>${allOff ? `<button class="rest on" data-off="${today}" data-on="0">모두 해제</button>` : left > 1 ? `<button class="rest" data-off="${today}" data-on="1">모두 쉬기</button>` : ''}${wait ? `<button class="rest wait" data-par="">부모님 확인 ${wait}개 ›</button>` : ''}</div>`
    + '<div class="room" id="roomBox"></div>'
    + `<div class="qlist" id="qlist">${rows}${note}</div>`;
}

function progLine(b) {
  const T = P.total(b), d = P.donePages(b), pct = Math.round(d / T * 100);
  return { T, d, pct };
}
// 계획이 늘어난 이유 중 쉬는 날로 정해서 쉰 날 수
function offNote(b, pe) {
  const n = [...new Set(b.off || [])].filter(d => d >= b.start && d <= pe && b.days.includes(P.dow(d)) && !b.chunks.some(c => c.n && c.done === d)).length;
  return n ? ` · 쉬는 날 ${n}일` : '';
}
function endLine(b) {
  const pe = P.projectedEnd(b, today), w = P.warn(b, today);
  if (w === 'over') return '<span class="late">마감 지남, 새 마감 필요</span>';
  if (!pe) return '';
  const plus = P.diff(planLast(b), pe);
  return `예상 완료일 <b>${dlabel(pe)}</b>${plus ? ` (처음 계획 ${dlabel(planLast(b))}, ${plus > 0 ? `<span class="late">+${plus}일</span>${offNote(b, pe)}` : `${-plus}일 빠름`})` : ' (계획대로)'}`;
}

function shortEnd(b) {
  const pe = P.projectedEnd(b, today), w = P.warn(b, today);
  if (w === 'over') return '<span class="late">마감 지남, 새 마감 필요</span>';
  if (!pe) return '';
  const plus = P.diff(planLast(b), pe);
  return `<span class="ln">예상 완료일 <b>${dlabel(pe)}</b></span><span class="ln">${plus > 0 ? `<span class="late">처음 계획보다 +${plus}일</span>${offNote(b, pe)}` : plus < 0 ? `처음 계획보다 ${-plus}일 빠름` : '처음 계획대로'}</span>`;
}
function todayTick(b) {
  const c = P.curChunk(b, today);
  if (!c || b.cur.zero) return '<span class="tday small">오늘 일정 없음</span>';
  return `<span class="tday${c.done ? ' ok' : ''}">오늘 <b>${esc(P.labelR(b, c.r))}</b>${c.done ? '<em class="okt">완료</em>' : ''}<button class="tick${c.done ? ' on' : ''}" data-done="${esc(b.id)}" aria-label="${esc(b.name)} 오늘 분량 ${c.done ? '완료 취소' : '완료'}"></button></span>`;
}

function vProg() {
  const on = S.books.filter(b => !b.cheered);
  return on.length ? on.map(b => {
    const p = progLine(b);
    return `<div class="box"><h3>${nameBtn(b, '')}</h3>
      <div class="bar"><i style="width:${p.pct}%"></i></div>
      <div class="meta">${b.done ? (P.parentDone(b) ? '완독! 축하 화면을 확인해 주세요.' : `<button class="pwait" data-par="${esc(b.id)}">완독! 부모님 확인 ›</button>`) : shortEnd(b)}</div></div>`;
  }).join('') : '<p class="note">공부 중인 문제집이 없어요.</p>';
}

function calMonths(from, to) {
  const out = []; let d = P.parse(from); d.setDate(1);
  const end = P.parse(to);
  while (d <= end && out.length < 24) { out.push([d.getFullYear(), d.getMonth()]); d.setMonth(d.getMonth() + 1); }
  return out;
}

const WT = [[0.5, '절반'], [1, '보통'], [1.5, '1.5배'], [2, '2배'], [3, '3배']];
const wName = w => (WT.find(x => x[0] === w) || [0, w + '배'])[1];
// 공부 요일 글: "월·화(2배)·수"
const dayText = b => P.weighted(b) ? [1, 2, 3, 4, 5, 6, 0].filter(i => b.days.includes(i)).map(i => DOW[i] + ((b.wt[i] || 1) !== 1 ? `(${wName(b.wt[i])})` : '')).join('·')
  : b.days.length === 7 ? '매일' : [1, 2, 3, 4, 5, 6, 0].filter(i => b.days.includes(i)).map(i => DOW[i]).join('·');

function vBook() {
  const b = book(bookId);
  if (!b) return '<p class="note">문제집을 찾을 수 없어요.</p>';
  const p = progLine(b);
  const plan = P.schedule(b, today).filter(x => !x.done);
  const doneList = b.chunks.map((c, ci) => ({ ...c, ci })).filter(c => c.done && c.n).sort((x, y) => x.done.localeCompare(y.done) || x.r[0][0] - y.r[0][0]);
  const byDate = {};
  const put = (d, o) => (byDate[d] = byDate[d] || []).push(o);
  doneList.forEach(c => put(c.done, { kind: 'done', r: c.r, ci: c.ci, undo: c.done === today }));
  plan.forEach(x => put(x.date, { kind: 'plan', r: x.r, ci: x.ci }));
  const first = [b.start, ...doneList.map(c => c.done)].sort()[0];
  const last = [today, ...plan.map(x => x.date)].sort().pop();
  if (!selDate || selDate < first || selDate > last) selDate = byDate[today] ? today : (plan[0] ? plan[0].date : today);
  const short = r => r.length ? (r[0][0] === r[r.length - 1][1] ? String(r[0][0]) : r[0][0] + '~' + r[r.length - 1][1]) : '';

  const months = calMonths(first, last);
  const selYM = selDate.slice(0, 7);
  let mi = months.findIndex(([y, m]) => `${y}-${String(m + 1).padStart(2, '0')}` === (calYM || selYM));
  if (mi < 0) mi = Math.max(0, months.findIndex(([y, m]) => `${y}-${String(m + 1).padStart(2, '0')}` === selYM));
  const ymOf = i => `${months[i][0]}-${String(months[i][1] + 1).padStart(2, '0')}`;
  const cal = [months[mi]].map(([y, m]) => {
    const lead = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
    let cells = '<span></span>'.repeat(lead);
    for (let d = 1; d <= n; d++) {
      const ds = P.fmt(new Date(y, m, d)), it = byDate[ds] || [];
      const dn = it.filter(x => x.kind === 'done'), pl = it.find(x => x.kind === 'plan');
      const rest = isOff(b, ds);
      const txt = rest && !pl && !dn.length ? '쉼' : pl ? short(pl.r) : dn.length ? short(dn[0].r) + (dn.length > 1 ? ' 외' : '') : '';
      cells += `<div class="day${ds === today ? ' now' : ''}${dn.length && !pl ? ' ok' : ''}${pl ? ' has' : ''}${rest ? ' rest' : ''}" aria-label="${m + 1}월 ${d}일${pl ? ' 공부 있음' : dn.length ? ' 완료' : ''}"><b>${d}</b>${txt ? `<i>${txt.replace('~', '~<wbr>')}</i>` : ''}</div>`;
    }
    return `<div class="cal"><div class="calhd"><button class="btn ghost mv" ${mi > 0 ? `data-cal="${ymOf(mi - 1)}"` : 'disabled'} aria-label="이전 달">◀</button><h3>${y}년 ${m + 1}월</h3><button class="btn ghost mv" ${mi < months.length - 1 ? `data-cal="${ymOf(mi + 1)}"` : 'disabled'} aria-label="다음 달">▶</button></div><div class="grid">${DOW.map(w => `<span class="w">${w}</span>`).join('')}${cells}</div></div>`;
  }).join('');



  // 칸 순서 그대로 고정: 완료한 칸은 제자리에서 진도일자 "-" + 빨간 완료일자, 취소하면 다시 계획 날짜로
  const planAt = {}; plan.forEach(x => planAt[x.ci] = x.date);
  let all = b.chunks.map((c, ci) => ({ ...c, ci })).filter(c => c.n);
  let lead = 0; while (lead < all.length && all[lead].done && all[lead].done !== today && all[lead].pc) lead++;
  const hidden = Math.max(0, lead - 5); all = all.slice(hidden);
  const rows = (hidden ? `<tr class="past"><td></td><td></td><td colspan="2">앞에 끝낸 ${hidden}칸은 줄였어요</td></tr>` : '') + all.map(c => {
    const lab = esc(P.labelR(b, c.r));
    const pcell = c.done ? `<td class="pcol"><button class="tick ptick${c.pc ? ' on' : ''}" data-par="${esc(b.id)}" aria-label="${lab} 부모님 확인${c.pc ? '됨' : ''} (비밀번호)"></button></td>` : '<td class="pcol"><span class="tick off" aria-hidden="true"></span></td>';
    if (c.done) {
      const can = c.done === today && !c.pc;
      const pd = c.plan || c.done;
      return `<tr class="${can ? 'today' : 'past'}">${pcell}<td>${can ? `<button class="tick on" data-untick="${c.ci}" aria-label="${lab} 완료 취소"></button>` : '<span class="tick on fixed" aria-hidden="true"></span>'}</td><td><s class="was">${dlabel(pd)}</s> <b class="okd">${dlabel(c.done)} ${c.plan && c.done < c.plan ? '미리 완료 ★' : '완료'}</b></td><td><s class="was">${lab}</s></td></tr>`;
    }
    const d = planAt[c.ci];
    return `<tr class="${d === today ? 'today' : ''}">${pcell}<td><button class="tick" data-tick="${c.ci}" aria-label="${lab} 완료"></button></td><td>${d ? dlabel(d) + (d === today ? ' 오늘' : '') : '-'}</td><td>${lab}</td></tr>`;
  }).join('');
  const w = P.warn(b, today);
  const pw = b.done && !P.parentDone(b) ? '<p class="alert pnote">부모님의 진도 확인이 진행중입니다. <button class="btn" data-par="' + esc(b.id) + '">부모님 확인 열기</button></p>' : '';
  return `<h2>${esc(b.name)}</h2>${pw}${w ? `<p class="alert">${w === 'over' ? '마감일이 지났어요. 아래 계획 수정에서 새 마감을 정해 주세요.' : '하루 분량이 처음의 2배를 넘었어요. 마감을 늘릴지 정해 주세요.'}</p>` : ''}
    <div class="box">
      <div class="bar"><i style="width:${p.pct}%"></i></div>
      <dl class="kv">
        <dt>진도</dt><dd>${p.d}/${p.T}${P.unitWord(b)} (${p.pct}%)</dd>
        <dt>범위</dt><dd>${esc(P.label(b, b.from, b.to))}</dd>
        <dt>공부 요일</dt><dd>${dayText(b)}</dd>
        <dt>방식</dt><dd>${b.fixed ? '마감 고정 (' + dlabel(b.end) + '까지)' : '마감 자유'}</dd>
        <dt>시작일</dt><dd>${dlabel(b.start)}</dd>
        <dt>${b.done ? '완독일' : '예상 완료일'}</dt><dd>${b.done ? dlabel(b.done) + (P.parentDone(b) ? ' (축하 화면을 보면 완료 기록으로 옮겨져요)' : ' (부모님 확인 후 축하 화면이 나와요)') : (endLine(b).replace('예상 완료일 ', '') || '-')}</dd>
        <dt>남은 공부일</dt><dd>${plan.length}일</dd>
      </dl>
      <div class="btns"><button class="btn" data-lock="${esc(b.id)}" aria-label="계획 수정 (비밀번호)">🔒 계획 수정</button><span class="small ecount">지금까지 ${b.edits | 0}번 수정했어요</span></div>
    </div>
    <h2>달력</h2>
    <p class="small">◀ ▶로 달을 넘겨요.</p>
    ${cal}
    <h2>전체 진도표</h2>
    <p class="small"><b>확인</b> 칸을 누르면 오늘 완료로 표시되고, 오늘 누른 것은 다시 눌러 취소할 수 있어요. <b>부모 확인</b> 칸은 비밀번호가 필요해요.</p>
    ${rows ? `<div class="scroll"><table class="prog"><thead><tr><th>부모<br>확인</th><th>확인</th><th>날짜</th><th>분량</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="small">남은 일정이 없어요.</p>'}`;
}

const rk = x => x.id + '|' + x.done + '|' + x.name;
function vRec() {
  const r = [...S.records].sort((a, z) => z.done.localeCompare(a.done));
  if (!r.length) return '<p class="note"><big>아직 완료 기록이 없어요</big>문제집을 끝까지 풀면 여기에 쌓여요.</p>';
  const word = x => x.unit === 'count' ? '문제' : '쪽';
  return `<p class="small">지금까지 끝낸 문제집 <b>${r.length}권</b> · 공부한 날 모두 <b>${r.reduce((a, x) => a + x.studyDays, 0)}일</b></p>
  <div class="rec">${r.map(x => `<div class="box"><span class="stamp">완독</span><h3>${esc(x.name)}</h3>
    <dl class="kv">
      <dt>시작일</dt><dd>${dlabel(x.start)}</dd>
      <dt>완료일</dt><dd>${dlabel(x.done)}</dd>
      <dt>처음 계획 기간</dt><dd>${x.planDays}일</dd>
      <dt>실제 걸린 기간</dt><dd>${x.realDays}일${x.realDays > x.planDays ? ` <span class="late">(+${x.realDays - x.planDays})</span>` : x.realDays < x.planDays ? ` (${x.planDays - x.realDays}일 빠름)` : ''}</dd>
      <dt>실제 공부한 날</dt><dd>${x.studyDays}일</dd>
      <dt>분량</dt><dd>${x.amount}${word(x)}</dd>
    </dl><label class="rsel"><input type="checkbox" data-rsel="${esc(rk(x))}"${recSel.has(rk(x)) ? ' checked' : ''}> 삭제할 기록으로 선택</label></div>`).join('')}</div>
  ${recSel.size ? `<div class="delbar"><span>${recSel.size}개 선택${recAsk ? ' · 지우면 되돌릴 수 없어요' : ''}</span><span class="btns">${recAsk
    ? `<button class="btn red" data-recdelok="1">정말 삭제</button><button class="btn ghost" data-recclear="1">취소</button>`
    : `<button class="btn red" data-recdel="1">선택 삭제</button><button class="btn ghost" data-recclear="1">선택 해제</button>`}</span></div>` : ''}`;
}

function vPlan() {
  const list = S.books.map(b => `<div class="q"><div class="body">${nameBtn(b)}
      <span class="pinfo"><span>${esc(P.label(b, b.from, b.to))}</span><span>${dlabel(b.start)} ~ ${dlabel(b.end)}</span><span>${dayText(b)} · ${b.fixed ? '마감 고정' : '마감 자유'} · 수정 ${b.edits | 0}번</span></span>
      <span class="btns pbtn"><button class="btn ghost" data-lock="${esc(b.id)}" aria-label="${esc(b.name)} 수정 (비밀번호)">🔒 수정</button>
      ${delId === b.id ? `<button class="btn red" data-delok="${esc(b.id)}">정말 삭제</button>` : `<button class="btn ghost" data-del="${esc(b.id)}" aria-label="${esc(b.name)} 삭제 (비밀번호)">🔒 삭제</button>`}</span></div>
    </div>`).join('');
  return conflictBox() + (BK.on() && BK.bad ? `<p class="alert">${esc(BK.status)}</p>` : '') + warnBox() + `<div class="btns"><button class="btn big" id="add">+ 문제집 올리기</button></div>
    ${list || '<p class="small">아직 올린 문제집이 없어요.</p>'}
    ${offBox()}
    <details class="parent"><summary>부모님 설정 · 자동 백업${BK.on() ? ' 켜짐' : ' 꺼짐'}</summary>
    <p class="small">한 번만 설정하면 바뀔 때마다 자동으로 GitHub에 저장돼요. 기기를 바꾸거나 브라우저 기록이 지워져도 같은 설정을 넣으면 자동으로 되살아나요. 토큰은 이 기기에만 저장되고 앱 코드에는 들어가지 않아요.</p>
    <div class="box">
      <p>상태: <b id="bk-st">${esc(BK.status)}</b>${BK.on() ? ` · ${esc(BK.repo())}` : ''}</p>
      ${BK.on() ? `<div class="btns"><button class="btn ghost" id="bk-off">백업 끄기</button></div>` : `
      <label for="bk-repo">백업 저장소</label><input id="bk-repo" value="ki1758/study-raplan-backup" autocomplete="off">
      <label for="bk-tok">GitHub 토큰</label><input id="bk-tok" type="password" autocomplete="off" placeholder="github_pat_로 시작">
      <div class="err" id="bk-err" role="alert"></div>
      <div class="btns"><button class="btn" id="bk-on">자동 백업 켜기</button></div>`}
    </div>
    ${CAP ? notiBox() : pushBox()}
    <div class="box"><p><b>기록 옮기기</b></p>
      <p class="small">이 기기의 기록을 글로 복사해서 다른 기기의 이 칸에 붙여넣으면 그대로 옮겨져요. 점수와 고양이 아이템도 함께 가요.</p>
      <textarea id="mv-t" rows="3" aria-label="옮길 기록" placeholder="복사한 글을 여기에 붙여넣으세요" autocomplete="off" spellcheck="false"></textarea>
      <div class="err" id="mv-err" role="alert"></div>
      <div class="btns"><button class="btn ghost" id="mv-out">기록 복사하기</button><button class="btn ghost" id="mv-in">🔒 붙여넣은 기록 불러오기</button></div></div>
    <p class="small">버전 ${VER}${CAP ? ' · 안드로이드 앱' : ''}</p></details>`;
}
const recSum = d => `문제집 ${(d.books || []).length}권, 완료 ${(d.records || []).length}권, ${(d.pet && d.pet.pts) | 0}점`;
function conflictBox() {
  const g = BK.conflict; if (!g) return '';
  return `<div class="alert flat"><b>다른 기기에서 바뀐 백업이 있어요.</b> 덮어쓰지 않으려고 자동 백업을 멈췄어요. 어느 기록을 쓸지 골라 주세요.
    <br>백업: ${esc(recSum(g.data))}${g.data.at ? ` (${esc(g.data.at)} 저장)` : ''}<br>이 기기: ${esc(recSum(S))}
    <div class="btns"><button class="btn" data-bkuse="remote">🔒 백업 불러오기</button><button class="btn ghost" data-bkuse="local">🔒 이 기기 것으로 저장</button></div></div>`;
}
// 기록 옮기기: 압축해서 짧은 글로. 알림 주소(push)와 백업 토큰은 넣지 않는다
const pipe = async (u8, T, k) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T(k))).arrayBuffer());
async function moveOut() {
  const o = Object.assign({}, S); delete o.push;
  const raw = new TextEncoder().encode(JSON.stringify(o)), gz = window.CompressionStream ? await pipe(raw, CompressionStream, 'gzip') : null;
  let t = ''; (gz || raw).forEach(c => t += String.fromCharCode(c));
  return (gz ? 'SRZ1:' : 'SRP1:') + btoa(t);
}
async function moveIn(s) {
  const m = s.replace(/\s+/g, '').match(/SR([ZP])1:([A-Za-z0-9+/=]+)/); if (!m) return null;
  let u = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)); if (m[1] === 'Z') u = await pipe(u, DecompressionStream, 'gzip');
  const o = JSON.parse(new TextDecoder().decode(u));
  return o && Array.isArray(o.books) && o.books.every(b => b && b.id && b.name && Array.isArray(b.chunks) && Array.isArray(b.days)) ? o : null;
}

// 쉬는 날: S.off는 모든 문제집, b.skip은 그 문제집만. 계산에는 둘을 합친 b.off를 쓴다
let offDate = '', offBook = '';
const isOff = (b, d) => S.off.includes(d) || (b.skip || []).includes(d);
const offState = (d, id) => { const b = id && book(id); return b ? isOff(b, d) : S.off.includes(d); };
const offBtn = (d, id) => { const on = offState(d, id); return `<button class="btn${on ? ' ghost' : ''}" data-off="${d}" data-ob="${esc(id || '')}" data-on="${on ? 0 : 1}">${on ? '쉬는 날 해제' : '쉬는 날로 정하기'}</button>`; };
function offBox() {
  if (!offDate || offDate < today) offDate = today;
  if (offBook && !book(offBook)) offBook = '';
  const up = S.off.map(d => ({ d, id: '', n: '모든 문제집' })).concat(S.books.flatMap(b => (b.skip || []).map(d => ({ d, id: b.id, n: b.name })))).filter(x => x.d >= today).sort((x, y) => x.d.localeCompare(y.d));
  return `<h2>쉬는 날</h2><div class="box"><p class="small nomg">쉬는 날의 분량은 다음 공부 날로 넘어가요.</p>
    <label for="off-w">문제집</label><select id="off-w"><option value="">모든 문제집</option>${S.books.map(b => `<option value="${esc(b.id)}"${b.id === offBook ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
    <label for="off-d">날짜</label><div class="offrow"><input id="off-d" type="date" min="${today}" value="${offDate}"><span id="off-b">${offBtn(offDate, offBook)}</span></div>
    ${up.length ? `<ul class="offs">${up.map(x => `<li><span>${dlabel(x.d)}<small>${esc(x.n)}</small></span><button class="btn ghost" data-off="${x.d}" data-ob="${esc(x.id)}" data-on="0" aria-label="${dlabel(x.d)} ${esc(x.n)} 쉬는 날 해제">해제</button></li>`).join('')}</ul>` : ''}</div>`;
}
const setSkip = (b, d, on) => { b.skip = (b.skip || []).filter(x => x !== d); if (on) b.skip = b.skip.concat(d).sort(); };
// id가 있으면 그 문제집만, 없으면 모든 문제집
function setRest(d, id, on) {
  const one = id && book(id), all = S.off.includes(d), day = d === today ? '오늘' : dlabel(d);
  if (one) {
    if (all) { S.off = S.off.filter(x => x !== d); S.books.forEach(b => setSkip(b, d, !(d === today && (P.curChunk(b, today) || {}).done))); } // 모두 쉬는 날에서 하나만 풀기
    setSkip(one, d, on);
  } else {
    S.off = S.off.filter(x => x !== d).concat(on ? d : []).sort();
    S.books.forEach(b => setSkip(b, d, false));
  }
  S.books.forEach(b => P.setOff(b, [...new Set(S.off.concat(b.skip || []))], today));
  save(); toast(`${one ? (one.name.length > 14 ? one.name.slice(0, 14) + '…' : one.name) + ': ' : ''}${day} ${on ? '쉬는 날이에요. 분량을 뒤로 옮겼어요.' : '쉬는 날을 해제했어요.'}`);
}

// 아침 '오늘 할 일' 알림 (웹 푸시). 구독 정보는 S.push에 넣어 자동 백업으로 GitHub에 올라가고,
// 백업 저장소의 GitHub 예약 작업이 정한 시각에 오늘 분량을 계산해 보낸다. 공개 열쇠는 그 저장소의 vapid-public.txt.
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function pushBox() {
  const p = S.push || {}, on = !!(p.subs && p.subs.length), hr = p.hour ?? 8;
  const hours = Array.from({ length: 17 }, (_, i) => i + 6).map(x => `<option value="${x}"${x === hr ? ' selected' : ''}>${x < 12 ? '오전' : '오후'} ${x % 12 || 12}시</option>`).join('');
  let note = '';
  if (isIOS() && !standalone()) note = '아이폰은 사파리에서 공유 버튼 → "홈 화면에 추가"를 한 뒤, 홈 화면 아이콘으로 열어야 알림을 받을 수 있어요.';
  else if (!pushOk()) note = '이 브라우저는 알림을 받을 수 없어요.';
  else if (!BK.on()) note = '알림은 자동 백업을 통해 보내요. 위에서 자동 백업을 먼저 켜 주세요.';
  return `<div class="box"><p><b>아침 '오늘 할 일' 알림</b>${on ? ' · 켜짐' : ''}</p>
    <p class="small">정한 시각에 "오늘 수학 34~37쪽"처럼 오늘 분량을 알려 줘요. 쉬는 날에는 보내지 않아요. 몇 분 늦게 올 수 있어요.</p>
    <label for="pu-h">알림 시각</label><select id="pu-h">${hours}</select>
    ${note ? `<p class="small" style="color:var(--red)">${note}</p>` : ''}
    <div class="err" id="pu-err" role="alert"></div>
    <div class="btns">${on ? '<button class="btn ghost" id="pu-test">미리보기</button><button class="btn ghost" id="pu-off">이 기기 알림 끄기</button>'
      : `<button class="btn" id="pu-on"${note ? ' disabled' : ''}>이 기기에서 알림 받기</button>`}</div></div>`;
}
// 안드로이드 앱의 아침 알림: 서버 없이 휴대폰이 직접 울린다. 앱을 안 열면 완료도 없으므로, 앞으로 30일의 분량을 미리 계산해 예약해 둔다
const NK = 'study-replan.noti';
const noti = () => { try { return Object.assign({ on: false, hour: 8 }, JSON.parse(localStorage.getItem(NK) || '{}')); } catch (_) { return { on: false, hour: 8 }; } };
const setNoti = o => { try { localStorage.setItem(NK, JSON.stringify(Object.assign(noti(), o))); } catch (_) {} };
function notiBox() {
  const n = noti(), hours = Array.from({ length: 17 }, (_, i) => i + 6).map(x => `<option value="${x}"${x === n.hour ? ' selected' : ''}>${x < 12 ? '오전' : '오후'} ${x % 12 || 12}시</option>`).join('');
  return `<div class="box"><p><b>아침 '오늘 할 일' 알림</b>${n.on ? ' · 켜짐' : ''}</p>
    <p class="small">정한 시각에 "수학 34~37쪽"처럼 오늘 분량을 알려 줘요. 인터넷이 없어도 와요. 쉬는 날에는 보내지 않고, 몇 분 늦게 올 수 있어요.</p>
    <label for="nt-h">알림 시각</label><select id="nt-h">${hours}</select>
    <div class="err" id="nt-err" role="alert"></div>
    <div class="btns">${n.on ? '<button class="btn ghost" id="nt-test">미리보기</button><button class="btn ghost" id="nt-off">알림 끄기</button>' : '<button class="btn" id="nt-on">알림 받기</button>'}</div></div>`;
}
function notiList(now) {
  const n = noti(), out = [], bs = JSON.parse(JSON.stringify(S.books)), t0 = P.today();
  for (let i = 0; i <= 30; i++) {
    const d = P.add(t0, i), at = P.parse(d); at.setHours(n.hour, 0, 0, 0);
    bs.forEach(b => P.sync(b, d));
    if (at <= now) continue;
    const l = bs.map(b => [b, P.curChunk(b, d)]).filter(([b, c]) => c && !c.done && !b.cur.zero);
    if (l.length) out.push({ id: 7000 + P.diff('2026-01-01', d) % 97, title: '오늘의 학습지가 준비됐어요', body: l.map(([b, c]) => `${b.name} ${P.labelR(b, c.r)}`).join(', '), channelId: 'today', smallIcon: 'ic_stat_paw', iconColor: '#2F6FD0', isExactNotification: false, schedule: { at, allowWhileIdle: true } });
  }
  return out;
}
let notiT = 0, notiRun = Promise.resolve();
function notiSoon() { if (!plug('LocalNotifications')) return; clearTimeout(notiT); notiT = setTimeout(notiPlan, 700); }
function notiPlan() {
  const LN = plug('LocalNotifications'); if (!LN) return Promise.resolve();
  clearTimeout(notiT); notiT = 0;
  return notiRun = notiRun.catch(() => {}).then(async () => {
    // 앱이 뒤에 있을 때, 시각은 됐는데 휴대폰이 조금 늦게 울리려는 알림은 지우지 않는다
    const due = x => { const t = document.hidden && x.schedule && x.schedule.at ? Date.now() - new Date(x.schedule.at) : -1; return t >= 0 && t < 36e5; };
    const old = (await LN.getPending()).notifications.filter(x => x.id >= 7000 && x.id < 7100 && !due(x));
    if (old.length) await LN.cancel({ notifications: old.map(x => ({ id: x.id })) });
    if (!noti().on) return;
    const l = notiList(new Date());
    if (l.length) await LN.schedule({ notifications: l });
  }).catch(e => console.error('noti', e));
}
// isExactNotification: false → '알람 및 리마인더' 설정 화면으로 튕기지 않게. 대신 몇 분 늦을 수 있다
async function notiOn() {
  const LN = plug('LocalNotifications'), hour = +$('nt-h').value;
  try {
    if ((await LN.requestPermissions()).display !== 'granted') { $('nt-err').textContent = '알림이 허용되지 않았어요. 휴대폰 설정 › 앱 › 오늘 공부 › 알림에서 켜 주세요.'; return; }
    await LN.createChannel({ id: 'today', name: '오늘 할 일', importance: 4, visibility: 1 });
    setNoti({ on: true, hour }); await notiPlan(); redraw(); toast('알림을 켰어요. 정한 시각에 와요.');
  } catch (e) { const x = $('nt-err'); if (x) x.textContent = '알림을 켜지 못했어요: ' + (e.message || e); }
}
async function swReg() { return navigator.serviceWorker.register('sw.js'); }
async function pushOn() {
  const err = $('pu-err');
  try {
    if ((await Notification.requestPermission()) !== 'granted') { err.textContent = '알림이 허용되지 않았어요. 설정에서 이 앱의 알림을 켜 주세요.'; return; }
    const reg = await swReg(); await navigator.serviceWorker.ready;
    const VAPID = ((await BK.read('vapid-public.txt')) || '').trim();
    if (!VAPID) { err.textContent = '알림 준비가 아직 안 됐어요. 백업 저장소의 알림 설정(VAPID_SEED)을 먼저 마쳐 주세요.'; return; }
    const key = Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - VAPID.length % 4) % 4)), c => c.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    fresh(); S.push = S.push || {}; S.push.hour = +$('pu-h').value;
    const j = sub.toJSON(); S.push.subs = (S.push.subs || []).filter(x => x.endpoint !== j.endpoint).concat([{ endpoint: j.endpoint, keys: j.keys, at: today }]);
    localStorage.setItem('study-replan.pushEp', j.endpoint);
    save(); render(); toast('알림을 켰어요. 내일부터 정한 시각에 와요.');
  } catch (e) { err.textContent = '알림을 켜지 못했어요: ' + (e.message || e); }
}
async function pushOff() {
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (_) {}
  const ep = localStorage.getItem('study-replan.pushEp');
  fresh(); if (S.push && S.push.subs) S.push.subs = ep ? S.push.subs.filter(x => x.endpoint !== ep) : [];
  save(); render(); toast('이 기기 알림을 껐어요.');
}
function pushText() {
  const list = S.books.filter(b => P.curChunk(b, today) && !b.cur.zero && !P.curChunk(b, today).done);
  return list.length ? list.map(b => `${b.name} ${P.labelR(b, P.curChunk(b, today).r)}`).join(', ') : '오늘 남은 분량이 없어요.';
}

function vForm() {
  const b = book(editId);
  const f = b || { name: '', unit: 'page', from: 1, to: '', units: '', starts: null, start: today, end: P.endOf(today, 30, 'd'), days: [0, 1, 2, 3, 4, 5, 6], fixed: false };
  return `<h2>${b ? '계획 수정' : '문제집 올리기'}</h2>
  <form id="form" novalidate>
    <label for="f-name">문제집 이름</label><input id="f-name" value="${esc(f.name)}" placeholder="예: 쎈 수학 4-2">
    <label for="f-unit">단위</label>
    <select id="f-unit"><option value="page">쪽</option><option value="unit">단원</option><option value="count">문제 갯수</option></select>
    <div id="f-uwrap">
      <label for="f-units">단원 수</label><input id="f-units" type="number" inputmode="numeric" min="1" value="${esc(f.units || '')}">
      <label for="f-starts">단원별 시작 쪽 (선택)</label><input id="f-starts" value="${esc(f.starts ? f.starts.join(', ') : '')}" placeholder="예: 1, 22, 45, 70 · 비우면 고르게 나눠요">
    </div>
    <div class="two">
      <div><label for="f-from">${b ? '다음에 할' : '시작'} <span class="uw">쪽</span></label><input id="f-from" type="number" inputmode="numeric" min="1" value="${esc(b ? P.firstUndonePage(b) : f.from)}"></div>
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
    <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" id="f-d${i}" ${f.days.includes(i) ? 'checked' : ''}><span>${DOW[i]}</span></label>`).join('')}</div>
    <p class="dsum" id="f-dsum" aria-live="polite"></p>
    <label>요일별 분량 비중</label>
    <p class="small nomg">많이 할 수 있는 날은 크게, 바쁜 날은 작게 골라 주세요.</p>
    <div class="wts">${[1, 2, 3, 4, 5, 6, 0].map(i => `<div id="f-wb${i}"><label for="f-w${i}">${DOW[i]}</label><select id="f-w${i}">${WT.map(([w, n]) => `<option value="${w}"${((f.wt && f.wt[i]) || 1) === w ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}</div>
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
  f.wt = {}; f.days.forEach(i => { const w = +$('f-w' + i).value; if (w !== 1) f.wt[i] = w; });
  if (!Object.keys(f.wt).length) f.wt = null;
  f.off = S.off;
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
  const b = book(editId);
  const from = P.planFrom({ start: f.start, cur: b ? b.cur : null }, today);
  const ds = P.studyDays(from, f.end, f.days).filter(d => !(b ? isOff(b, d) : S.off.includes(d))), n = ds.length;
  const R = f.to - f.from + 1;
  if (!n) { pre.textContent = '그 기간에는 공부하는 날이 없어요. 끝나는 날이나 요일을 바꿔 주세요.'; return; }
  const s = P.wsplit(R, ds.map(d => P.wOf(f, d))), rg = a => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? lo : lo + '~' + hi; };
  const lo = Math.min(...s), hi = Math.max(...s);
  const per = P.weighted(f) ? [1, 2, 3, 4, 5, 6, 0].map(i => [i, s.filter((_, k) => P.dow(ds[k]) === i)]).filter(x => x[1].length).map(([i, a]) => `<span class="nb">${DOW[i]} <b>${rg(a)}${word}</b></span>`).join(' · ') : '';
  pre.innerHTML = `공부하는 날 <b>${n}일</b>, 하루 <b>${lo === hi ? lo : lo + '~' + hi}${word}</b>, 끝나는 날 <b>${dlabel(f.end)}</b>` + (per ? `<br>${per}` : '')
    + (lo === 0 && hi > 0 ? `<br><span class="small">분량이 날보다 적어서 쉬는 날이 섞여요.</span>` : '');
}

function submit(e) {
  e.preventDefault(); fresh();
  const { f, err } = readForm();
  if (err) { $('f-err').textContent = err; return; }
  const b = book(editId);
  if (b) {
    P.edit(b, Object.assign({}, f, { next: f.from }), today); P.sync(b, today); b.edits = (b.edits | 0) + 1;
    save(); toast('수정했어요. 오늘부터 다시 나눴어요.');
    bookId = b.id; editId = null; go('book');
  } else {
    const nb = P.make(f, today); P.sync(nb, today); S.books.push(nb);
    save(); toast('계획을 만들었어요.');
    editId = null; go('plan');
  }
}

function render() {
  $('date').textContent = (() => { const d = P.parse(today); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}(${DOW[d.getDay()]})`; })();
  $('clock').textContent = clock();
  $('score').innerHTML = '';
  ['today', 'prog', 'rec', 'plan'].forEach(v => $('t-' + v).setAttribute('aria-current', view === v || (v === 'plan' && view === 'form') ? 'page' : 'false'));
  $('title').textContent = TITLES[view];
  $('main').innerHTML = { prog: vProg, rec: vRec, plan: vPlan, form: vForm, book: vBook }[view]?.() ?? vToday();
  if (view === 'form') {
    $('f-unit').value = book(editId) ? book(editId).unit : 'page';
    $('form').addEventListener('submit', submit);
    $('form').addEventListener('input', preview);
    // 고른 공부 요일을 글로 따로 보여줌 (예: 공부 요일: 월 · 수 · 금 (주 3일))
    const dsum = () => { const d = [1, 2, 3, 4, 5, 6, 0].filter(i => $('f-d' + i).checked), e = $('f-dsum');
      e.innerHTML = d.length ? `공부 요일: <b>${d.map(i => DOW[i]).join('·')}</b> (주 ${d.length}일)` : '<b class="no">공부 요일을 하나 이상 골라 주세요</b>';
      for (let i = 0; i < 7; i++) $('f-wb' + i).hidden = !d.includes(i); };
    $('form').addEventListener('change', dsum); dsum();
    $('f-n').addEventListener('input', () => { const n = parseInt($('f-n').value); if (n > 0) { $('f-end').value = P.endOf($('f-start').value || today, n, $('f-u').value); preview(); } });
    // 시작일을 바꾸면 끝나는 날도 같은 길이만큼 따라 옮김
    let st0 = $('f-start').value;
    $('f-start').addEventListener('change', () => { const v = $('f-start').value; if (!v) return;
      if (parseInt($('f-n').value) > 0) $('f-n').dispatchEvent(new Event('input')); else if (st0 && $('f-end').value >= st0) $('f-end').value = P.add(v, P.diff(st0, $('f-end').value));
      st0 = v; preview(); });
    $('f-u').addEventListener('change', () => $('f-n').dispatchEvent(new Event('input')));
    $('f-cancel').addEventListener('click', () => { const id = editId; editId = null; if (id) { bookId = id; go('book'); } else go('plan'); });
    preview();
  }
  if (view === 'today') { const r = $('roomBox'); if (r && root_Room()) Room.mount(r); sizeList(); }
  cheer();
}
const root_Room = () => !!window.Room;
function sizeList() {
  const q = $('qlist'); if (!q) return;
  if (innerWidth <= 520) { q.style.maxHeight = 'none'; return; }
  const nv = document.querySelector('nav'), nb = nv && getComputedStyle(nv).position === 'fixed' ? nv.offsetHeight : 0;
  q.style.maxHeight = Math.max(180, innerHeight - q.getBoundingClientRect().top - nb - 14) + 'px';
}
addEventListener('resize', () => { if (view === 'today') { const r = $('roomBox'); if (r && root_Room()) Room.mount(r); sizeList(); } });

// 축하 화면 테마 다섯 가지 (매번 무작위)
const THEMES = [
  { icon: '🏆', title: '완독 축하해요!', stamp: '참<br>잘했어요', msg: '끝까지 다 풀었어요!',
    bg: 'radial-gradient(circle at 50% 45%,#4b2f8f 0,#1d1442 55%,#0b0820 100%)', ray: 'rgba(255,214,90,.22)', bd: '#f5c542', card: 'linear-gradient(180deg,#fffdf5,#fff3d1)',
    g1: '#ffd23f', g2: 'rgba(138,92,246,.8)', sub: '#7a5a12', tt: 'linear-gradient(90deg,#e0402f,#ff9f1c,#ffd23f,#2f9e6a,#2f6fd0,#8a5cf6,#e0402f)',
    col: ['#e0402f', '#2f6fd0', '#ffd23f', '#2f9e6a', '#ff8fb1', '#8a5cf6', '#ff9f1c', '#22c3e6', '#ffffff'], shapes: ['rect', 'rect', 'circle', 'strip', 'star', 'heart'] },
  { icon: '👑', title: '최고예요, 왕관 받아요!', stamp: '최고', msg: '마지막 쪽까지 해냈어요!',
    bg: 'radial-gradient(circle at 50% 40%,#1f7fb0 0,#0d3c6b 55%,#06182f 100%)', ray: 'rgba(130,230,255,.2)', bd: '#59d0f0', card: 'linear-gradient(180deg,#f5fdff,#dff4fb)',
    g1: '#7fe3ff', g2: 'rgba(255,215,90,.75)', sub: '#145a78', tt: 'linear-gradient(90deg,#0e7fb8,#22c3e6,#ffd23f,#22c3e6,#0e7fb8)',
    col: ['#ffd23f', '#ffe98a', '#22c3e6', '#7fe3ff', '#ffffff', '#2f6fd0', '#f5c542'], shapes: ['star', 'star', 'circle', 'rect', 'strip'] },
  { icon: '🥇', title: '금메달 획득!', stamp: '1등', msg: '한 권을 완주했어요!',
    bg: 'radial-gradient(circle at 50% 45%,#2f9e6a 0,#145a3c 55%,#07261a 100%)', ray: 'rgba(255,236,140,.2)', bd: '#e6b422', card: 'linear-gradient(180deg,#fbfff5,#eaf7d9)',
    g1: '#ffe066', g2: 'rgba(47,158,106,.85)', sub: '#2c6a2a', tt: 'linear-gradient(90deg,#c88a00,#ffd23f,#fff2a8,#ffd23f,#c88a00)',
    col: ['#ffd23f', '#e6b422', '#2f9e6a', '#9be15d', '#ffffff', '#ff9f1c'], shapes: ['circle', 'circle', 'rect', 'star', 'strip'] },
  { icon: '🚀', title: '목표 달성!', stamp: '대단해', msg: '계획을 모두 끝냈어요!',
    bg: 'linear-gradient(180deg,#ff7e5f 0,#d6457a 45%,#3a1c5c 100%)', ray: 'rgba(255,255,255,.16)', bd: '#ff8a3d', card: 'linear-gradient(180deg,#fffaf3,#ffe6d5)',
    g1: '#ffb347', g2: 'rgba(255,80,120,.8)', sub: '#8a3b12', tt: 'linear-gradient(90deg,#ff5e3a,#ff9f1c,#ffd23f,#ff5e3a)',
    col: ['#ff5e3a', '#ff9f1c', '#ffd23f', '#ff8fb1', '#ffffff', '#8a5cf6'], shapes: ['strip', 'strip', 'rect', 'star', 'circle'] },
  { icon: '🎉', title: '파티 타임!', stamp: '멋져요', msg: '문제집 한 권을 다 끝냈어요!',
    bg: 'radial-gradient(circle at 50% 45%,#ff8fc8 0,#b84fc4 55%,#4a1a6b 100%)', ray: 'rgba(255,255,255,.2)', bd: '#ff6fae', card: 'linear-gradient(180deg,#fff7fb,#ffe3f1)',
    g1: '#ff9fd0', g2: 'rgba(120,220,255,.8)', sub: '#8a2a5c', tt: 'linear-gradient(90deg,#ff4f9a,#ff9fd0,#8a5cf6,#22c3e6,#ff4f9a)',
    col: ['#ff4f9a', '#ff9fd0', '#8a5cf6', '#22c3e6', '#ffd23f', '#ffffff', '#9be15d'], shapes: ['heart', 'heart', 'circle', 'rect', 'star', 'strip'] }
];
// 한 줄에 들어가도록 글자 크기를 줄임
function fitLine(el, max, min) {
  let f = max; el.style.fontSize = f + 'px';
  while (el.scrollWidth > el.clientWidth && f > min) el.style.fontSize = (--f) + 'px';
}

// 축하 파티: 입체로 뒤집히며 떨어지는 꽃가루 + 양쪽 아래 폭죽 대포 + 하늘에서 터지는 불꽃
function confetti(th) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('confetti'), ctx = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.display = 'block'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const COL = (th && th.col) || THEMES[0].col;
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const bits = [], sparks = [], rockets = [], timers0 = [];
  const SHAPES = (th && th.shapes) || THEMES[0].shapes;
  const piece = (x, y, vx, vy) => bits.push({ x, y, vx, vy, s: R(5, 17), shape: pick(SHAPES), c: pick(COL),
    rz: R(0, 6.3), vrz: R(-.25, .25), fl: R(0, 6.3), vfl: R(.08, .3), sw: R(0, 6.3), vsw: R(.02, .08), z: R(.6, 1.25) });
  // 위에서 쏟아지는 꽃가루
  for (let i = 0; i < 170; i++) piece(R(0, W), R(-H * .9, -20), R(-1, 1), R(1, 3));
  // 양쪽 아래 대포
  const cannon = side => { for (let i = 0; i < 70; i++) { const a = side ? R(-2.4, -1.75) : R(-1.4, -.75), v = R(11, 21); piece(side ? W + 5 : -5, H * .92, Math.cos(a) * v, Math.sin(a) * v); } };
  cannon(0); cannon(1); if (!th || !th.mini) timers0.push(setTimeout(() => { cannon(0); cannon(1); }, 900), setTimeout(() => { cannon(0); cannon(1); }, 2600));
  // 불꽃놀이
  const launch = () => rockets.push({ x: R(W * .15, W * .85), y: H + 10, vy: -R(H / 55, H / 42), ty: R(H * .12, H * .42), c: pick(COL.slice(0, 8)) });
  const timers = Array.from({ length: th && th.mini ? 0 : 22 }, (_, i) => setTimeout(() => { launch(); if (i % 3 === 0) launch(); }, i * 320 + R(0, 150)));
  const boom = r => {
    const n = 70 + (Math.random() * 40 | 0), c2 = pick(COL), ring = Math.random() < .35;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.05, .05), v = ring ? 4.2 : R(1, 5.2);
      sparks.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R(55, 85), age: 0, c: i % 3 ? r.c : c2, tw: Math.random() < .4 }); }
    for (let i = 0; i < 12; i++) piece(r.x, r.y, R(-4, 4), R(-5, 1));
  };
  const star = (sz) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? sz * .45 : sz, a = i * .628 - 1.571; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); };
  const heart = (sz) => { ctx.beginPath(); ctx.moveTo(0, sz * .35); ctx.bezierCurveTo(sz, -sz * .3, sz * .5, -sz, 0, -sz * .4); ctx.bezierCurveTo(-sz * .5, -sz, -sz, -sz * .3, 0, sz * .35); ctx.fill(); };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(v * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  const t0 = performance.now(), END = th && th.mini ? 4500 : 10000;
  cancelAnimationFrame(confetti.raf); confetti.timers && confetti.timers.forEach(clearTimeout); confetti.timers = timers.concat(timers0);
  const frame = now => {
    const el = now - t0; ctx.clearRect(0, 0, W, H);
    // 로켓
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.y += r.vy; r.vy *= .985;
      ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(r.x, r.y, 2.5, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,63,.5)'; ctx.fillRect(r.x - 1, r.y, 2, 18);
      if (r.y <= r.ty || r.vy > -1.5) { boom(r); rockets.splice(i, 1); } }
    // 불꽃 조각 (빛나게)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.px = p.x; p.py = p.y; p.vx *= .965; p.vy = p.vy * .965 + .07; p.x += p.vx; p.y += p.vy; p.age++;
      const al = 1 - p.age / p.life; if (al <= 0) { sparks.splice(i, 1); continue; }
      if (p.tw && Math.random() < .3) continue;
      ctx.globalAlpha = al; ctx.strokeStyle = p.c; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(p.px - p.vx * 2, p.py - p.vy * 2); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // 꽃가루 (앞뒤로 뒤집히는 입체 효과: 면이 돌아가며 납작해지고 뒷면은 어둡게)
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i];
      b.vx *= .985; b.vy = Math.min(b.vy * .985 + .16 * b.z, 3.2 * b.z); b.sw += b.vsw;
      b.x += b.vx + Math.sin(b.sw) * 1.1; b.y += b.vy; b.rz += b.vrz; b.fl += b.vfl;
      if (b.y > H + 30) { bits.splice(i, 1); continue; }
      const f = Math.cos(b.fl), sz = b.s * b.z;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rz); ctx.scale(1, Math.max(.08, Math.abs(f)));
      ctx.fillStyle = shade(b.c, f > 0 ? 1 : .62); ctx.globalAlpha = el > END - 1200 ? Math.max(0, (END - el) / 1200) : 1;
      if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, sz / 2, 0, 6.3); ctx.fill(); }
      else if (b.shape === 'strip') ctx.fillRect(-sz * .15, -sz, sz * .3, sz * 2);
      else if (b.shape === 'star') star(sz * .6);
      else if (b.shape === 'heart') heart(sz * .6);
      else ctx.fillRect(-sz / 2, -sz * .35, sz, sz * .7);
      ctx.restore(); }
    if (el < END && (bits.length || sparks.length || rockets.length || el < 7600)) confetti.raf = requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, W, H); cv.style.display = 'none'; }
  };
  confetti.raf = requestAnimationFrame(frame);
}

// 마지막 칸까지 완료되면: 먼저 확인 → 예: 축하+꽃가루 / 아니오: 마지막으로 누른 칸 취소
function cheer() {
  if ($('par').classList.contains('on')) return; // 확인 창을 닫을 때까지는 확인을 취소할 수 있게 기다림
  const b = S.books.find(x => x.done && !x.cheered && (!x.confirmed || P.parentDone(x)));
  if (!b) return;
  if (!b.confirmed) {
    $('ask-n').textContent = b.name;
    $('ask').classList.add('on');
    $('ask-yes').focus();
    $('ask-yes').onclick = () => { b.confirmed = true; save(); $('ask').classList.remove('on'); if (!P.parentDone(b)) { render(); confetti(Object.assign({}, THEMES[0], { mini: true })); toast('다 풀었어요! 부모님이 확인하면 큰 축하가 열려요.'); } else cheer(); };
    $('ask-no').onclick = () => {
      $('ask').classList.remove('on');
      if (b.lastTick != null && !b.chunks[b.lastTick].pc) reward(b, () => P.untick(b, b.done, b.lastTick));
      save(); render(); toast('마지막 완료를 취소했어요.' + reward.back);
    };
    return;
  }
  const rc = P.record(b);
  let ti; const lastT = +(localStorage.getItem('study-replan.theme') ?? -1);
  do ti = Math.random() * THEMES.length | 0; while (ti === lastT && THEMES.length > 1);
  try { localStorage.setItem('study-replan.theme', ti); } catch (_) {}
  const th = THEMES[ti], ch = $('cheer');
  Object.entries({ cbg: th.bg, cray: th.ray, cbd: th.bd, ccard: th.card, cg1: th.g1, cg2: th.g2, csub: th.sub, ctitle: th.tt }).forEach(([k, v]) => ch.style.setProperty('--' + k, v));
  $('cheer-i').textContent = th.icon; $('cheer-w').textContent = th.title; $('cheer-st').innerHTML = th.stamp;
  $('cheer-n').textContent = `《${b.name}》`;
  $('cheer-m').textContent = th.msg;
  $('cheer-s').textContent = `${rc.realDays}일 동안 ${rc.studyDays}일 공부, ${rc.amount}${b.unit === 'count' ? '문제' : '쪽'} 완주`;
  ch.classList.add('on');
  fitLine($('cheer-w'), 36, 18); fitLine($('cheer-n'), 24, 13); fitLine($('cheer-m'), 22, 13); fitLine($('cheer-s'), 17, 11);
  confetti(th);
  $('cheer-ok').focus();
  $('cheer-ok').onclick = () => { b.cheered = true; P.archive(S, today); save(); $('cheer').classList.remove('on'); bookId = null; go('rec'); toast('완료 기록에 담았어요.'); };
}

// 고양이 돌보기 보상: 아이가 칸을 완료할 때마다 밥→물→놀기→간식 순서로 하나씩, 완료를 취소하면 되돌림
// 시크릿 보상: 누적 호감도가 이만큼 되면 열린다. 10은 쓰다듬기, 그다음부터는 고양이 꾸미기 아이템
const SECRETS = [{ at: 10, k: '', name: '쓰다듬기' }, { at: 25, k: 'tag', name: '이름표' }, { at: 50, k: 'socks', name: '양말' }, { at: 80, k: 'hat', name: '털모자' },
  { at: 100, k: 'bow', name: '나비넥타이' }, { at: 120, k: 'glasses', name: '선글라스' }, { at: 150, k: 'cape', name: '망토' }, { at: 180, k: 'crown', name: '왕관' }, { at: 200, k: 'wings', name: '천사 날개' }];
const PETK = ['food', 'water', 'play', 'snack'], PETN = { food: '밥주기', water: '물주기', play: '놀아주기', snack: '간식주기' };
const ckey = (b, c) => b.id + ':' + JSON.stringify(c.r);
// 완료 1칸마다 돌보기 보상 1개 + 1점. 취소하면 둘 다 회수하고, 이미 써 버렸으면 -1로 남겨 다음 보상으로 갚게 한다
function reward(b, fn) {
  const before = new Set(b.chunks.filter(c => c.done && c.n).map(c => ckey(b, c)));
  fn();
  const after = new Set(b.chunks.filter(c => c.done && c.n).map(c => ckey(b, c)));
  const pet = S.pet; let got = null; reward.back = '';
  after.forEach(k => { if (!before.has(k) && !pet.log[k]) { got = PETK[pet.next % 4]; pet.next = (pet.next + 1) % 4; pet[got]++; pet.log[k] = got; if (!pet.plog[k]) { pet.pts++; pet.plog[k] = 1; } } });
  before.forEach(k => { if (!after.has(k) && pet.log[k]) { const g = pet.log[k]; pet[g]--; pet.next = (pet.next + 3) % 4; delete pet.log[k];
    const p = !!pet.plog[k]; if (p) { pet.pts--; delete pet.plog[k]; }
    reward.back = pet[g] < 0 ? ` 이미 쓴 ${PETN[g]}는 ${pet[g]}개로 남아요.${p ? ' 점수도 1점 뺐어요.' : ''}` : ` ${PETN[g]} 1개${p ? '와 1점도' : '도'} 뺐어요.`; } });
  return got;
}
// 점수 아이템 가게: 가격의 2배가 있어야 살 수 있고, 사면 가격만큼만 빠진다 (30점짜리 → 60점 필요, 30점 사용)
const SHOP = [['tag', '🏷️', '이름표', 30], ['socks', '🧦', '양말', 30], ['bow', '🎀', '나비넥타이', 40], ['hat', '🧢', '털모자', 40],
  ['glasses', '🕶️', '선글라스', 50], ['cape', '🦸', '망토', 60], ['crown', '👑', '왕관', 80], ['wings', '😇', '천사 날개', 100]];
let shopAsk = '';
function openShop() {
  $('shop-p').textContent = S.pet.pts + '점';
  $('shop-l').innerHTML = SHOP.map(([k, ic, nm, pr]) => {
    const own = k in S.pet.own, ok = S.pet.pts >= pr * 2;
    return `<li><span class="si" aria-hidden="true">${ic}</span><span class="sn"><b>${nm}</b><small>${own ? '내 아이템' : `${pr * 2}점 필요 · ${pr}점 사용`}</small></span>`
      + (own ? `<button class="btn ghost" data-wear="${k}">${S.pet.own[k] ? '벗기' : '입기'}</button>`
        : shopAsk === k && ok ? `<button class="btn red" data-buy="${k}">${pr}점 쓰기</button>`
        : `<button class="btn" data-buy="${k}"${ok ? '' : ' disabled'}>${ok ? '고르기' : `${pr * 2 - S.pet.pts}점 더`}</button>`) + '</li>';
  }).join('');
  $('shop').classList.add('on');
}
window.Pet = {
  counts: () => ({ food: S.pet.food, water: S.pet.water, play: S.pet.play, snack: S.pet.snack }),
  love: () => S.pet.love | 0,
  items: () => { const g = SECRETS.slice(0, S.pet.claimed).map(x => x.k).filter(k => { const t = k && S.pet.got && S.pet.got[k]; if (!t) return false;
    const ms = typeof t === 'number' ? t : P.parse(t).getTime(); return Date.now() - ms < 72 * 3600e3; }); // 시크릿 보상은 받은 시각부터 72시간만 입음
    return SHOP.map(x => x[0]).filter(k => g.includes(k) || S.pet.own[k]); }, // 점수로 산 것은 계속 내 것
  secret: () => { const x = SECRETS[S.pet.claimed]; return x ? { need: x.at, name: x.name, ready: S.pet.love >= x.at } : { done: true }; },
  claim: () => { fresh(); const x = SECRETS[S.pet.claimed]; if (!x || S.pet.love < x.at) return false; S.pet.claimed++; Pet.gift = x.k ? x.name : ''; if (x.k) { S.pet.got = S.pet.got || {}; S.pet.got[x.k] = Date.now(); } save(); return true; },
  lastGift: () => Pet.gift || '',
  use: k => { fresh(); if (!(S.pet[k] > 0)) return false; S.pet[k]--; save(); return true; }
};

// 계획 수정 잠금: 처음 누를 때 비밀번호 4자리를 정하고, 그다음부터는 비밀번호를 맞혀야 수정 화면으로
const pinHash = s => String([...('srp:' + s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7));
function askPin(then, why, no) {
  if (S.pin && S.pinReset && Date.now() - S.pinReset > 24 * 3600e3) { S.pin = ''; delete S.pinReset; }
  const m = $('pin'), first = !S.pin, a = $('pin-a'), b2 = $('pin-b'), err = $('pin-err');
  $('pin-t').textContent = first ? '부모님 비밀번호 만들기' : '비밀번호를 넣어 주세요';
  $('pin-s').textContent = first ? '숫자 4자리를 정해 주세요. 부모님 확인과 계획 수정·삭제에 필요해요. 아이가 모르는 숫자로 정해 주세요.' : why;
  $('pin-no').textContent = no || '취소';
  const fg = $('pin-f'), when = t => { const x = new Date(t + 24 * 3600e3); return `${x.getMonth() + 1}/${x.getDate()} ${x.getHours() < 12 ? '오전' : '오후'} ${x.getHours() % 12 || 12}:${String(x.getMinutes()).padStart(2, '0')}`; };
  const showF = () => { fg.hidden = first; fg.disabled = !!S.pinReset; fg.textContent = S.pinReset ? `${when(S.pinReset)}부터 새로 정할 수 있어요` : '비밀번호를 잊었어요'; };
  showF(); fg.onclick = () => { S.pinReset = Date.now(); save(); showF(); err.textContent = '24시간 뒤에 새로 정할 수 있어요. 그 전에 맞는 비밀번호를 넣으면 취소돼요.'; };
  $('pin-bw').hidden = !first; a.value = ''; b2.value = ''; err.textContent = '';
  m.classList.add('on'); setTimeout(() => a.focus(), 50);
  const close = () => { m.classList.remove('on'); $('pin-ok').onclick = $('pin-no').onclick = null; };
  $('pin-no').onclick = close;
  const locked = () => { const s = Math.ceil(((S.pinLock || 0) - Date.now()) / 1000); if (s > 0 && s <= 60) { err.textContent = `여러 번 틀렸어요. ${s}초 뒤에 다시 해 주세요.`; a.value = ''; return true; } return false; };
  $('pin-ok').onclick = () => {
    const v = a.value.trim();
    if (!first && locked()) return;
    if (!/^\d{4}$/.test(v)) { err.textContent = '숫자 4자리를 넣어 주세요.'; return; }
    if (first) {
      if (v !== b2.value.trim()) { err.textContent = '두 번 넣은 숫자가 달라요.'; return; }
      fresh(); S.pin = pinHash(v); save(); toast('비밀번호를 만들었어요.');
    } else if (pinHash(v) !== S.pin) { // 5번 틀리면 1분 동안 멈춤 (아이가 번호를 하나씩 넣어 보지 못하게)
      S.pinBad = (S.pinBad | 0) + 1; err.textContent = '비밀번호가 맞지 않아요.'; a.value = ''; a.focus();
      if (S.pinBad >= 5) { S.pinBad = 0; S.pinLock = Date.now() + 60e3; locked(); }
      save(true); return;
    } else if (S.pinReset || S.pinBad || S.pinLock) { delete S.pinReset; delete S.pinBad; delete S.pinLock; save(); }
    close(); then();
  };
}
// 처음 열 때 비밀번호가 없으면 먼저 정하게 한다 (아이가 먼저 정하지 않도록)
function firstPin() { if (!S.pin) askPin(() => {}, '', '나중에'); }

// 부모님 확인 창: 비밀번호를 넣어야 열린다. id가 있으면 그 문제집 전체, 없으면 확인할 것과 오늘 확인한 것
let parId = '', parAsk = '';
function parList() {
  const out = [];
  S.books.filter(b => !b.cheered && (!parId || b.id === parId)).forEach(b => b.chunks.forEach((c, ci) => { if (c.done && c.n && (parId || !c.pc || c.pc === today || c.done === today)) out.push({ b, c, ci }); }));
  return out.sort((x, y) => (x.c.pc ? 1 : 0) - (y.c.pc ? 1 : 0) || y.c.done.localeCompare(x.c.done));
}
function drawPar() {
  const l = parList(), wait = l.filter(x => !x.c.pc).length;
  $('par-s').textContent = !l.length ? '아직 아이가 완료한 분량이 없어요.' : wait ? `확인할 분량이 ${wait}개 있어요.` : '모두 확인했어요. 잘못 눌렀으면 확인 취소를 누르세요.';
  $('par-l').innerHTML = l.map(({ b, c, ci }) => `<li><span class="sn"><b>${esc(b.name)}</b><small>${esc(P.labelR(b, c.r))} · ${dlabel(c.done)} 완료</small></span><span class="pbs"><button class="btn${c.pc ? ' ghost' : ''}" data-pcb="${esc(b.id)}" data-pc="${ci}">${c.pc ? '확인 취소' : '확인'}</button>${c.pc ? '' : `<button class="btn ${parAsk === b.id + ci ? 'red' : 'ghost'}" data-pcb="${esc(b.id)}" data-pno="${ci}">${parAsk === b.id + ci ? '정말?' : '안 했어요'}</button>`}</span></li>`).join('');
  $('par-all').hidden = wait < 2;
  const ym = today.slice(0, 7), rest = S.books.filter(b => !parId || b.id === parId).map(b => [b, [...new Set(S.off.concat(b.skip || []))].filter(d => d.startsWith(ym) && d <= today && d >= b.start && b.days.includes(P.dow(d)) && !b.chunks.some(c => c.n && c.done === d)).sort()]).filter(x => x[1].length);
  $('par-r').innerHTML = rest.length ? '<b>이번 달 쉬는 날</b>' + rest.map(([b, ds]) => `<br>${esc(b.name)}: ${ds.length}일 (${ds.map(P.md).join(', ')})`).join('') : '';
}
function openPar(id) { askPin(() => { parId = id; parAsk = ''; drawPar(); $('par').classList.add('on'); }, '부모님 확인은 비밀번호가 있어야 해요.'); }
function closePar() { $('par').classList.remove('on'); const y = scrollY; render(); scrollTo(0, y); }
document.addEventListener('keydown', e => { if (e.key === 'Enter' && $('pin').classList.contains('on') && e.target.tagName !== 'BUTTON') { if (e.target === $('pin-a') && !$('pin-bw').hidden && !$('pin-b').value) $('pin-b').focus(); else $('pin-ok').click(); } if (e.key === 'Escape' && $('pin').classList.contains('on')) $('pin-no').click();
  else if (e.key === 'Escape' && $('par').classList.contains('on')) closePar(); else if (e.key === 'Escape') $('shop').classList.remove('on'); });

let unlocked = false;
const guard = (then, why) => unlocked ? then() : askPin(() => { unlocked = true; then(); }, why);
function go(v) { if (v !== 'plan' && v !== 'form') unlocked = false; view = v; delId = null; recSel.clear(); recAsk = false; render(); scrollTo(0, 0); }

async function backupOn() {
  const tok = $('bk-tok').value, repo = $('bk-repo').value;
  if (!tok.trim() || !repo.includes('/')) { $('bk-err').textContent = '저장소(아이디/이름)와 토큰을 모두 넣어 주세요.'; return; }
  $('bk-err').textContent = '확인 중…';
  try {
    const remote = await BK.setup(tok, repo);
    if (remote && !BK.empty(remote.data) && BK.empty(S)) { BK.adopt(remote); restore(remote.data); toast('백업에서 기록을 되살렸어요.'); }
    else if (remote && !BK.empty(remote.data) && JSON.stringify(remote.data.books) !== JSON.stringify(S.books)) BK.ask(remote); // 둘 다 기록이 있으면 고르게
    else { if (remote) BK.adopt(remote); BK.schedule(S); toast('자동 백업을 켰어요.'); }
    render();
  } catch (e) { $('bk-err').textContent = e.message; }
}

document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.rsel;
  if (k === undefined) return;
  if (e.target.checked) recSel.add(k); else recSel.delete(k);
  recAsk = false; const y = scrollY; render(); scrollTo(0, y);
});
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  fresh();
  const d = t.dataset;
  if (d.v) { go(d.v); return; }
  if (d.done) {
    const b = book(d.done);
    const y = scrollY;
    const cc = P.curChunk(b, today);
    if (cc.done && cc.pc) { toast('부모님이 확인한 칸이에요. 부모님 확인을 먼저 취소해 주세요.'); return; }
    const was = !!cc.done;
    const g = reward(b, () => { if (was) P.undo(b, today); else P.complete(b, today); });
    if (was) toast('완료를 취소했어요.' + reward.back); else toast(g && S.pet[g] < 1 ? `+1점! ${PETN[g]}는 전에 미리 쓴 것을 채웠어요.` : g ? `+1점! ${PETN[g]} 하나도 생겼어요.` : '오늘 분량을 완료했어요.');
    save(); render(); scrollTo(0, y); return;
  }
  if (d.book) { bookId = d.book; selDate = null; calYM = null; go('book'); return; }
  if (d.day) { selDate = d.day; calYM = null; const y = scrollY; render(); scrollTo(0, y); return; }
  if (d.cal) { calYM = d.cal; const y = scrollY; render(); scrollTo(0, y); return; }
  if (d.tick !== undefined) { const b = book(bookId), y = scrollY; const g = reward(b, () => P.tick(b, today, +d.tick)); save(); render(); scrollTo(0, y); toast(b.done ? '다 끝냈어요!' : g && S.pet[g] < 1 ? `오늘 완료! +1점, ${PETN[g]}는 전에 미리 쓴 것을 채웠어요.` : g ? `오늘 완료! +1점, ${PETN[g]} 하나가 생겼어요.` : '오늘 완료로 표시했어요.'); return; }
  if (d.untick !== undefined) { const b = book(bookId), y = scrollY; if (b.chunks[+d.untick].pc) return; reward(b, () => P.untick(b, today, +d.untick)); save(); render(); scrollTo(0, y); toast('완료를 취소했어요.' + reward.back); return; }
  if (d.par !== undefined) { openPar(d.par); return; }
  if (d.pc !== undefined) { parAsk = ''; const b = book(d.pcb), c = b && b.chunks[+d.pc]; if (c && c.done) { P.pcheck(b, +d.pc, today); save(); toast(c.pc ? '확인했어요.' : '확인을 취소했어요.'); } drawPar(); return; }
  if (d.pno !== undefined) {
    const b = book(d.pcb), c = b && b.chunks[+d.pno], k = d.pcb + d.pno;
    if (!c || !c.done || c.pc) { drawPar(); return; }
    if (parAsk !== k) { parAsk = k; drawPar(); return; }
    parAsk = ''; reward(b, () => P.reject(b, today, +d.pno)); save(); drawPar(); toast('안 한 것으로 돌리고 일정을 다시 배치했어요.' + reward.back); return;
  }
  if (d.bkuse) { const go1 = () => { const r = BK.resolve(d.bkuse === 'remote', S); if (r) { restore(r); toast('백업을 불러왔어요.'); } else toast('이 기기의 기록으로 저장해요.'); render(); }; S.pin ? askPin(go1, '백업을 고르려면 부모님 비밀번호가 있어야 해요.') : go1(); return; }
  if (t.id === 'par-all') { parAsk = ''; parList().forEach(({ b, c, ci }) => { if (!c.pc) P.pcheck(b, ci, today); }); save(); drawPar(); toast('모두 확인했어요.'); return; }
  if (t.id === 'par-x') { closePar(); return; }
  if (d.shop) { shopAsk = ''; openShop(); return; }
  if (t.id === 'shop-x') { $('shop').classList.remove('on'); render(); return; }
  if (d.buy) {
    const it = SHOP.find(x => x[0] === d.buy);
    if (!it || d.buy in S.pet.own || S.pet.pts < it[3] * 2) { openShop(); return; }
    if (shopAsk !== d.buy) { shopAsk = d.buy; openShop(); return; }
    S.pet.pts -= it[3]; S.pet.own[d.buy] = 1; shopAsk = ''; save(); openShop(); toast(`${it[2]} 아이템을 받았어요! ${it[3]}점을 썼어요.`); return;
  }
  if (d.wear) { S.pet.own[d.wear] = S.pet.own[d.wear] ? 0 : 1; save(); openShop(); return; }
  if (d.off) { const y = scrollY; setRest(d.off, d.ob, d.on === '1'); render(); scrollTo(0, y); return; }
  if (d.edit) { editId = d.edit; go('form'); return; }
  if (d.lock) { guard(() => { editId = d.lock; go('form'); }, '계획 수정은 부모님 비밀번호가 있어야 해요.'); return; }
  if (d.recdel) { askPin(() => { recAsk = true; const y = scrollY; render(); scrollTo(0, y); }, '완료 기록 삭제는 부모님 비밀번호가 있어야 해요.'); return; }
  if (d.recclear) { recSel.clear(); recAsk = false; render(); return; }
  if (d.recdelok) { const n = recSel.size; S.records = S.records.filter(x => !recSel.has(rk(x))); recSel.clear(); recAsk = false; save(); render(); toast(`완료 기록 ${n}개를 삭제했어요.`); return; }
  if (d.del) { guard(() => { delId = d.del; const y = scrollY; render(); scrollTo(0, y); }, '계획 삭제는 부모님 비밀번호가 있어야 해요.'); return; }
  if (d.delok) { S.books = S.books.filter(x => x.id !== d.delok); save(); delId = null; render(); toast('삭제했어요.'); return; }
  if (t.id === 'title') { if (view !== 'today') go('today'); return; }
  if (t.id === 'add') { editId = null; go('form'); return; } // 올리기는 비밀번호 없이, 수정·삭제만 비밀번호 (사용자 지정)
  if (t.id === 'bk-on') { backupOn(); return; }
  if (t.id === 'pu-on') { pushOn(); return; }
  if (t.id === 'pu-off') { pushOff(); return; }
  if (t.id === 'pu-test') { navigator.serviceWorker.ready.then(r => r.showNotification('오늘의 학습지가 준비됐어요', { body: pushText(), icon: 'icon-192.png', tag: 'today' })); return; }
  if (t.id === 'nt-on') { notiOn(); return; }
  if (t.id === 'nt-off') { setNoti({ on: false }); notiPlan(); redraw(); toast('알림을 껐어요.'); return; }
  if (t.id === 'nt-test') { plug('LocalNotifications').schedule({ notifications: [{ id: 7099, title: '오늘의 학습지가 준비됐어요', body: pushText(), channelId: 'today', smallIcon: 'ic_stat_paw', iconColor: '#2F6FD0', isExactNotification: false }] }).catch(e => toast('알림을 보내지 못했어요: ' + (e.message || e))); return; }
  if (t.id === 'mv-out') { moveOut().then(async s => { const x = $('mv-t'); x.value = s; try { await navigator.clipboard.writeText(s); toast('복사했어요. 다른 기기의 같은 칸에 붙여넣으세요.'); } catch (_) { x.focus(); x.select(); toast('글을 모두 선택했어요. 복사해서 옮겨 주세요.'); } }); return; }
  if (t.id === 'mv-in') {
    const bad = () => { $('mv-err').textContent = '기록 글이 아니거나 일부가 잘렸어요. 처음부터 끝까지 다시 복사해 주세요.'; };
    moveIn($('mv-t').value).then(o => { if (!o) return bad(); const f = () => { restore(o); save(); render(); toast(`기록을 불러왔어요. ${recSum(S)}`); };
      S.pin ? askPin(f, `이 기기의 기록(${recSum(S)})을 지우고 붙여넣은 기록(${recSum(o)})으로 바꿔요.`) : f(); }).catch(bad); return;
  }
  if (t.id === 'bk-off') { BK.off(); render(); toast('자동 백업을 껐어요.'); }
});
// 다른 탭에서 바뀌면 이 탭도 바로 반영
addEventListener('storage', e => { if (e.key !== KEY || view === 'form') return; load(); today = P.today(); S.books.forEach(b => P.sync(b, today)); const y = scrollY; render(); scrollTo(0, y); });
document.addEventListener('change', e => { if (e.target.id === 'off-d' && e.target.value >= today) offDate = e.target.value; else if (e.target.id === 'off-w') offBook = e.target.value; else return; $('off-b').innerHTML = offBtn(offDate, offBook); });
document.addEventListener('change', e => { if (e.target.id === 'nt-h') { setNoti({ hour: +e.target.value }); notiPlan(); if (noti().on) toast('알림 시각을 바꿨어요.'); }
  if (e.target.id === 'pu-h' && S.push) { fresh(); S.push.hour = +e.target.value; save(); toast('알림 시각을 바꿨어요.'); } });
if (!CAP && 'serviceWorker' in navigator) swReg().catch(() => {});
BK.onstatus = s => { const e = $('bk-st'); if (e) e.textContent = s; };
const busyUI = () => view === 'form' || document.querySelector('.modal.on, #cheer.on');
function redraw() { if (view === 'form') return; const y = scrollY, op = !!document.querySelector('details.parent[open]'); render(); const de = document.querySelector('details.parent'); if (de && op) de.open = true; scrollTo(0, y); }
BK.onconflict = () => { if (!busyUI()) redraw(); };

load(); normPet();
// 호감도 +1: 창(탭)을 완전히 닫았다가 새로 열 때만. 새로고침은 같은 세션이라 안 오른다
let opened = false;
try { if (!sessionStorage.getItem('study-replan.open')) { sessionStorage.setItem('study-replan.open', '1'); opened = true; } } catch (_) { opened = true; }
if (opened) { S.pet.love++; Pet.gained = 1; }
syncAll(); render();
// 백업이 켜져 있으면 먼저 확인: 다른 기기에서 바뀐 것이 있으면(또는 이 기기에 기록이 없으면) 불러온다
let lastCheck = Date.now();
async function pullIn(first) {
  lastCheck = Date.now();
  const none = BK.empty(S), r = await BK.check(() => S, busyUI);
  if (!r || !Array.isArray(r.books)) return;
  restore(r); if (first && opened && !none) { S.pet.love++; save(true); }
  render(); toast(none ? '백업에서 기록을 되살렸어요.' : '다른 기기에서 바뀐 내용을 불러왔어요.');
}
if (BK.on()) pullIn(true).catch(() => {}).then(firstPin); else firstPin();
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (_) {}
// 켜 둔 채 자정이 지나면 자동으로 다음 날로
const tick = () => { if (P.today() !== today) { syncAll(); if (view !== 'form') render(); } };
setInterval(tick, 30000);
setInterval(() => { const e = $('clock'); if (e) e.textContent = clock(); }, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (view !== 'form') unlocked = false; BK.flush(); if (notiT) notiPlan(); return; }
  tick();
  if (BK.on() && Date.now() - lastCheck > 60e3 && !busyUI()) pullIn().catch(() => {});
});
// 안드로이드 뒤로 가기: 열린 창 닫기 → 오늘 화면 → 앱 내리기
if (plug('App')) plug('App').addListener('backButton', () => {
  const on = id => $(id).classList.contains('on');
  if (on('pin')) $('pin-no').click();
  else if (on('cheer') || on('ask')) return;
  else if (on('par')) closePar();
  else if (on('shop')) $('shop-x').click();
  else if (view === 'form') $('f-cancel').click();
  else if (view !== 'today') go('today');
  else plug('App').minimizeApp();
});
}
