// node test.js
const P = require('./plan.js');
const assert = require('assert');
let n = 0;
const t = (name, f) => { f(); n++; console.log('ok', name); };
const ALL = [0, 1, 2, 3, 4, 5, 6];
const D0 = '2026-12-19'; // 토요일
const mk = (o = {}) => P.make(Object.assign({ name: '수학', unit: 'page', from: 1, to: 100, start: D0, end: P.endOf(D0, 30, 'd'), days: ALL, fixed: false }, o), D0);
const cur = (b, d) => P.curChunk(b, d);
const lab = (b, d) => P.labelR(b, cur(b, d).r);
const sumPages = b => b.chunks.reduce((s, c) => s + c.n, 0);

t('월 기간은 달력 기준', () => {
  assert.strictEqual(P.endOf('2026-12-19', 1, 'm'), '2027-01-18');
  assert.strictEqual(P.endOf('2026-01-31', 1, 'm'), '2026-02-28');
  assert.strictEqual(P.endOf('2026-12-19', 30, 'd'), '2027-01-17');
  assert.strictEqual(P.endOf('2026-12-19', 2, 'w'), '2027-01-01');
});

t('고르게 섞어 나누기', () => {
  assert.deepStrictEqual(P.split(10, 3), [3, 3, 4]);
  const b = mk();
  assert.strictEqual(b.chunks.length, 30);
  assert.strictEqual(sumPages(b), 100);
});

t('마감 자유: 하루 밀리면 끝나는 날 +1', () => {
  const b = mk();
  assert.strictEqual(P.projectedEnd(b, D0), '2027-01-17');
  P.sync(b, D0); P.complete(b, D0);
  const first = cur(b, D0).r[0][1];
  P.sync(b, '2026-12-20'); // 안 함
  P.sync(b, '2026-12-21');
  assert.strictEqual(cur(b, '2026-12-21').r[0][0], first + 1);
  assert.strictEqual(P.projectedEnd(b, '2026-12-21'), '2027-01-18');
  P.sync(b, '2026-12-22');
  assert.strictEqual(P.projectedEnd(b, '2026-12-22'), '2027-01-19');
});

t('마감 고정: 밀리면 남은 날에 재분배, 마감 그대로', () => {
  const b = mk({ fixed: true });
  P.sync(b, D0);
  const s0 = cur(b, D0).n;
  P.sync(b, '2026-12-24'); // 5일 안 함
  const n = P.studyDays('2026-12-24', b.end, ALL).length;
  assert.strictEqual(P.undone(b).length, n);
  assert.strictEqual(cur(b, '2026-12-24').r[0][0], 1);
  assert.ok(cur(b, '2026-12-24').n >= s0);
  assert.strictEqual(P.projectedEnd(b, '2026-12-24'), b.end);
  assert.strictEqual(P.warn(b, '2026-12-24'), null);
});

t('마감 고정: 2배 넘으면 경고, 마감 지나면 표시 안 함', () => {
  const b = mk({ fixed: true });
  P.sync(b, '2027-01-08');
  assert.strictEqual(P.warn(b, '2027-01-08'), 'heavy');
  P.sync(b, '2027-01-18');
  assert.strictEqual(b.cur, null);
  assert.strictEqual(P.warn(b, '2027-01-18'), 'over');
  P.edit(b, { name: b.name, unit: 'page', to: 100, next: 1, end: '2027-02-10', days: ALL, fixed: true }, '2027-01-18');
  P.sync(b, '2027-01-18');
  assert.ok(cur(b, '2027-01-18'));
  assert.strictEqual(P.warn(b, '2027-01-18'), null);
});

t('완료 취소는 그날 안에만', () => {
  const b = mk();
  P.sync(b, D0); P.complete(b, D0);
  const k = cur(b, D0).n;
  assert.strictEqual(P.donePages(b), k);
  P.undo(b, D0);
  assert.strictEqual(P.donePages(b), 0);
  P.complete(b, D0);
  P.sync(b, '2026-12-20');
  P.untick(b, '2026-12-20', 0);
  assert.strictEqual(P.donePages(b), k);
});

t('공부 요일만 계산, +1은 다음 공부 요일', () => {
  const b = mk({ days: [1, 3, 5] });
  const sd = P.studyDays(D0, b.end, [1, 3, 5]);
  assert.strictEqual(b.chunks.length, sd.length);
  P.sync(b, D0);
  assert.strictEqual(b.cur, null);
  const e0 = P.projectedEnd(b, D0);
  assert.strictEqual(e0, sd[sd.length - 1]);
  P.sync(b, '2026-12-21'); P.sync(b, '2026-12-22');
  const e1 = P.projectedEnd(b, '2026-12-22');
  assert.ok(e1 > e0 && [1, 3, 5].includes(P.dow(e1)));
});

t('분량이 날보다 적으면 빈 날은 건너뜀', () => {
  const b = mk({ to: 3, end: P.endOf(D0, 10, 'd') });
  let done = 0;
  for (let i = 0; i < 10; i++) {
    const d = P.add(D0, i);
    P.sync(b, d);
    const c = cur(b, d);
    if (c && !c.done) { P.complete(b, d); done++; }
  }
  assert.strictEqual(done, 3); assert.ok(b.done);
});

t('단원 표시', () => {
  const b = mk({ unit: 'unit', units: 5 });
  assert.strictEqual(P.label(b, 34, 37), '2단원 34~37쪽');
  assert.strictEqual(P.label(b, 38, 42), '2~3단원 38~42쪽');
  assert.strictEqual(P.labelR(mk({ unit: 'count' }), [[12, 15]]), '12~15번');
  assert.strictEqual(P.labelR(b, [[1, 4], [9, 12]]), '1단원 1~4, 9~12쪽');
});

t('전체 일정은 남은 분량을 빠짐없이 덮음', () => {
  for (const fixed of [false, true]) {
    const b = mk({ fixed, days: [1, 3, 5] });
    P.sync(b, '2026-12-21'); P.complete(b, '2026-12-21');
    P.sync(b, '2026-12-23');
    const s = P.schedule(b, '2026-12-23').filter(x => !x.done);
    assert.strictEqual(s.reduce((a, x) => a + x.n, 0), P.remaining(b));
    s.forEach(x => assert.ok([1, 3, 5].includes(P.dow(x.date))));
    assert.strictEqual(s[s.length - 1].date, P.projectedEnd(b, '2026-12-23'));
  }
});

t('원하는 날 분량만 먼저 완료 (월요일에 목요일 것만)', () => {
  for (const fixed of [false, true]) {
    const MON = '2026-12-21';
    const b = P.make({ name: 'x', unit: 'page', from: 1, to: 20, start: MON, end: '2026-12-25', days: [1, 2, 3, 4, 5], fixed }, MON);
    P.sync(b, MON);
    const s = P.schedule(b, MON);
    assert.deepStrictEqual(s.map(x => x.date), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    const thu = s[3];
    P.tick(b, MON, thu.ci);
    assert.strictEqual(b.chunks[thu.ci].done, MON);
    const s2 = P.schedule(b, MON).filter(x => !x.done);
    assert.deepStrictEqual(s2.map(x => P.labelR(b, x.r)), ['1~4쪽', '5~8쪽', '9~12쪽', '17~20쪽']);
    // 목요일 칸은 비워 두고 나머지 계획 날짜는 그대로
    assert.deepStrictEqual(s2.map(x => x.date), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-25']);
    assert.strictEqual(b.chunks[thu.ci].plan, '2026-12-24');
    P.untick(b, MON, thu.ci);
    assert.strictEqual(b.chunks[thu.ci].plan, undefined);
    assert.deepStrictEqual(P.schedule(b, MON).map(x => x.date), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    P.tick(b, MON, thu.ci);
    P.sync(b, '2026-12-22');
    const tue = P.schedule(b, '2026-12-22');
    assert.ok(!tue.some(x => x.date === '2026-12-24')); // 앞당겨 끝낸 목요일은 계속 비움
    if (!fixed) assert.strictEqual(lab(b, '2026-12-22'), '1~4쪽'); // 월요일 못 한 것이 화요일로
    else { assert.ok(lab(b, '2026-12-22').startsWith('1~')); assert.strictEqual(tue[tue.length - 1].date, '2026-12-25'); }
    assert.ok(b.chunks.some(c => c.done === MON && c.r[0][0] === 13));
  }
});

t('마지막 칸까지 다 체크한 날이 완독일', () => {
  const MON = '2026-12-21';
  const b = P.make({ name: 'x', unit: 'page', from: 1, to: 20, start: MON, end: '2026-12-25', days: [1, 2, 3, 4, 5], fixed: false }, MON);
  P.sync(b, MON);
  P.schedule(b, MON).forEach(x => { if (x.date !== '2026-12-23') P.tick(b, MON, x.ci); });
  assert.strictEqual(b.done, null);
  P.sync(b, '2026-12-22');
  const left = P.schedule(b, '2026-12-22').filter(x => !x.done);
  assert.strictEqual(left.length, 1);
  P.tick(b, '2026-12-22', left[0].ci);
  assert.strictEqual(b.done, '2026-12-22');
  const S = { books: [b] };
  P.archive(S, '2026-12-22'); assert.strictEqual(S.books.length, 1);
  P.archive(S, '2026-12-23'); assert.strictEqual(S.books.length, 1); // 학부모 확인·축하 전엔 그대로
  assert.ok(!P.parentDone(b));
  b.chunks.forEach((c, i) => P.pcheck(b, i, '2026-12-23'));
  assert.ok(P.parentDone(b));
  b.cheered = true; P.archive(S, '2026-12-23');
  assert.strictEqual(S.books.length, 0);
  assert.strictEqual(S.records[0].done, '2026-12-22');
  assert.strictEqual(S.records[0].studyDays, 2);
  assert.strictEqual(S.records[0].realDays, 2);
});

t('완독 확인(축하)하면 그날 바로 완료 기록으로', () => {
  const b = P.make({ name: 'y', unit: 'page', from: 1, to: 4, start: D0, end: P.add(D0, 1), days: ALL, fixed: false }, D0);
  P.sync(b, D0);
  P.schedule(b, D0).forEach(x => P.tick(b, D0, x.ci));
  P.pcheck(b, 0, D0); assert.strictEqual(b.chunks[0].pc, D0);
  P.untick(b, D0, 0); assert.strictEqual(b.chunks[0].pc, undefined); // 아이 완료를 취소하면 학부모 확인도 풀림
  P.pcheck(b, 0, D0); assert.strictEqual(b.chunks[0].pc, undefined); // 안 한 칸은 확인 불가
  P.tick(b, D0, 0);
  const S = { books: [b] };
  P.archive(S, D0); assert.strictEqual(S.books.length, 1);
  b.cheered = true; P.archive(S, D0);
  assert.strictEqual(S.books.length, 0);
  assert.strictEqual(S.records[0].done, D0);
});

t('진행 중 수정: 다음에 할 쪽·끝 쪽 바꾸고 다시 나눔', () => {
  const b = mk();
  P.sync(b, D0); P.complete(b, D0);
  P.edit(b, { name: '수학', unit: 'page', to: 120, next: 11, end: '2027-02-17', days: ALL, fixed: false }, D0);
  assert.strictEqual(P.remaining(b), 110);
  assert.strictEqual(P.donePages(b), 10);
  assert.strictEqual(P.projectedEnd(b, D0), '2027-02-17');
  assert.strictEqual(sumPages(b), 120);
});

t('예전 버전 데이터 변환', () => {
  const old = { id: 'o', name: '옛책', unit: 'page', from: 1, to: 20, pos: 9, seq: [4, 4, 4, 4, 4], k: 2, base: 4,
    log: [{ date: '2026-12-17', a: 1, b: 4 }, { date: '2026-12-18', a: 5, b: 8 }],
    start: '2026-12-17', end: '2026-12-21', end0: '2026-12-21', days: ALL, fixed: false, cur: { date: '2026-12-18', a: 5, b: 8, done: true }, done: null };
  P.sync(old, D0);
  assert.strictEqual(P.donePages(old), 8);
  assert.strictEqual(lab(old, D0), '9~12쪽');
  assert.strictEqual(sumPages(old), 20);
  assert.ok(!('pos' in old));
});

t('요일 비중: 2배 요일은 두 배, 밀려도 요일에 맞게 다시 나눔', () => {
  const MON = '2026-12-21', per = (b, d) => { const m = {}; P.schedule(b, d).forEach(x => (m[P.dow(x.date)] = m[P.dow(x.date)] || []).push(x.n)); return m; };
  const b = P.make({ name: 'w', unit: 'page', from: 1, to: 120, start: MON, end: '2027-01-17', days: [1, 3, 5], wt: { 3: 2, 5: 3 }, fixed: false }, MON);
  assert.deepStrictEqual(per(b, MON), { 1: [5, 5, 5, 5], 3: [10, 10, 10, 10], 5: [15, 15, 15, 15] });
  P.sync(b, MON); P.sync(b, '2026-12-23'); // 월요일 못 함
  const m = per(b, '2026-12-23');
  assert.ok(m[3].slice(0, -1).every(x => x === 10) && m[5].slice(0, 3).every(x => x === 15) && m[1].slice(0, 3).every(x => x === 5));
  assert.strictEqual(sumPages(b), 120);
  assert.strictEqual(cur(b, '2026-12-23').r[0][0], 1);
  assert.ok(P.projectedEnd(b, '2026-12-23') > '2027-01-15');
  const f = P.make({ name: 'w', unit: 'page', from: 1, to: 120, start: MON, end: '2027-01-17', days: [1, 3, 5], wt: { 3: 2 }, fixed: true }, MON);
  P.sync(f, MON); P.sync(f, '2026-12-25');
  assert.ok(P.projectedEnd(f, '2026-12-25') <= '2027-01-17'); assert.strictEqual(sumPages(f), 120);
});

t('쉬는 날: 정하면 뒤로 밀리고, 해제하면 원래대로', () => {
  for (const o of [{}, { fixed: true }, { wt: { 0: 2, 3: 0.5 } }, { wt: { 0: 2 }, fixed: true }]) {
    const b = mk(o); P.sync(b, D0);
    const snap = () => JSON.stringify(P.schedule(b, D0).map(x => [x.date, x.r])), s0 = snap(), e0 = P.projectedEnd(b, D0);
    P.setOff(b, [D0], D0);
    assert.strictEqual(P.curChunk(b, D0), null);
    assert.ok(P.schedule(b, D0).every(x => x.date !== D0)); assert.strictEqual(sumPages(b), 100);
    if (o.fixed) assert.strictEqual(P.projectedEnd(b, D0), e0); else assert.ok(P.projectedEnd(b, D0) > e0);
    P.setOff(b, [], D0); assert.strictEqual(snap(), s0);
    P.setOff(b, ['2026-12-22'], D0); assert.ok(P.schedule(b, D0).every(x => x.date !== '2026-12-22'));
    assert.ok(P.curChunk(b, D0)); P.setOff(b, [], D0); assert.strictEqual(snap(), s0);
    P.complete(b, D0); P.setOff(b, [D0], D0); assert.strictEqual(P.curChunk(b, D0).done, D0); // 이미 끝낸 것은 그대로
    P.setOff(b, [], D0); // 날짜는 그대로, 나머지 섞는 순서(3·3·4)만 달라질 수 있음
    const a = JSON.parse(s0), z = JSON.parse(snap()); assert.deepStrictEqual(z.map(x => x[0]), a.map(x => x[0])); assert.strictEqual(sumPages(b), 100); assert.ok(z.every((x, i) => Math.abs(x[1][0][1] - a[i][1][0][1]) <= 1));
  }
});

t('분량이 날수보다 적으면 첫날부터 시작해 마지막 날에 끝남', () => {
  for (const [R, n] of [[2, 7], [5, 7], [6, 7], [3, 30]]) {
    const s = P.wsplit(R, Array(n).fill(1));
    assert.strictEqual(s[0], 1); assert.strictEqual(s[n - 1], 1); assert.strictEqual(s.reduce((a, x) => a + x, 0), R); assert.ok(s.every(x => x === 0 || x === 1));
  }
  assert.strictEqual(P.wsplit(1, [1, 1, 1]).reduce((a, x) => a + x, 0), 1);
  assert.deepStrictEqual(P.wsplit(10, [1, 1, 1]), [3, 3, 4]);
});

t("부모님 '안 했어요': 지난날 완료를 되돌리고 다시 배치", () => {
  for (const o of [{}, { fixed: true }, { wt: { 0: 2 } }]) {
    const b = mk(o); P.sync(b, D0); const ci = b.cur.ci; P.complete(b, D0); const D1 = P.add(D0, 1), D2 = P.add(D0, 2);
    P.sync(b, D1); P.complete(b, D1); P.sync(b, D2);
    P.reject(b, D2, ci);
    assert.strictEqual(sumPages(b), 100);
    const pl = P.schedule(b, D2).filter(x => !x.done);
    assert.ok(pl.some(x => x.r[0][0] === 1)); assert.strictEqual(new Set(pl.map(x => x.date)).size, pl.length);
    if (o.fixed) assert.ok(P.projectedEnd(b, D2) <= b.end);
    P.pcheck(b, b.chunks.findIndex(c => c.done), D2); const i = b.chunks.findIndex(c => c.pc); P.reject(b, D2, i); assert.ok(b.chunks[i].done); // 확인한 칸은 그대로
  }
});

t('버전 번호가 모두 같음', () => {
  const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
  const v = r('app.js').match(/const VER = (\d+)/)[1];
  assert.strictEqual(r('sw.js').match(/const V = (\d+)/)[1], v);
  assert.deepStrictEqual([...new Set(r('index.html').match(/\.js\?v=(\d+)/g))], ['.js?v=' + v]);
});

console.log(n + ' tests passed');
