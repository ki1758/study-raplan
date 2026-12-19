// node test.js
const P = require('./plan.js');
const assert = require('assert');
let n = 0;
const t = (name, f) => { f(); n++; console.log('ok', name); };
const ALL = [0, 1, 2, 3, 4, 5, 6];

t('월 기간은 달력 기준', () => {
  assert.strictEqual(P.endOf('2026-12-19', 1, 'm'), '2027-01-18');
  assert.strictEqual(P.endOf('2026-01-31', 1, 'm'), '2026-02-28');
  assert.strictEqual(P.endOf('2026-12-19', 30, 'd'), '2027-01-17');
  assert.strictEqual(P.endOf('2026-12-19', 2, 'w'), '2027-01-01');
});

t('고르게 섞어 나누기', () => {
  const s = P.split(100, 30);
  assert.strictEqual(s.reduce((a, b) => a + b), 100);
  assert.deepStrictEqual([...new Set(s)].sort(), [3, 4]);
  assert.deepStrictEqual(P.split(10, 3), [3, 3, 4]);
});

const mk = (o = {}) => P.make(Object.assign({ name: '수학', unit: 'page', from: 1, to: 100, start: '2026-12-19', end: P.endOf('2026-12-19', 30, 'd'), days: ALL, fixed: false }, o), '2026-12-19');

t('마감 자유: 하루 밀리면 끝나는 날 +1', () => {
  const b = mk();
  assert.strictEqual(P.projectedEnd(b, '2026-12-19'), '2027-01-17');
  P.sync(b, '2026-12-19'); P.complete(b, '2026-12-19');
  const first = b.log[0];
  P.sync(b, '2026-12-20'); // 안 함
  P.sync(b, '2026-12-21');
  assert.strictEqual(b.cur.a, first.b + 1); // 20일 분량이 21일로
  assert.strictEqual(P.projectedEnd(b, '2026-12-21'), '2027-01-18');
  P.sync(b, '2026-12-22');
  assert.strictEqual(P.projectedEnd(b, '2026-12-22'), '2027-01-19');
});

t('마감 고정: 밀리면 남은 날에 재분배, 마감 그대로', () => {
  const b = mk({ fixed: true });
  P.sync(b, '2026-12-19');
  const s0 = b.cur.b - b.cur.a + 1;
  // 5일 동안 안 함
  P.sync(b, '2026-12-24');
  const n = P.studyDays('2026-12-24', b.end, ALL).length;
  assert.strictEqual(b.cur.a, 1);
  assert.strictEqual(b.cur.b - b.cur.a + 1, P.split(100, n)[0]);
  assert.ok(b.cur.b - b.cur.a + 1 >= s0);
  assert.strictEqual(P.projectedEnd(b, '2026-12-24'), b.end);
  assert.strictEqual(P.warn(b, '2026-12-24'), null);
});

t('마감 고정: 2배 넘으면 경고, 마감 지나면 표시 안 함', () => {
  const b = mk({ fixed: true });
  P.sync(b, '2027-01-08'); // 거의 안 함 → 남은 10일에 100쪽
  assert.strictEqual(P.warn(b, '2027-01-08'), 'heavy');
  P.sync(b, '2027-01-18');
  assert.strictEqual(b.cur, null);
  assert.strictEqual(P.warn(b, '2027-01-18'), 'over');
  b.end = '2027-02-10'; P.replan(b, '2027-01-18'); P.sync(b, '2027-01-18');
  assert.ok(b.cur);
  assert.strictEqual(P.warn(b, '2027-01-18'), null);
});

t('완료 취소는 그날 안에만', () => {
  const b = mk();
  P.sync(b, '2026-12-19'); P.complete(b, '2026-12-19');
  const pos = b.pos;
  P.undo(b, '2026-12-19');
  assert.strictEqual(b.pos, 1); assert.strictEqual(b.cur.done, false); assert.strictEqual(b.log.length, 0);
  P.complete(b, '2026-12-19');
  assert.strictEqual(b.pos, pos);
  P.sync(b, '2026-12-20');
  P.undo(b, '2026-12-19');
  assert.strictEqual(b.pos, pos);
});

t('공부 요일만 계산, +1은 다음 공부 요일', () => {
  // 2026-12-19 토. 월·수·금만
  const b = mk({ days: [1, 3, 5] });
  const sd = P.studyDays('2026-12-19', b.end, [1, 3, 5]);
  assert.strictEqual(b.seq.length, sd.length);
  P.sync(b, '2026-12-19');
  assert.strictEqual(b.cur, null); // 토요일은 공부 안 함
  const e0 = P.projectedEnd(b, '2026-12-19');
  assert.strictEqual(e0, sd[sd.length - 1]);
  P.sync(b, '2026-12-21'); // 월, 안 함
  P.sync(b, '2026-12-22');
  const e1 = P.projectedEnd(b, '2026-12-22');
  assert.ok(e1 > e0 && [1, 3, 5].includes(P.dow(e1)));
});

t('끝까지 하면 끝난 날 기록', () => {
  const b = mk({ to: 6, end: '2026-12-20' });
  P.sync(b, '2026-12-19'); P.complete(b, '2026-12-19');
  P.sync(b, '2026-12-20'); P.complete(b, '2026-12-20');
  assert.strictEqual(b.done, '2026-12-20');
  assert.strictEqual(b.pos, 7);
});

t('분량이 날보다 적으면 빈 날은 건너뜀', () => {
  const b = mk({ to: 3, end: P.endOf('2026-12-19', 10, 'd') });
  let done = 0;
  for (let i = 0; i < 10; i++) {
    const d = P.add('2026-12-19', i);
    P.sync(b, d);
    if (b.cur && !b.cur.done) { P.complete(b, d); done++; }
  }
  assert.strictEqual(done, 3); assert.strictEqual(b.done !== null, true);
});

t('단원 표시', () => {
  const b = mk({ unit: 'unit', units: 5, from: 1, to: 100 });
  assert.strictEqual(P.label(b, 34, 37), '2단원 34~37쪽');
  assert.strictEqual(P.label(b, 38, 42), '2~3단원 38~42쪽');
  const c = mk({ unit: 'count' });
  assert.strictEqual(P.label(c, 12, 15), '12~15번');
});

t('진행 중 수정: 오늘부터 다시 나눔', () => {
  const b = mk();
  P.sync(b, '2026-12-19'); P.complete(b, '2026-12-19');
  b.end = '2027-02-17'; P.replan(b, '2026-12-19');
  assert.strictEqual(b.seq.reduce((a, c) => a + c), P.remaining(b));
  assert.strictEqual(P.projectedEnd(b, '2026-12-19'), '2027-02-17');
});

t('전체 일정은 남은 분량을 빠짐없이 덮음', () => {
  for (const fixed of [false, true]) {
    const b = mk({ fixed, days: [1, 3, 5] });
    P.sync(b, '2026-12-21'); P.complete(b, '2026-12-21');
    P.sync(b, '2026-12-23'); // 수 안 함
    const s = P.schedule(b, '2026-12-23');
    assert.strictEqual(s[0].a, b.pos);
    assert.strictEqual(s[s.length - 1].b, b.to);
    for (let i = 1; i < s.length; i++) assert.strictEqual(s[i].a, s[i - 1].b + 1);
    s.forEach(x => assert.ok([1, 3, 5].includes(P.dow(x.date))));
    assert.strictEqual(s[s.length - 1].date, P.projectedEnd(b, '2026-12-23'));
  }
});

t('완독 다음 날 요약 기록만 남기고 삭제', () => {
  const S = { books: [mk({ to: 6, end: '2026-12-20' })] };
  const b = S.books[0];
  P.sync(b, '2026-12-19'); P.complete(b, '2026-12-19');
  P.sync(b, '2026-12-20'); P.complete(b, '2026-12-20');
  P.archive(S, '2026-12-20');
  assert.strictEqual(S.books.length, 1); // 당일은 남김
  P.archive(S, '2026-12-21');
  assert.strictEqual(S.books.length, 0);
  assert.deepStrictEqual(Object.keys(S.records[0]).sort(), ['amount', 'done', 'id', 'name', 'planDays', 'planEnd', 'realDays', 'start', 'studyDays', 'unit']);
  assert.strictEqual(S.records[0].studyDays, 2);
  assert.strictEqual(S.records[0].realDays, 2);
});

t('뒤 일정 체크하면 오늘 완료, 다 체크한 날이 완독일', () => {
  for (const fixed of [false, true]) {
    const b = mk({ to: 28, end: P.endOf('2026-12-19', 7, 'd'), fixed }); // 하루 4쪽, 7일
    P.sync(b, '2026-12-19');
    const s = P.schedule(b, '2026-12-19');
    assert.strictEqual(s.length, 7);
    P.completeThrough(b, '2026-12-19', 2); // 오늘+이틀치
    assert.strictEqual(b.pos, 13); assert.strictEqual(b.cur.done, true);
    // 계획은 그대로: 내일은 13쪽부터, 끝나는 날이 사흘 당겨짐 대신 뒤 칸이 비어 일찍 끝남
    assert.strictEqual(P.schedule(b, '2026-12-19')[0].a, 13);
    assert.strictEqual(P.projectedEnd(b, '2026-12-19'), '2026-12-23');
    P.undoFrom(b, '2026-12-19', 9); // 셋째 칸(9~12)만 취소
    assert.strictEqual(b.pos, 9); assert.strictEqual(b.cur.done, true);
    P.undoFrom(b, '2026-12-19', 1); // 오늘 칸까지 전부 취소
    assert.strictEqual(b.pos, 1); assert.strictEqual(b.cur.done, false);
    P.complete(b, '2026-12-19');
    const left = P.schedule(b, '2026-12-19').length;
    P.completeThrough(b, '2026-12-19', left - 1);
    assert.strictEqual(b.done, '2026-12-19');
    P.undoFrom(b, '2026-12-19', 28);
    assert.strictEqual(b.done, null); assert.strictEqual(b.pos, 5);
    // 다음 날: 미리 한 것 덕에 마감 고정도 재분배 없이 그대로
    P.completeThrough(b, '2026-12-19', 1);
    P.sync(b, '2026-12-20');
    assert.strictEqual(b.cur.a, 13); assert.strictEqual(b.cur.b, 16);
  }
});

console.log(n + ' tests passed');
