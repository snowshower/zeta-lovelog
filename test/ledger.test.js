const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyLedger, merge, summarize, pulse, beats } = require('../extension/lib/ledger.js');

const T = (key, ids = [], complete = true) => ({
  key, complete, nameKnown: true,
  hits: Object.fromEntries(ids.map((id) => [id, { quote: `${key}-${id}`, kind: 'action' }])),
});
const build = (...snaps) => snaps.reduce((l, [turns, o]) => merge(l, turns, o).ledger, emptyLedger());
const keys = (l) => l.turns.map((t) => t.key).join('');

test('같은 화면을 다시 읽어도 늘지 않는다', () => {
  const snap = [T('a', ['laugh']), T('b', ['gaze'])];
  const once = build([snap]);
  const again = merge(once, snap);
  assert.equal(again.changed, false);
  assert.equal(summarize(again.ledger).counts.laugh, 1);
});
test('말풍선이 붙으면 같은 턴을 갱신한다', () => {
  const l = build([[T('a', ['gaze'])]], [[T('a', ['gaze', 'laugh'])]]);
  assert.equal(l.turns.length, 1);
  assert.deepEqual(summarize(l).counts, { name: null, laugh: 1, face: 0, blush: 0, avert: 0, gaze: 1 });
});
test('생성 중인 턴은 세지 않고 확정되면 센다', () => {
  const draft = build([[T('a', ['laugh'], false)]]);
  assert.equal(summarize(draft).counts.laugh, 0);
  assert.equal(summarize(merge(draft, [T('a', ['laugh'])]).ledger).counts.laugh, 1);
});
test('스크롤로 안 보이는 턴은 보존하고 과거 턴은 앞에 붙는다', () => {
  const l = build([[T('c'), T('d')]], [[T('d'), T('e')]], [[T('a'), T('b'), T('c')]]);
  assert.equal(keys(l), 'abcde');
});
test('보이는 구간에서 사라진 턴은 삭제로 본다', () => {
  const l = build([[T('a'), T('b', ['blush']), T('c', ['laugh'])]], [[T('a'), T('c', ['laugh'])]]);
  const s = summarize(l);
  assert.equal(s.counts.blush, 0);
  assert.deepEqual(s.firsts.map((f) => f.action), ['laugh']);
});
test('마지막 턴 삭제는 끝까지 보일 때만 반영한다', () => {
  const l = build([[T('a'), T('b', ['laugh'])]]);
  assert.equal(keys(merge(l, [T('a')]).ledger), 'ab');
  assert.equal(keys(merge(l, [T('a')], { tailKnown: true }).ledger), 'a');
});
test('겹치지 않는 구간은 맨 끝일 때만 붙인다', () => {
  const l = build([[T('a'), T('b')]]);
  assert.equal(keys(merge(l, [T('x')]).ledger), 'ab');
  assert.equal(keys(merge(l, [T('x')], { tailKnown: true }).ledger), 'abx');
});
test('첫 관측은 가장 이른 턴이고 바라봄은 카드가 없다', () => {
  const l = build([[T('b', ['laugh', 'gaze'])]], [[T('a', ['laugh']), T('b', ['laugh', 'gaze'])]]);
  const { firsts } = summarize(l);
  assert.equal(firsts.length, 1);
  assert.equal(firsts[0].key, 'a');
  assert.equal(firsts[0].turn, 1);
});
test('이어지지 않는 구간은 빠진 대화로 표시하고, 이어지면 지운다', () => {
  const far = build([[T('a'), T('b')], { tailKnown: true }], [[T('g'), T('h')], { tailKnown: true }]);
  assert.equal(summarize(far).gap, true);
  const nearer = merge(far, [T('e'), T('f'), T('g')]).ledger;
  assert.equal(keys(nearer), 'abefgh');
  assert.equal(summarize(nearer).gap, true);
  const joined = merge(nearer, [T('b'), T('c'), T('d'), T('e')]).ledger;
  assert.equal(keys(joined), 'abcdefgh');
  assert.equal(summarize(joined).gap, false);
});
test('같은 방에서 대화를 처음부터 다시 시작하면 이전 기록을 비운다', () => {
  const old = build([[T('a', ['laugh']), T('b')], { tailKnown: true, now: 1 }]);
  const again = merge(old, [T('x')], { tailKnown: true, whole: true, now: 9 }).ledger;
  assert.equal(keys(again), 'x');
  assert.equal(again.startedAt, 9);
  assert.equal(summarize(again).gap, false);
  // 겹치는 턴이 있거나 방 전체가 보이지 않으면 지우지 않는다.
  assert.equal(keys(merge(old, [T('b'), T('c')], { tailKnown: true, whole: true }).ledger), 'abc');
  assert.equal(keys(merge(old, [T('x')], { tailKnown: true }).ledger), 'abx');
});

test('표정 변화는 홍조와 다른 표정을 한 번씩 함께 센다', () => {
  const s = summarize(build([[T('a', ['blush']), T('b', ['face']), T('c', ['blush', 'face'])]]));
  assert.deepEqual([s.counts.face, s.counts.blush], [3, 2]);
  assert.deepEqual(s.firsts.map((f) => f.action), ['blush']);
});
test('심박수는 다음 답까지 이어지고, 반응이 없으면 천천히 72로 돌아온다', () => {
  const at = (...turns) => pulse(build([turns]));
  assert.equal(at(), 72);
  assert.equal(at(T('a', ['laugh'])), 92);
  const quiet = [1, 2, 3, 4, 5].map((n) => at(T('a', ['laugh']), ...Array.from({ length: n }, (_, i) => T(`q${i}`))));
  assert.deepEqual(quiet, [82, 77, 75, 72, 72]);
  assert.equal(at(T('a', ['gaze'])), 78);
  assert.ok(at(T('a', ['gaze']), T('b', ['gaze'])) > 78);
  assert.ok(at(T('a', ['gaze', 'face'])) > at(T('a', ['gaze'])));
});
test('끝난 답마다 심박수가 하나씩 나오고 마지막 값이 지금 심박수다', () => {
  const l = build([[T('a', ['laugh']), T('b'), T('c', ['gaze']), T('d', [], false)]]);
  const list = beats(l);
  assert.deepEqual(list.map((b) => b.key), ['a', 'b', 'c']);
  assert.deepEqual(list.map((b) => b.bpm), [92, 82, 83]);
  assert.equal(list.at(-1).bpm, pulse(l));
  assert.deepEqual(beats(build([[]])), []);
});
test('심박수는 보통 108을 넘지 않고, 특별한 순간에만 112가 된다', () => {
  const many = Array.from({ length: 8 }, (_, i) => T(`m${i}`, ['laugh', 'blush', 'avert', 'gaze', 'face']));
  assert.equal(pulse(build([many])), 108);
  const own = { ...T('a'), mine: { blush: { quote: 'm', kind: 'action', mine: true } } };
  assert.equal(pulse(build([[own, T('b', ['blush'])]])), 112);
});
test('화나거나 긴장된 답도 심박수를 올리고, 크게 흔들린 답에서는 내려가지 않는다', () => {
  assert.equal(pulse(build([[{ ...T('a'), tense: true }]])), 86);
  assert.equal(pulse(build([[{ ...T('a'), flutter: true }]])), 84);
  const high = Array.from({ length: 4 }, (_, i) => T(`m${i}`, ['laugh', 'blush']));
  assert.equal(pulse(build([[...high, { ...T('z', ['gaze']), flutter: true }]])), 108);
  assert.ok(pulse(build([[...high, T('z', ['gaze'])]])) < 108);
});
test('아직 끝나지 않은 답은 심박수를 올리지 않는다', () => {
  assert.equal(pulse(build([[T('a', ['laugh'], false)]])), 72);
});
