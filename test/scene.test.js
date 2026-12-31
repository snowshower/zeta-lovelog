// 예문은 모두 새로 쓴 가상 문장이다. 실제 대화를 넣지 않는다.
const test = require('node:test');
const assert = require('node:assert/strict');
const { detectTurn } = require('../extension/lib/detect.js');
const { emptyLedger, merge, summarize, announce } = require('../extension/lib/ledger.js');
const demo = require('../extension/demo/script.js');

const opts = { characterName: '한서아', userName: '김지훈', userAlias: '지훈' };
const A = (text) => ({ kind: 'action', text });
const N = (text) => ({ kind: 'narration', text });
const S = (text) => ({ kind: 'speech', text });
const LOOK = A('당신을 가만히 바라보다가, 이내 시선을 돌린다.');
const scene = (user, blocks, o = opts) => detectTurn({ user, blocks }, o).scene;

for (const [name, user, blocks, want] of [
  ['내 지문의 웃음', [A('멋쩍게 웃는다.')], [LOOK], true],
  ["내 지문의 '나는'", [A('나는 작게 웃었다.')], [LOOK], true],
  ['괄호로 쓴 웃음', [S('(웃으며) 그러게요.')], [LOOK], true],
  ['내레이션 한 문장', [S('그러게요.')], [N('당신이 웃자, 서아는 당신을 바라보다가 이내 시선을 돌렸다.')], true],
  ['웃는 얼굴을 바라봄', [S('그러게요.')], [A('당신의 웃는 얼굴을 바라보다가 시선을 돌린다.')], true],
  ['여러 문장에 걸침', [A('웃는다.')], [A('당신을 빤히 바라본다.'), S('…'), A('시선을 피한다.')], true],
  ['내가 웃지 않음', [S('그러게요.')], [LOOK], false],
  ['대사로만 웃음', [S('그 얘기 웃기네요.')], [LOOK], false],
  ['내가 웃지 않았다고 적음', [A('웃지 않는다.')], [LOOK], false],
  ['상대를 웃게 하려 함', [A('네가 웃는다.')], [LOOK], false],
  ['순서가 반대', [A('웃는다.')], [A('시선을 피한다.'), A('당신을 빤히 바라본다.')], false],
  ['돌린 뒤에 내가 웃음', [S('그러게요.')], [LOOK, N('당신이 웃었다.')], false],
  ['보지 않고 시선만 돌림', [A('웃는다.')], [A('시선을 피한다.')], false],
  ['내 말에 상대가 웃음', [S('그러게요.')], [A('당신의 말에 웃음을 터뜨린다. 당신을 바라보다가 시선을 돌린다.')], false],
]) test(`장면: ${name}`, () => assert.equal(!!scene(user, blocks), want));

test('내가 쓴 웃음은 횟수로 세지 않는다', () => {
  assert.deepEqual(detectTurn({ user: [A('웃는다.')], blocks: [S('네.')] }, opts).hits, {});
});
test("기호 이름이어도 '.이 웃자'를 내 웃음으로 본다", () => {
  const o = { characterName: '한서아', userName: '.', userAlias: '.' };
  assert.ok(scene([], [N('. 이 웃자, 서아는 .을 바라보다가 이내 시선을 돌렸다.')], o));
});

const read = (text) => (text.startsWith('> ') ? [N(text.slice(2))] : text.split(/\||(\*[^*]+\*)/).filter((t) => t && t.trim()).map((t) => (t[0] === '*' ? A(t.slice(1, -1)) : S(t))));
const judge = (story) => story.map(([mine, ...answer], i) => ({ key: `t${i + 1}`, complete: true, ...detectTurn({ user: read(mine), blocks: answer.flatMap(read) }, opts) }));
const ledgerOf = (turns) => merge(emptyLedger(), turns).ledger;
const named = { userNameSet: true };
// 턴을 하나씩 받으며 실제로 알림이 뜨는 턴을 모은다.
function live(turns) {
  let ledger = emptyLedger();
  const alerts = [];
  const shown = [];
  for (const t of turns) {
    ledger = merge(ledger, [t], { tailKnown: true }).ledger;
    const a = announce(ledger, t.key, { alerts, ...named });
    if (a && !a.quiet) {
      alerts.push(t.key);
      shown.push([t.key, !!a.card.link]);
    }
  }
  return { ledger, alerts, shown };
}

const turns = judge(demo.story);
test('시연: 정한 턴에서만 잡히고 강아지 사진과 인형은 빠진다', () => {
  const { evidence, counts } = summarize(ledgerOf(turns), named);
  const at = (id) => evidence[id].map((e) => e.turn);
  assert.equal(turns.length, 34);
  assert.deepEqual([at('name'), at('laugh'), at('blush'), at('avert')], [[4], [34], [21], [10]]);
  assert.ok(counts.gaze >= 5);
});
test('시연: 34턴 첫 웃음이 10턴과 이어지고 알림은 한 번이다', () => {
  const { ledger, alerts, shown } = live(turns);
  assert.deepEqual(shown, [['t10', false], ['t21', true], ['t34', true]]);
  const card = summarize(ledger, named).cards[0];
  assert.equal(card.link.key, 't10');
  assert.equal(card.link.far, true);
  assert.equal(card.link.laugh.mine, true);
  // 같은 턴을 다시 읽어도 알림과 카드가 늘지 않는다.
  const again = merge(ledger, [turns[33]], { tailKnown: true });
  assert.equal(again.changed, false);
  assert.equal(announce(again.ledger, 't34', { alerts, ...named }), null);
  assert.equal(summarize(again.ledger, named).cards.length, 4);
});
test('시연: 21턴 첫 홍조가 17턴 내 홍조와 이어지고, 먼저 부르지 않은 이름은 이어지지 않는다', () => {
  const { cards } = summarize(ledgerOf(turns), named);
  const by = (id) => cards.find((c) => c.items.some((f) => f.action === id)).link;
  assert.deepEqual([by('blush').action, by('blush').key, by('blush').own.mine], ['blush', 't17', true]);
  assert.equal(by('name'), null);
  assert.deepEqual(cards.filter((c) => c.link).map((c) => c.key), ['t34', 't21']);
});
test('시연: 앞 장면이 없으면 첫 웃음 카드다', () => {
  const { ledger, shown } = live(judge(demo.withoutScene));
  assert.deepEqual(shown.at(-1), ['t34', false]);
  assert.equal(summarize(ledger, named).cards[0].link, null);
});
test('앞 장면을 지우면 연결이 풀리고, 웃음을 지우면 카드가 사라진다', () => {
  const cut = (n) => summarize(ledgerOf(turns.filter((_, i) => i !== n - 1)), named).cards;
  assert.equal(cut(10)[0].link, null);
  assert.ok(!cut(34).some((c) => c.items.some((f) => f.action === 'laugh')));
});

const T = (key, ids, more) => ({ key, complete: true, nameKnown: true, hits: Object.fromEntries(ids.map((id) => [id, { quote: key + id, kind: 'action' }])), ...more });
const filler = (n) => Array.from({ length: n }, (_, i) => T(`f${i}`, []));
const SCENE = { scene: { laugh: { quote: 'a', kind: 'action' }, quote: 'b', kind: 'action' } };
test('턴 번호와 상관없이 가장 가까운 앞 장면과 잇는다', () => {
  const [card] = summarize(ledgerOf([T('a', [], SCENE), T('b', [], SCENE), T('c', []), T('d', ['laugh']), T('e', ['laugh'])]), named).cards;
  assert.deepEqual([card.key, card.link.key, card.link.far], ['d', 'b', false]);
});
test('같은 턴의 두 처음은 카드 한 장이다', () => {
  const { cards } = summarize(ledgerOf([T('a', ['blush', 'avert'], SCENE)]), named);
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0].items.map((f) => f.action), ['blush', 'avert']);
});
test('시선 돌림은 내 웃음을 보다가 돌린 때만 설렌 순간이 된다', () => {
  const cards = (...t) => summarize(ledgerOf(t), named).cards.map((c) => c.key);
  assert.deepEqual(cards(T('a', ['avert']), T('b', ['gaze', 'avert'])), []);
  assert.deepEqual(cards(T('a', ['avert']), T('b', ['gaze', 'avert'], SCENE), T('c', ['gaze', 'avert'], SCENE)), ['b']);
  assert.deepEqual(cards(T('a', ['gaze', 'avert'], { ...SCENE, tense: true })), []);
});
test('초반 5턴과 직전 알림 뒤 5턴은 조용히 저장한다', () => {
  assert.equal(announce(ledgerOf([...filler(4), T('x', ['laugh'])]), 'x').quiet, true);
  assert.equal(announce(ledgerOf([...filler(5), T('x', ['laugh'])]), 'x').quiet, false);
  const near = (gap) => announce(ledgerOf([...filler(6), T('p', ['blush']), ...Array.from({ length: gap }, (_, i) => T(`g${i}`, [])), T('x', ['laugh'])]), 'x', { alerts: ['p'] }).quiet;
  assert.equal(near(4), true);
  assert.equal(near(5), false);
});
test('거절이나 위협이 있는 턴은 조용히 저장하고 해금하지 않는다', () => {
  assert.equal(detectTurn({ blocks: [S('하지 마.'), A('피식 웃는다.')] }, opts).tense, true);
  assert.equal(detectTurn({ blocks: [S('싫어하는 건 아니에요.')] }, opts).tense, undefined);
  const a = announce(ledgerOf([...filler(6), T('s', [], SCENE), T('x', ['laugh'], { tense: true })]), 'x');
  assert.equal(a.quiet, true);
  assert.equal(a.card.link, null);
});

const mine = (user, blocks = [S('네.')], o = opts) => detectTurn({ user, blocks }, o).mine || {};
for (const [name, user, blocks, want] of [
  ['성을 뺀 이름', [S('서아야, 여기 봐.')], undefined, true],
  ['이름과 씨', [S('한서아 씨는 안 추워요?')], undefined, true],
  ['이름만 부름', [S('서아!')], undefined, true],
  ['이름을 물음', [S('이름이 서아?')], undefined, false],
  ['다른 말 속의 이름', [S('서아네 가게가 여기구나.')], undefined, false],
  ['지문에 적힌 이름', [A('서아, 그 이름을 떠올린다.')], undefined, false],
  ['상대가 스스로 말함', [S('네.')], [S('서아야, 정신 차려.')], false],
]) test(`내가 부른 이름: ${name}`, () => assert.equal(!!mine(user, blocks).name, want));

for (const [name, user, blocks, want] of [
  ['내 지문', [A('얼굴이 빨개진다.')], undefined, true],
  ['괄호로 쓴 동작', [S('(볼이 붉어지며) 아니에요.')], undefined, true],
  ['상대 지문의 내 얼굴', [S('아니에요.')], [A('당신의 얼굴이 붉어진 걸 알아챈다.')], true],
  ['내레이션의 붉어진 볼', [S('아니에요.')], [N('서아가 당신의 붉어진 볼을 바라본다.')], true],
  ['내가 쓴 상대의 홍조', [A('너의 얼굴이 빨개졌다.')], undefined, false],
  ['상대의 이름으로 쓴 홍조', [A('서아의 볼이 붉어졌다.')], undefined, false],
  ['대사로만 말함', [S('얼굴이 빨개졌네요.')], undefined, false],
  ['붉어지지 않음', [A('얼굴이 붉어지지 않는다.')], undefined, false],
  ['상대의 홍조', [S('네.')], [A('볼이 붉어진다.')], false],
  ['나를 보며 붉어진 상대', [S('네.')], [A('당신의 얼굴을 보며 볼이 붉어진다.')], false],
]) test(`내 홍조: ${name}`, () => assert.equal(!!mine(user, blocks).blush, want));

const MINE = (id, more) => ({ mine: { [id]: { quote: 'm', kind: 'speech', mine: true } }, ...more });
const linkAt = (list, key) => summarize(ledgerOf(list), named).cards.find((c) => c.key === key).link;
test('이름과 홍조는 내가 처음 한 때와 잇는다', () => {
  for (const id of ['name', 'blush']) {
    const link = linkAt([T('a', []), T('b', [], MINE(id)), T('c', [], MINE(id)), T('d', [id])], 'd');
    assert.deepEqual([link.action, link.key, link.own.quote], [id, 'b', 'm']);
  }
});
test('같은 턴이나 나중에 한 것, 다른 행동과는 잇지 않는다', () => {
  assert.equal(linkAt([T('a', ['name'], MINE('name')), T('b', [])], 'a'), null);
  assert.equal(linkAt([T('a', ['name']), T('b', [], MINE('name'))], 'a'), null);
  assert.equal(linkAt([T('a', [], MINE('blush')), T('b', ['name'])], 'b'), null);
});
test('거절이나 위협이 있는 턴은 이름과 홍조도 잇지 않는다', () => {
  assert.equal(linkAt([T('a', [], MINE('name', { tense: true })), T('b', ['name'])], 'b'), null);
  assert.equal(linkAt([T('a', [], MINE('name')), T('b', ['name'], { tense: true })], 'b'), null);
});
test('한 턴에 여럿이 이어지면 웃음, 이름, 홍조 순으로 하나만 잇는다', () => {
  const past = [T('a', [], { ...SCENE, ...MINE('name') }), T('b', [], MINE('blush'))];
  assert.equal(linkAt([...past, T('x', ['laugh', 'name', 'blush'])], 'x').action, 'laugh');
  assert.equal(linkAt([...past, T('x', ['name', 'blush'])], 'x').action, 'name');
});
