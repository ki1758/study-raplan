// 계획 계산 규칙 (화면과 분리된 순수 함수). 브라우저와 node 테스트 둘 다에서 쓴다.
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

  // from~to 사이의 공부 요일 목록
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

  P.remaining = b => Math.max(0, b.to - b.pos + 1);

  // 오늘 이후 계획을 세울 첫 날
  P.planFrom = (b, today) => {
    const f = (b.cur && b.cur.date === today && b.cur.done) ? P.add(today, 1) : today;
    return f < b.start ? b.start : f;
  };

  // 새로 등록하거나 수정했을 때: 남은 분량을 새 조건으로 다시 나눔
  P.replan = (b, today) => {
    if (b.cur && b.cur.date === today && !b.cur.done) b.cur = null;
    const from = P.planFrom(b, today);
    const n = P.studyDays(from, b.end, b.days).length;
    const R = P.remaining(b);
    b.seq = n ? P.split(R, n) : [];
    b.k = 0;
    b.base = Math.max(1, ...b.seq, 1);
    return b;
  };

  // 새 책 만들기
  P.make = (f, today) => {
    const b = {
      id: f.id || ('b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      name: f.name, unit: f.unit, from: f.from, to: f.to, pos: f.from,
      units: f.units || 0, starts: f.starts || null,
      start: f.start, end: f.end, end0: f.end, days: f.days, fixed: !!f.fixed,
      cur: null, log: [], done: null, cheered: false, created: today
    };
    return P.replan(b, today);
  };

  // 하루가 바뀌었을 때 오늘 분량 정하기. 어제 못 한 분량은 자동으로 뒤로 밀림.
  P.sync = (b, today) => {
    if (b.done) return b;
    if (b.cur && b.cur.date === today) return b;
    b.cur = null; // 지난 날 미완료 → 밀림 (pos, k 그대로)
    if (today < b.start || !b.days.includes(P.dow(today))) return b;
    const R = P.remaining(b);
    if (R <= 0) return b;
    let size;
    if (b.fixed) {
      const n = P.studyDays(today, b.end, b.days).length;
      if (!n) return b; // 마감 지남: 부모님이 새 마감을 정할 때까지 표시 안 함
      size = P.split(R, n)[0];
    } else {
      size = b.k < b.seq.length ? b.seq[b.k] : b.base;
    }
    size = Math.min(size, R);
    b.cur = { date: today, a: b.pos, b: b.pos + size - 1, done: false };
    if (size === 0) { b.cur.done = true; b.cur.zero = true; if (!b.fixed) b.k++; }
    return b;
  };

  P.complete = (b, today) => {
    const c = b.cur;
    if (!c || c.date !== today || c.done) return b;
    c.done = true;
    b.pos = c.b + 1;
    if (!b.fixed) b.k++;
    b.log.push({ date: today, a: c.a, b: c.b });
    if (b.pos > b.to) b.done = today;
    return b;
  };

  P.undo = (b, today) => {
    const c = b.cur;
    if (!c || c.date !== today || !c.done || c.zero) return b;
    c.done = false;
    b.pos = c.a;
    if (!b.fixed) b.k--;
    const i = b.log.findIndex(x => x.date === today && x.a === c.a);
    if (i >= 0) b.log.splice(i, 1);
    b.done = null; b.cheered = false;
    return b;
  };

  // 마감 고정 경고: 'over'(마감 지남) / 'heavy'(하루 분량이 처음의 2배 초과) / null
  P.warn = (b, today) => {
    if (!b.fixed || b.done) return null;
    const R = P.remaining(b);
    if (!R) return null;
    const n = P.studyDays(P.planFrom(b, today), b.end, b.days).length;
    if (!n) return 'over';
    return Math.max(...P.split(R, n)) > 2 * b.base ? 'heavy' : null;
  };

  // 예상 끝나는 날
  P.projectedEnd = (b, today) => {
    if (b.done) return b.done;
    if (b.fixed) { const s = P.schedule(b, today); return s.length ? s[s.length - 1].date : b.end; }
    const left = Math.max(0, b.seq.length - b.k);
    if (!left) return null;
    let s = P.planFrom(b, today), cnt = 0;
    for (let i = 0; i < 3660; i++, s = P.add(s, 1)) {
      if (b.days.includes(P.dow(s)) && ++cnt === left) return s;
    }
    return null;
  };

  // 단원 시작 쪽 목록 (입력 없으면 고르게)
  P.unitStarts = b => {
    if (b.starts && b.starts.length) return b.starts;
    const n = Math.max(1, b.units | 0), T = b.to - b.from + 1, r = [];
    for (let i = 0; i < n; i++) r.push(b.from + Math.floor(i * T / n));
    return r;
  };
  P.unitOf = (b, page) => {
    const s = P.unitStarts(b); let u = 1;
    s.forEach((p, i) => { if (page >= p) u = i + 1; });
    return u;
  };

  P.label = (b, a, z) => {
    const rng = a === z ? String(a) : a + '~' + z;
    if (b.unit === 'count') return rng + '번';
    if (b.unit === 'unit') {
      const ua = P.unitOf(b, a), uz = P.unitOf(b, z);
      return (ua === uz ? ua : ua + '~' + uz) + '단원 ' + rng + '쪽';
    }
    return rng + '쪽';
  };
  P.unitWord = b => (b.unit === 'count' ? '번' : '쪽');

  // 앞으로의 전체 일정 [{date,a,b}] (오늘 이미 끝낸 분량 제외)
  P.schedule = (b, today) => {
    if (b.done) return [];
    const R = P.remaining(b);
    if (!R) return [];
    const from = P.planFrom(b, today);
    let sizes, dates;
    if (b.fixed) {
      dates = P.studyDays(from, b.end, b.days);
      sizes = P.split(R, dates.length);
    } else {
      sizes = b.seq.slice(b.k);
      dates = [];
      for (let s = from, i = 0; dates.length < sizes.length && i < 3660; i++, s = P.add(s, 1)) if (b.days.includes(P.dow(s))) dates.push(s);
    }
    const out = []; let p = b.pos;
    sizes.forEach((n, i) => { if (n > 0 && dates[i]) { out.push({ date: dates[i], a: p, b: p + n - 1 }); p += n; } });
    return out;
  };

  // 완독 요약 기록 (계획 내용은 버리고 이것만 남김)
  P.record = b => ({
    id: b.id, name: b.name, unit: b.unit, amount: b.to - b.from + 1,
    start: b.start, done: b.done, planEnd: b.end0,
    planDays: P.diff(b.start, b.end0) + 1,
    realDays: P.diff(b.start, b.done) + 1,
    studyDays: new Set(b.log.map(x => x.date)).size
  });

  // 어제 이전에 끝난 책은 기록으로 옮기고 지움 (끝낸 당일에는 취소할 수 있게 남겨 둠)
  P.archive = (S, today) => {
    S.records = S.records || [];
    S.books = S.books.filter(b => {
      if (b.done && b.done < today) { S.records.push(P.record(b)); return false; }
      return true;
    });
    return S;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  else root.Plan = P;
})(this);
