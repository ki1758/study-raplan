// 계획 계산 규칙 (화면과 분리된 순수 함수). 브라우저와 node 테스트 둘 다에서 쓴다.
// 문제집은 "칸(chunk)"들로 나뉜다. 칸 = 하루 분량 {r:[[시작,끝],...], n:쪽수, done:완료한 날짜|null}.
// 아직 안 한 칸들은 순서대로 오늘부터 공부 요일에 하나씩 배치된다. 칸은 아무 순서로나 완료할 수 있다.
(function (root) {
  const P = {};

  // ---- 날짜 (항상 로컬 날짜, 'YYYY-MM-DD' 문자열) ----
  P.parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  P.fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  P.add = (s, n) => { const d = P.parse(s); d.setDate(d.getDate() + n); return P.fmt(d); };
  P.today = () => P.fmt(new Date());
  P.dow = s => P.parse(s).getDay();
  P.diff = (a, b) => Math.round((P.parse(b) - P.parse(a)) / 864e5); // b - a (일)
  P.md = s => { const d = P.parse(s); return (d.getMonth() + 1) + '/' + d.getDate(); };

  // 기간 → 끝나는 날. 일·주는 시작일 포함, 월은 달력 기준(12/19 → 1/18)
  P.endOf = (start, n, u) => {
    n = Math.max(1, n | 0);
    if (u === 'm') {
      const d = P.parse(start), day = d.getDate();
      d.setDate(1); d.setMonth(d.getMonth() + n);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (day > last) { d.setDate(last); return P.fmt(d); }
      d.setDate(day);
      return P.add(P.fmt(d), -1);
    }
    return P.add(start, (u === 'w' ? 7 * n : n) - 1);
  };

  P.studyDays = (from, to, days) => {
    const r = [];
    if (!days || !days.length || from > to) return r;
    for (let s = from; s <= to; s = P.add(s, 1)) if (days.includes(P.dow(s))) r.push(s);
    return r;
  };

  // R을 n일에 고르게 섞어 나누기 (3·3·4·3·3·4…)
  P.split = (R, n) => {
    const r = [];
    for (let i = 0; i < n; i++) r.push(Math.floor((i + 1) * R / n) - Math.floor(i * R / n));
    return r;
  };

  // 비중(ws)대로 나누기. 비중이 모두 같으면 P.split과 같은 결과
  P.wsplit = (R, ws) => {
    const W = ws.reduce((a, x) => a + x, 0), r = [], few = R > 0 && R < ws.length; let c = 0, prev = 0;
    // 분량이 날수보다 적으면(few) 첫날부터 시작해 마지막 날에 끝나게
    ws.forEach((w, i) => { c += w; const at = i === ws.length - 1 ? R : few ? Math.min(R, 1 + Math.floor((c - ws[0]) * (R - 1) / (W - ws[0]) + 1e-9)) : Math.floor(c * R / W + 1e-9); r.push(at - prev); prev = at; });
    return r;
  };
  // 요일 비중 b.wt = {요일번호: 배수}, 쉬는 날 b.off = ['YYYY-MM-DD', ...]
  P.wOf = (b, d) => (b.wt && b.wt[P.dow(d)]) || 1;
  P.weighted = b => !!b.wt && new Set(b.days.map(i => b.wt[i] || 1)).size > 1;
  P.isDay = (b, d) => b.days.includes(P.dow(d)) && !(b.off && b.off.includes(d));

  // ---- 쪽 목록 ↔ 범위 ----
  const toRanges = pages => {
    const r = [];
    pages.forEach(p => { const l = r[r.length - 1]; if (l && l[1] === p - 1) l[1] = p; else r.push([p, p]); });
    return r;
  };
  const pagesOf = r => { const o = []; r.forEach(([a, z]) => { for (let p = a; p <= z; p++) o.push(p); }); return o; };
  const mkChunk = (pages, done = null) => ({ r: toRanges(pages), n: pages.length, done });

  P.total = b => b.to - b.from + 1;
  P.undone = b => b.chunks.filter(c => !c.done);
  P.remaining = b => P.undone(b).reduce((s, c) => s + c.n, 0);
  P.donePages = b => P.total(b) - P.remaining(b);
  P.firstUndonePage = b => { let m = Infinity; P.undone(b).forEach(c => c.r.forEach(([a]) => { if (a < m) m = a; })); return m === Infinity ? b.to + 1 : m; };

  // 계획을 세울 첫 날 (오늘 칸이 이미 정해졌으면 내일)
  P.planFrom = (b, today) => {
    const f = (b.cur && b.cur.date === today) ? P.add(today, 1) : today;
    return f < b.start ? b.start : f;
  };

  // 앞당겨 끝낸 칸이 원래 차지하던 날(아직 안 지난 날)은 비워 둠 → 다른 칸의 계획 날짜가 그대로 유지됨
  P.reserved = (b, from) => new Set(b.chunks.filter(c => c.done && c.plan && c.plan > c.done && c.plan >= from).map(c => c.plan));
  const freeDays = (b, from, to) => { const r = P.reserved(b, from); return P.studyDays(from, to, b.days).filter(d => !r.has(d) && P.isDay(b, d)); };

  // 안 한 쪽들을 ws(날마다의 비중)만큼의 칸으로 다시 나눔 (끝낸 칸과 오늘 칸은 그대로). sizesOf: 쪽수 → 칸별 쪽수
  const resplit = (b, ws, skip, sizesOf) => {
    const curChunk = skip != null ? b.chunks[skip] : null;
    const keep = b.chunks.filter(c => c.done || c === curChunk);
    const pages = [];
    b.chunks.forEach(c => { if (!c.done && c !== curChunk) pages.push(...pagesOf(c.r)); });
    pages.sort((x, y) => x - y);
    const fresh = [];
    if (ws.length) { let at = 0; (sizesOf ? sizesOf(pages.length) : P.wsplit(pages.length, ws)).forEach((k, i) => { const c = mkChunk(pages.slice(at, at + k)); if (ws[i] !== 1) c.w = ws[i]; fresh.push(c); at += k; }); }
    else if (pages.length) fresh.push(mkChunk(pages));
    b.chunks = keep.concat(fresh);
    if (curChunk && b.cur) b.cur.ci = b.chunks.indexOf(curChunk);
    return pages.length;
  };

  // 남은 분량을 새 조건으로 다시 나눔. keepBase: 경고 기준(처음 하루 분량) 유지
  P.replan = (b, today, keepBase) => {
    if (b.cur && b.cur.date === today && b.chunks[b.cur.ci] && !b.chunks[b.cur.ci].done) b.cur = null;
    const ws = freeDays(b, P.planFrom(b, today), b.end).map(d => P.wOf(b, d));
    const R = resplit(b, ws, b.cur && b.cur.date === today ? b.cur.ci : null);
    if (!keepBase) {
      b.base = Math.max(1, ...P.undone(b).map(c => c.n));
      b.u = ws.length ? R / ws.reduce((a, x) => a + x, 0) : R; // 비중 1인 날의 분량
    }
    return b;
  };

  // 요일 비중이 있을 때: 밀리거나 쉬는 날이 생겨 칸이 다른 요일로 옮겨졌으면, 그 요일 비중에 맞게 다시 나눔
  P.fit = (b, today) => {
    if (!P.weighted(b) || !P.remaining(b)) return b;
    const skip = b.cur && b.cur.date === today ? b.cur.ci : null, from = P.planFrom(b, today), rsv = P.reserved(b, from);
    const rest = b.chunks.filter((c, i) => !c.done && i !== skip);
    if (!rest.length) return b;
    const next = d => { let g = 0; while ((!P.isDay(b, d) || rsv.has(d)) && g++ < 3660) d = P.add(d, 1); return d; };
    let d = next(from), same = true;
    for (const c of rest) { if ((c.w || 1) !== P.wOf(b, d)) { same = false; break; } d = next(P.add(d, 1)); }
    if (same) return b;
    if (b.fixed) return freeDays(b, from, b.end).length ? P.replan(b, today, true) : b;
    const R = rest.reduce((s, c) => s + c.n, 0), u = b.u > 0 ? b.u : R / rest.length, ws = [], sizes = [];
    let cum = 0, prev = 0; d = next(from);
    while (prev < R && ws.length < 3660) {
      const w = P.wOf(b, d); cum += w;
      const at = Math.min(R, cum * u > R - 1 + 1e-6 ? R : Math.floor(cum * u + 1e-6));
      ws.push(w); sizes.push(at - prev); prev = at; d = next(P.add(d, 1));
    }
    resplit(b, ws, skip, () => sizes);
    return b;
  };

  // 쉬는 날 목록을 바꾸고 일정을 다시 배치. 오늘이 쉬는 날이 되면 아직 안 한 오늘 분량은 뒤로 넘어감
  P.setOff = (b, off, today) => {
    P.migrate(b, today);
    const from = today < b.start ? b.start : today;
    const days = () => freeDays(b, from, b.end).join();
    const before = days(); b.off = [...off]; const after = days();
    if (b.done) return b;
    const c = P.curChunk(b, today);
    if (c && !c.done && b.off.includes(today)) b.cur = null;
    if (P.remaining(b)) {
      if (!b.fixed) P.fit(b, today);
      else if (before !== after && freeDays(b, P.planFrom(b, today), b.end).length) P.replan(b, today, true);
    }
    return P.sync(b, today);
  };

  P.make = (f, today) => {
    const b = {
      id: f.id || ('b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      name: f.name, unit: f.unit, from: f.from, to: f.to,
      units: f.units || 0, starts: f.starts || null,
      start: f.start, end: f.end, end0: f.end, days: f.days, fixed: !!f.fixed, wt: f.wt || null, off: f.off ? [...f.off] : [],
      chunks: [mkChunk(pagesOf([[f.from, f.to]]))], cur: null, done: null, cheered: false, created: today
    };
    return P.replan(b, today);
  };

  // 예전 버전 데이터(pos/seq/k/log)를 칸 방식으로 바꿈
  P.migrate = (b, today) => {
    if (b.chunks) return b;
    const chunks = (b.log || []).map(x => mkChunk(pagesOf([[x.a, x.b]]), x.date));
    const pos = b.pos || b.from, R = Math.max(0, b.to - pos + 1);
    let sizes = (b.seq || []).slice(b.k || 0).filter(x => x > 0);
    if (sizes.reduce((s, x) => s + x, 0) !== R) sizes = R ? P.split(R, Math.max(1, sizes.length)) : [];
    let p = pos;
    sizes.forEach(k => { chunks.push(mkChunk(pagesOf([[p, p + k - 1]]))); p += k; });
    let cur = null;
    if (b.cur && b.cur.date === today && !b.cur.zero) {
      const ci = chunks.findIndex(c => c.r.some(([a, z]) => b.cur.a >= a && b.cur.a <= z));
      if (ci >= 0) cur = { date: today, ci };
    }
    ['pos', 'seq', 'k', 'log', 'acts'].forEach(k => delete b[k]);
    b.chunks = chunks; b.cur = cur;
    return b;
  };

  // 하루가 바뀌면 오늘 칸 정하기. 못 한 칸은 그대로 남아 뒤로 밀림.
  // 마감 고정: 남은 공부일보다 안 한 칸이 많으면 남은 날에 다시 나눔.
  P.sync = (b, today) => {
    P.migrate(b, today);
    if (b.done) return b;
    if (b.cur && b.cur.date === today) return b;
    b.cur = null;
    if (today < b.start || !P.remaining(b)) return b;
    if (b.fixed) {
      const avail = freeDays(b, today, b.end).length;
      if (avail < P.undone(b).length) P.replan(b, today, true);
      if (!avail) return b; // 마감 지남: 부모님이 새 마감을 정할 때까지 표시 안 함
    }
    P.fit(b, today);
    if (!P.isDay(b, today) || P.reserved(b, today).has(today)) return b;
    const ci = b.chunks.findIndex(c => !c.done);
    if (ci < 0) return b;
    b.cur = { date: today, ci };
    if (!b.chunks[ci].n) { b.chunks[ci].done = today; b.cur.zero = true; }
    return b;
  };

  // 앞으로의 일정: 오늘 칸 + 안 한 칸들을 공부 요일에 순서대로 [{date, ci, r, n, done}]
  P.schedule = (b, today) => {
    const out = [];
    let curCi = null;
    if (b.cur && b.cur.date === today) { curCi = b.cur.ci; const c = b.chunks[curCi]; if (c && c.n) out.push({ date: today, ci: curCi, r: c.r, n: c.n, done: c.done }); }
    const rest = b.chunks.map((c, ci) => ({ c, ci })).filter(x => !x.c.done && x.ci !== curCi);
    let d = P.planFrom(b, today), i = 0, guard = 0;
    const rsv = P.reserved(b, d);
    while (i < rest.length && guard++ < 3660) {
      if (P.isDay(b, d) && !rsv.has(d)) { const { c, ci } = rest[i++]; if (c.n) out.push({ date: d, ci, r: c.r, n: c.n, done: null }); }
      d = P.add(d, 1);
    }
    return out;
  };

  // 아무 칸이나 완료 / 취소 (취소는 오늘 완료한 것만)
  P.tick = (b, today, ci) => {
    const c = b.chunks[ci];
    if (!c || c.done || !c.n) return b;
    const sc = P.schedule(b, today).find(x => x.ci === ci && !x.done);
    c.plan = sc ? sc.date : today; // 완료하기 전 계획돼 있던 날짜 (진도표에 지운 줄로 보여줌)
    c.done = today;
    b.lastTick = ci;
    if (!P.remaining(b)) b.done = today;
    return b;
  };
  P.untick = (b, today, ci) => {
    const c = b.chunks[ci];
    if (!c || c.done !== today || !c.n) return b;
    c.done = null; delete c.plan; delete c.pc; b.done = null; b.cheered = false; b.confirmed = false;
    return b;
  };
  // 학부모가 '안 했어요'로 되돌림: 지난날 완료한 칸도 안 한 칸으로 돌리고 일정을 다시 배치
  P.reject = (b, today, ci) => {
    const c = b.chunks[ci];
    if (!c || !c.done || !c.n || c.pc) return b;
    c.done = null; delete c.plan; b.done = null; b.cheered = false; b.confirmed = false;
    if (b.cur && b.cur.date === today) {
      const free = freeDays(b, P.planFrom(b, today), b.end).length, rest = b.chunks.filter((x, i) => !x.done && i !== b.cur.ci).length;
      if (b.fixed && free && rest > free) P.replan(b, today, true); else P.fit(b, today);
    }
    return P.sync(b, today);
  };
  // 학부모 확인: 아이가 완료한 칸만 확인/취소 가능
  P.pcheck = (b, ci, today) => {
    const c = b.chunks[ci];
    if (!c || !c.done || !c.n) return b;
    if (c.pc) delete c.pc; else c.pc = today;
    return b;
  };
  P.parentDone = b => b.chunks.every(c => !c.n || (c.done && c.pc));
  P.curChunk = (b, today) => (b.cur && b.cur.date === today ? b.chunks[b.cur.ci] : null);
  P.complete = (b, today) => (P.curChunk(b, today) ? P.tick(b, today, b.cur.ci) : b);
  P.undo = (b, today) => (P.curChunk(b, today) ? P.untick(b, today, b.cur.ci) : b);

  // 계획 수정: 끝 쪽·다음에 할 쪽 반영 후 다시 나눔
  P.edit = (b, f, today) => {
    Object.assign(b, { name: f.name, unit: f.unit, end: f.end, days: f.days, fixed: f.fixed, units: f.units, starts: f.starts, wt: f.wt || null });
    const curChunk = P.curChunk(b, today);
    if (f.to < b.to) {
      b.chunks.forEach(c => { const p = pagesOf(c.r).filter(x => x <= f.to); c.r = toRanges(p); c.n = p.length; });
    } else if (f.to > b.to) b.chunks.push(mkChunk(pagesOf([[b.to + 1, f.to]])));
    b.to = f.to;
    // "다음에 할 쪽" 앞의 안 한 쪽은 오늘 한 것으로
    const skip = [];
    b.chunks.forEach(c => {
      if (c.done) return;
      const p = pagesOf(c.r), lo = p.filter(x => x < f.next);
      if (lo.length) { skip.push(...lo); const hi = p.filter(x => x >= f.next); c.r = toRanges(hi); c.n = hi.length; }
    });
    if (skip.length) b.chunks.push(mkChunk(skip.sort((x, y) => x - y), today));
    b.chunks = b.chunks.filter(c => c.n || (c.done && c === curChunk));
    b.cur = curChunk && b.chunks.includes(curChunk) ? { date: today, ci: b.chunks.indexOf(curChunk) } : null;
    b.done = P.remaining(b) ? null : (b.done || today);
    return P.replan(b, today);
  };

  // 마감 고정 경고: 'over'(마감 지남) / 'heavy'(하루 분량이 처음의 2배 초과) / null
  P.warn = (b, today) => {
    if (!b.fixed || b.done) return null;
    if (!P.remaining(b)) return null;
    const ws = freeDays(b, P.planFrom(b, today), b.end).map(d => P.wOf(b, d)), n = ws.length;
    const cc = P.curChunk(b, today);
    const rest = P.undone(b).filter(c => c !== cc && c.n);
    if (!rest.length) return null;
    if (!n) return 'over';
    const sizes = rest.length > n ? P.wsplit(rest.reduce((s, c) => s + c.n, 0), ws) : rest.map(c => c.n);
    return Math.max(...sizes) > 2 * b.base ? 'heavy' : null;
  };

  P.projectedEnd = (b, today) => {
    if (b.done) return b.done;
    const s = P.schedule(b, today).filter(x => !x.done);
    return s.length ? s[s.length - 1].date : null;
  };

  // ---- 표시 ----
  P.unitStarts = b => {
    if (b.starts && b.starts.length) return b.starts;
    const n = Math.max(1, b.units | 0), T = b.to - b.from + 1, r = [];
    for (let i = 0; i < n; i++) r.push(b.from + Math.floor(i * T / n));
    return r;
  };
  P.unitOf = (b, page) => { const s = P.unitStarts(b); let u = 1; s.forEach((p, i) => { if (page >= p) u = i + 1; }); return u; };
  P.labelR = (b, r) => {
    if (!r || !r.length) return '';
    const rng = r.map(([a, z]) => (a === z ? String(a) : a + '~' + z)).join(', ');
    if (b.unit === 'count') return rng + '번';
    if (b.unit === 'unit') {
      const ua = P.unitOf(b, r[0][0]), uz = P.unitOf(b, r[r.length - 1][1]);
      return (ua === uz ? ua : ua + '~' + uz) + '단원 ' + rng + '쪽';
    }
    return rng + '쪽';
  };
  P.label = (b, a, z) => P.labelR(b, [[a, z]]);
  P.unitWord = b => (b.unit === 'count' ? '번' : '쪽');

  // ---- 완독 기록 ----
  P.record = b => ({
    id: b.id, name: b.name, unit: b.unit, amount: P.total(b),
    start: b.start, done: b.done, planEnd: b.end0,
    planDays: P.diff(b.start, b.end0) + 1,
    realDays: P.diff(b.start, b.done) + 1,
    studyDays: new Set(b.chunks.filter(c => c.n && c.done).map(c => c.done)).size
  });
  // 아이 완료 + 학부모 확인 + 축하 화면까지 보면 기록으로 옮기고 계획은 지움
  P.archive = (S, today) => {
    S.records = S.records || [];
    S.books = S.books.filter(b => {
      if (b.done && b.cheered) { S.records.push(P.record(b)); return false; }
      return true;
    });
    return S;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  else root.Plan = P;
})(this);
