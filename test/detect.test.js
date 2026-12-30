// 예문은 모두 새로 쓴 가상 문장이다. 실제 대화를 넣지 않는다.
const test = require('node:test');
const assert = require('node:assert/strict');
const { detectTurn } = require('../extension/lib/detect.js');

const opts = { characterName: '한서아', userName: '김지훈' };
const A = (text) => ({ kind: 'action', text });
const N = (text) => ({ kind: 'narration', text });
const S = (text) => ({ kind: 'speech', text });
const run = (blocks, o = opts) => Object.keys(detectTurn({ blocks }, o).hits).sort();

const cases = [
  ['지문의 생략된 주어는 상대', [A('피식 웃으며 컵을 내려놓는다.')], ['laugh']],
  ['얼굴 보기와 눈맞춤은 한 번', [A('당신의 얼굴을 바라본다. 이내 눈이 마주친다.')], ['gaze']],
  ['내가 웃고 상대가 보다 시선을 돌림', [N('당신이 웃자, 서아는 당신을 바라보다가 이내 시선을 돌렸다.')], ['avert', 'gaze']],
  ['내레이션의 귀 끝 홍조', [N('서아의 귀 끝이 살짝 붉어졌다.')], ['blush']],
  ['여러 블록을 한 턴으로', [A('눈을 피한다.'), S('몰라.'), N('서아의 볼이 발그레하다.')], ['avert', 'blush']],
  ['꾸미는 절의 주어는 건너뜀', [N('서아는 당신이 웃는 모습을 빤히 바라봤다.')], ['gaze']],
  ['창밖으로 시선을 돌림', [A('창밖으로 시선을 돌린다.')], ['avert']],
  ['입꼬리가 올라감', [A('네 말에 입꼬리가 슬며시 올라간다.')], ['laugh']],
  ['주어가 다음 문장으로 이어짐', [N('서아가 고개를 들었다. 그리고 작게 웃었다.')], ['laugh']],

  ['문득 나를 봄', [A('책을 덮고 당신을 문득 본다.')], ['gaze']],
  ['얼굴을 훑음', [A('초록 눈이 당신의 얼굴을 천천히 훑는다.')], ['gaze']],
  ['상대의 미소를 봄', [A('그 미소를 본다.')], ['gaze']],
  ['웃음을 터뜨림', [A('작게 웃음을 터뜨린다.')], ['laugh']],
  ['코웃음', [A('어이없다는 듯 코웃음을 친다.')], ['laugh']],

  ['웃는 얼굴을 떠올림', [A('책방에서 본 그 웃는 표정.')], []],
  ['사진을 보는 중 올라간 입꼬리', [A('고양이 사진을 보는 서아의 입꼬리가 올라가 있다.')], []],
  ['볼일을 보러 시선을 옮김', [N('서아는 시선을 돌려 다음 손님의 책을 받아 든다.')], []],
  ['말을 돌리며 시선을 피함', [N('서아는 시선을 돌리며 다른 이야기를 꺼낸다.')], ['avert']],
  ['하던 일로 시선이 돌아감', [N('서아는 다시 서가 쪽으로 시선을 돌린다.')], []],
  ['정리된 자리를 봄', [A('정리된 자리를 본다.')], []],
  ['사용자가 웃음', [N('당신이 웃었다.')], []],
  ['사용자 얼굴이 붉어짐', [N('당신의 볼이 붉어졌다.')], []],
  ['이름으로 적힌 사용자', [N('지훈은 피식 웃었다.')], []],
  ['제3자가 웃음', [N('옆자리 손님이 웃었다.')], []],
  ['제3자를 바라봄', [A('옆자리 손님을 바라본다.')], []],
  ['주어 없는 내레이션은 보류', [N('작게 웃는 소리가 들렸다.')], []],
  ['웃지 않음', [A('전혀 웃지 않는다.')], []],
  ['시선을 피하지 않음', [A('시선을 피하지 않는다.')], []],
  ['입꼬리가 움직이지 않음', [A('입꼬리는 움직이지 않는다.')], []],
  ['입꼬리가 실룩임', [A('입꼬리가 실룩인다.')], []],
  ['웃음을 참음', [A('웃음을 참는다.')], []],
  ['웃을 뻔함', [A('하마터면 웃을 뻔했다.')], []],
  ['강아지 사진을 보고 웃음', [A('강아지 사진을 보며 피식 웃는다.')], []],
  ['인형을 안음', [A('인형을 품에 꼭 안는다.')], []],
  ['사물을 바라봄', [A('메뉴판을 바라본다.')], []],
  ['시선을 나에게 돌림', [A('당신에게 시선을 돌린다.')], []],
  ['대사 속 웃음 언급', [S('너 방금 웃었지?')], []],
  ['비웃음', [A('차갑게 비웃는다.')], []],
];
for (const [name, blocks, want] of cases) test(name, () => assert.deepEqual(run(blocks), want));

for (const [text, want] of [
  ['지훈아, 이거 봐.', ['name']],
  ['저기, 지훈 씨.', ['name']],
  ['고마워 김지훈!', ['name']],
  ['지훈 씨는 언제부터 읽었어요?', ['name']],
  ['이름이 지훈이야?', []],
  ['지훈이가 누군데?', []],
  ['난 서아야.', []],
]) test(`호명: ${text}`, () => assert.deepEqual(run([S(text)]), want));

test('지문 속 이름은 호명이 아니다', () => assert.deepEqual(run([N('지훈아, 하고 부르는 상상을 했다.')]), []));
test('내 이름 미설정이면 판정하지 않는다', () => {
  const r = detectTurn({ blocks: [S('지훈아, 안녕.')] }, { characterName: '한서아', userName: '' });
  assert.equal(r.nameKnown, false);
  assert.equal(r.hits.name, undefined);
});

test("표시 이름이 '.'이어도 대상과 주체를 구분한다", () => {
  const o = { characterName: '한서아', userName: '', userAlias: '.' };
  const r = detectTurn({ blocks: [A('.의 얼굴을 바라본다. 고개를 끄덕인다.')] }, o);
  assert.equal(r.hits.gaze.quote, '.의 얼굴을 바라본다.');
  assert.deepEqual(run([N('. 이 웃었다.'), N('.은 피식 웃었다.')], o), []);
});
test('조연의 말풍선은 세지 않는다', () => {
  assert.deepEqual(run([{ kind: 'action', speaker: '박도윤', text: '피식 웃는다.' }]), []);
  assert.deepEqual(run([{ kind: 'action', speaker: '서아', text: '피식 웃는다.' }]), ['laugh']);
});
test("기호 이름은 호칭이 붙었을 때만 부름이다", () => {
  const o = { characterName: '한서아', userName: '.', userAlias: '.' };
  assert.deepEqual(run([S('근데 . 씨는 자주 와요?')], o), ['name']);
  assert.deepEqual(run([S('안녕하세요. 어서 와요. 네.')], o), []);
});
test('시선이 내 얼굴에 머물면 바라봄이다', () => {
  assert.deepEqual(run([A('책장을 넘기던 시선이 당신의 얼굴에 한동안 머문다.')]), ['gaze']);
  assert.deepEqual(run([A('당신의 손을 보고 멈칫한다.')]), []);
});
