const test = require('node:test');
const assert = require('node:assert/strict');
const { sigOf, bodyOf, verdictOf } = require('../extension/lib/ai.js');

const turn = {
  key: 'm1',
  user: [{ kind: 'speech', text: '(살짝 웃으며) 고마워요.' }],
  blocks: [
    { kind: 'speech', text: '웃지 마세요. 볼이 붉어진 거 아니에요.', speaker: '한서아' },
    { kind: 'action', text: '서아가 지훈을 바라본다. 이내 시선을 창밖으로 던졌다.', speaker: '한서아' },
    { kind: 'narration', text: '말끝이 흐려졌다.' },
  ],
};
const rule = { hits: {}, nameKnown: true };
const E = (who, action, quote) => ({ who, action, quote });
const run = (events, more = {}) => verdictOf(turn, { events, tense: false, ...more }, { ...rule, ...more.rule });

test('지문에 있는 구절만 인정하고 그 문장을 근거로 남긴다', () => {
  const v = run([E('character', 'gaze', '지훈을  바라본다'), E('character', 'laugh', '환하게 웃는다')]);
  assert.deepEqual(v.hits, { gaze: { quote: '서아가 지훈을 바라본다.', kind: 'action' } });
});
test('입으로 한 말은 행동의 근거가 되지 않는다', () => {
  assert.deepEqual(run([E('character', 'blush', '볼이 붉어진')]).hits, {});
});
test('내 행동은 상대의 횟수에 들어가지 않는다', () => {
  assert.deepEqual(run([E('user', 'laugh', '살짝 웃으며')]).hits, {});
  assert.deepEqual(run([E('character', 'laugh', '살짝 웃으며')]).hits, {});
});
test('내 웃음, 바라봄, 시선 돌림이 이 순서일 때만 장면이 된다', () => {
  const [laugh, gaze, avert] = [E('user', 'laugh', '살짝 웃으며'), E('character', 'gaze', '바라본다'), E('character', 'avert', '시선을 창밖으로 던졌다')];
  const { scene } = run([avert, gaze, laugh]);
  assert.deepEqual(scene, { laugh: { quote: '살짝 웃으며', kind: 'action', mine: true }, quote: '이내 시선을 창밖으로 던졌다.', kind: 'action' });
  assert.equal(run([gaze, avert]).scene, undefined);
  assert.equal(run([laugh, avert]).scene, undefined);
});
test('이름은 규칙의 판정을 쓰고, 동요와 긴장은 표시만 한다', () => {
  const name = { quote: '지훈 씨!', kind: 'speech' };
  const v = run([E('character', 'flutter', '말끝이 흐려졌다')], { tense: true, rule: { hits: { name, laugh: name } } });
  assert.deepEqual([v.hits, v.flutter, v.tense], [{ name }, true, true]);
});
test('글이 바뀌면 표시도 바뀐다', () => {
  assert.equal(sigOf(turn), sigOf(structuredClone(turn)));
  assert.notEqual(sigOf(turn), sigOf({ ...turn, blocks: turn.blocks.slice(1) }));
});
test('이 턴의 글과 두 이름만 보낸다', () => {
  const body = bodyOf({ ...turn, complete: true }, { characterName: '한서아', userName: '지훈', userAlias: '지훈' });
  assert.deepEqual(Object.keys(body), ['turn', 'names']);
  assert.deepEqual(Object.keys(body.turn), ['user', 'blocks']);
  assert.deepEqual(body.names, { character: '한서아', user: '지훈' });
});
