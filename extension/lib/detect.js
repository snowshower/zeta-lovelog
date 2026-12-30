// 행동 5종 규칙 감지. DOM과 저장소를 모르는 순수 함수만 둔다.
// 입력 턴: { blocks: [{ kind: 'speech' | 'action' | 'narration', text }] } (사용자 블록은 넣지 않는다)
// 모호하면 세지 않는다. 결과의 각 항목은 원문 근거 구절을 함께 가진다.
(function (root) {
  'use strict';

  const ACTIONS = [
    { id: 'name', label: '이름 부름' },
    { id: 'laugh', label: '웃음' },
    { id: 'blush', label: '홍조' },
    { id: 'avert', label: '시선 돌림' },
    { id: 'gaze', label: '바라봄' },
  ];

  // 사용자 이름이 '.'처럼 글자가 아니면 문장 부호와 섞이므로 먼저 이 표시로 바꿔 둔다.
  const MARK = '\uE000';

  const USER_WORDS = [MARK, '당신', '너', '네', '니', '유저'];
  // 상대의 지문에 나오는 '나'는 상대 자신이다.
  const PRONOUNS = ['그녀', '그', '그 애', '그애', '나', '내'];
  const OTHERS = [
    '손님', '동료', '친구', '남자', '여자', '남학생', '여학생', '학생', '선생님', '교수', '점장', '사장',
    '직원', '알바생', '아이', '꼬마', '엄마', '아빠', '어머니', '아버지', '언니', '오빠', '누나', '형', '동생',
    '선배', '후배', '사람', '사람들', '강아지', '고양이', '할머니', '할아버지', '아저씨', '아주머니', '행인',
  ];
  const THINGS =
    '사진|인형|강아지|고양이|영상|화면|휴대폰|핸드폰|폰|티비|TV|책|메뉴판|거울|창밖|창문|하늘|바닥|천장|커피|컵|잔|음료|케이크|가방|시계|문|자리|풍경|바다|노을|꽃';

  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alt = (words) => words.filter(Boolean).sort((a, b) => b.length - a.length).map(esc).join('|');

  // '한서아'처럼 성이 붙은 이름은 '서아'로도 불린다.
  function nameForms(name) {
    const n = (name || '').trim();
    if (!n) return [];
    return /^[가-힣]{3}$/.test(n) ? [n, n.slice(1)] : [n];
  }

  const hasLetters = (s) => /[가-힣A-Za-z]/.test(s || '');

  function markUser(text, alias) {
    if (!alias || hasLetters(alias)) return text;
    return text.replace(new RegExp(`(^|\\s)${esc(alias)}(?=(?:의|에게|한테|을|를|이|가|은|는|과|와|도)?\\s)`, 'g'), `$1${MARK}`);
  }

  function sentences(text) {
    const out = [];
    const re = /[^.!?…。\n]+[.!?…。]*/g;
    let m;
    while ((m = re.exec(text))) {
      const s = m[0].trim();
      if (s) out.push(s);
    }
    return out;
  }

  const PATTERNS = {
    laugh:
      /웃(?:었|으며|으면서|으시|더니|고|다가|어|으|는(?!\s*(?:얼굴|모습|표정|건|것|걸|게|사진)))|(?:웃음|미소)(?:을|를|이|가)?\s*(?:[가-힣]+\s)?(?:터|짓|지으|지었|흘리|흘렸|흘린|띠|띤|띄|머금|번지|번진|번졌|새어|나왔|나온|걸리|걸린|스치|스친|떠오)|코웃음|피식|키득|킥킥|큭큭|입꼬리(?:가|를)?[^,.]{0,10}(?:올라|올리|올렸|휘어)/g,
    blush:
      /(?:얼굴|볼|뺨|양볼|두 볼|귀|귓불|귓볼|귓가|귓바퀴|목덜미|콧등)[^,.]{0,16}?(?:붉|빨개|빨갛|빨갰|발개|발그레|발갛|달아오|달아올|홍조|상기|물들)|홍조(?:가|를)/g,
    avert:
      /(?:시선|눈길|눈)(?:을|를|만)?[^,.]{0,12}?(?:돌리|돌려|돌렸|돌린|피하|피해|피했|피한|거두|거둬|거뒀|거둔|떨구|떨궈|떨궜|떨군|떨어뜨|내리깔|깔았|깐 )/g,
    gaze:
      /바라[보봤본봐볼]|쳐다[보봤본봐볼]|올려다[보봤본봐볼]|내려다[보봤본봐볼]|들여다[보봤본봐볼]|돌아[보봤본봐]|응시|(?:빤히|힐끗|흘끗|힐끔|흘끔|슬쩍|지그시|가만히|물끄러미)\s*(?:보|봤|본|봐)|눈을?\s*(?:맞추|맞춰|맞췄|마주)|눈이\s*마주|시선이[^,.]{0,24}머[무물문]/g,
  };

  function negated(sentence, start, end) {
    const before = sentence.slice(0, start);
    const after = sentence.slice(start, end + 14);
    if (/(?:^|\s)(?:안|못)\s*$/.test(before)) return true;
    const clause = after.split(/[,.!?…]/)[0];
    return (
      /(?:지|지는|지도|진|질)\s*(?:않|못|말|마)/.test(clause) ||
      /(?:기|음|웃음|미소|홍조|기색)(?:은|는|이|가|도|기)?\s*(?:커녕|없|사라)/.test(clause)
    );
  }

  // 가정, 의도, 추측, 회상은 지금 일어난 사건이 아니다.
  function unreal(sentence, start, end) {
    const clause = sentence.slice(start, end + 14).split(/[,.!?…]/)[0];
    if (/(?:으면|하면|보면|리면|추면|지면|다면)(?!서)/.test(clause)) return true;
    if (/(?:려다|려고|려 했|려는|뻔|싶|것 같|듯|척|을까|ㄹ까|참[으는았])/.test(clause)) return true;
    return /(?:어제|예전|지난번|지난주|작년|그때|옛날|어릴 적|언젠가|만약|상상)/.test(sentence.slice(0, start));
  }

  function makeContext(opts) {
    const chars = nameForms(opts.characterName);
    const users = hasLetters(opts.userName) ? nameForms(opts.userName) : opts.userName ? [MARK] : [];
    // 대화 속 호칭으로 표시되는 이름. 부름 판정에는 쓰지 않고 대상과 주체를 가릴 때만 쓴다.
    const aliases = [...users, ...(hasLetters(opts.userAlias) ? nameForms(opts.userAlias) : [])];
    const subject = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(${alt([...chars, ...aliases, ...USER_WORDS, ...PRONOUNS, ...OTHERS])})(?:이?(?:이|가|은|는|도|께서)(?=[\\s,])|(?:이|가)?의(?=\\s)|(?=\\s(?:얼굴|볼|뺨|귀|귓|눈|시선|입꼬리|목덜미)))`,
      'g'
    );
    const kindOf = (w) => {
      if (chars.includes(w) || PRONOUNS.includes(w)) return 'character';
      if (aliases.includes(w) || USER_WORDS.includes(w)) return 'user';
      return 'other';
    };
    const me = alt([...aliases, ...USER_WORDS]);
    // '그 웃음을 본다', '.을 문득 본다'처럼 목적어가 나일 때만 흔한 동사 '보다'를 바라봄으로 인정한다.
    const seen = '(?:얼굴|눈|눈동자|옆얼굴|표정|모습|뒷모습|반응|미소|웃음)';
    const look = new RegExp(
      `(?:(?:^|[\\s,'"“”‘’(*])(?:${me})(?:의\\s*${seen})?|(?:그|저|이)\\s(?:사람|${seen})|상대|뒷모습)(?:을|를)\\s(?:[가-힣]+\\s){0,4}?(?:보(?!여|이|내|관|호)|본|봤|훑|살피|살핀)`,
      'g'
    );
    return { chars, users, subject, kindOf, me, look };
  }

  // 행동 앞에 놓인 가장 가까운 주어. '당신이 웃는 모습을'처럼 다른 말을 꾸미는 절의 주어는 건너뛴다.
  function actorAt(ctx, sentence, index, carried) {
    ctx.subject.lastIndex = 0;
    const found = [];
    const subjects = [];
    let m;
    while ((m = ctx.subject.exec(sentence)) && m.index < index) subjects.push(m);
    for (let i = 0; i < subjects.length; i += 1) {
      m = subjects[i];
      // '당신의 얼굴을 바라본다'의 '당신'은 행동 주체가 아니라 목적어의 소유자다.
      const rest = sentence.slice(m.index + m[0].length, i + 1 < subjects.length ? subjects[i + 1].index : index);
      const possessive = m[0].endsWith('의') || !/(?:이|가|은|는|도|께서)$/.test(m[0]);
      if (possessive && /(?:을|를|에|에게|와|과|쪽|로)\s/.test(rest + ' ')) continue;
      if (!possessive && /(?:는|은|던|한|린|난|운|본|준)\s*(?:모습|얼굴|말|걸|것|게|쪽|표정|순간|동안|사이|소리|손|이야기)/.test(rest)) continue;
      found.push(ctx.kindOf(m[1]));
    }
    return found.length ? found[found.length - 1] : carried;
  }

  function lastSubject(ctx, sentence, carried) {
    return actorAt(ctx, sentence, sentence.length, carried);
  }

  const hasOther = (s) => new RegExp(`(?:${alt(OTHERS)})(?:을|를|에게|한테|와|과|랑|의|\\s쪽)`).test(s);

  function towardMe(ctx, action, sentence, start, end) {
    const before = sentence.slice(0, start);
    const meObject = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(?:${ctx.me})(?:를|을|에게|한테|와|과|랑|(?:의)?\\s*(?:쪽|얼굴|눈|눈동자|옆얼굴|표정|모습|뒷모습|손)[^\\s,.]{0,3}|(?:이|가)\\s[^,.]{0,12}(?:는|은|던|한|린|난)\\s*(?:모습|얼굴|표정|쪽)(?:을|를|으로))`
    );
    if (action === 'laugh') {
      if (/비웃/.test(sentence.slice(Math.max(0, start - 1), end))) return false;
      if (new RegExp(`(?:${THINGS})[^,.]{0,14}(?:보며|보고|보면서|보다가|보더니|보는|본|바라보며|때문|에|속)`).test(before)) return false;
      return !hasOther(before);
    }
    if (action === 'blush') return true;
    if (action === 'avert') {
      const span = before.slice(-14) + sentence.slice(start, end);
      if (new RegExp(`(?:${ctx.me})(?:에게|한테|\\s*쪽|을 향|를 향)(?!서)`).test(span)) return false;
      // '다시 홀 쪽으로 시선을 돌린다'처럼 하던 일로 돌아가는 시선은 나를 피한 것이 아니다.
      if (/다시\s[^,.]{0,12}(?:쪽으로|에게로|으로|로)\s*$/.test(before)) return false;
      // '시선을 돌려 다음 손님을 맞는다'처럼 볼일을 보러 옮긴 시선도 마찬가지다.
      if (/^(?:고|며|면서)?\s*(?:다음|다른)\s(?:손님|사람|주문|차례)/.test(sentence.slice(end))) return false;
      if (new RegExp(`(?:${THINGS}|${alt(OTHERS)})(?:에서|에게서|한테서)\\s*$`).test(before)) return false;
      return true;
    }
    // gaze: 대상이 나라고 적혀 있거나, 서로 눈이 마주친 경우만 센다.
    const local = before.split(/,/).slice(-2).join(',');
    if (hasOther(local)) return false;
    if (meObject.test(local + sentence.slice(start, end))) return true;
    return /^눈/.test(sentence.slice(start, end)) && !new RegExp(`(?:${THINGS})(?:와|과)`).test(local);
  }

  function clip(s, alias) {
    const t = s.replaceAll(MARK, alias || '').replace(/\s+/g, ' ').trim();
    return t.length > 90 ? t.slice(0, 89) + '…' : t;
  }

  function findNameCall(ctx, text, alias) {
    if (!ctx.users.length) return null;
    const re = new RegExp(
      `(?:^|[^가-힣A-Za-z0-9])(?:${alt(ctx.users)})(?:(?:아|야)(?=$|[^가-힣])|\\s?(?:씨|님)(?:은|는|이|가|도)(?=\\s)|(?:이|\\s?(?:씨|님|군|양|선배|선배님|오빠|형|누나|언니))?(?=\\s*(?:$|[,.!?~…"”’])))`,
      'g'
    );
    for (const s of sentences(markUser(text, alias))) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s))) {
        // '이름이 민수야?'는 부른 것이 아니라 이름을 말한 것이다.
        if (/이름(?:이|은|을)?\s*$/.test(s.slice(0, m.index + 1))) continue;
        // 기호 이름은 문장 끝 부호와 헷갈리므로 호칭이 붙었을 때만 인정한다.
        if (m[0].includes(MARK) && !/(?:씨|님|군|양|선배|오빠|형|누나|언니)/.test(m[0])) continue;
        return clip(s, alias);
      }
    }
    return null;
  }

  function detectTurn(turn, opts) {
    const ctx = makeContext(opts || {});
    const hits = {};
    // 내 이름이 없으면 0회가 아니라 '판정하지 않음'이다.
    const nameKnown = ctx.users.length > 0;
    let narrationSubject = null;
    // 조연의 말풍선은 관찰 대상이 아니다.
    const observed = (b) => !b.speaker || !opts.characterName || nameForms(b.speaker).some((n) => ctx.chars.includes(n));

    for (const block of turn.blocks || []) {
      if (block.kind === 'speech') {
        if (!observed(block)) continue;
        const quote = !hits.name && findNameCall(ctx, block.text, opts.userAlias || opts.userName);
        if (quote) hits.name = { quote, kind: block.kind };
        continue;
      }
      // 상대 말풍선 속 지문의 생략된 주어는 상대다. 독립 내레이션은 주어가 나올 때까지 보류한다.
      let carried = block.kind === 'action' && observed(block) ? 'character' : narrationSubject;
      for (const s of sentences(markUser(block.text, opts.userAlias))) {
        for (const action of ['laugh', 'blush', 'avert', 'gaze']) {
          if (hits[action]) continue;
          const matches = [...s.matchAll(PATTERNS[action])];
          const looks = action === 'gaze' ? [...s.matchAll(ctx.look)] : [];
          for (const m of [...looks, ...matches]) {
            const start = m.index;
            const end = start + m[0].length;
            if (negated(s, start, end) || unreal(s, start, end)) continue;
            if (actorAt(ctx, s, start, carried) !== 'character') continue;
            if (!looks.includes(m) && !towardMe(ctx, action, s, start, end)) continue;
            hits[action] = { quote: clip(s, opts.userAlias), kind: block.kind };
            break;
          }
        }
        carried = lastSubject(ctx, s, carried);
      }
      if (block.kind === 'narration') narrationSubject = carried;
    }
    return { hits, nameKnown };
  }

  const api = { ACTIONS, detectTurn, hasLetters, sentences };
  root.SJ = Object.assign(root.SJ || {}, { detect: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
