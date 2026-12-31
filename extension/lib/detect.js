// 행동 규칙 감지. DOM과 저장소를 모르는 순수 함수만 둔다.
// 입력 턴: { user: [{ kind, text }], blocks: [{ kind: 'speech' | 'action' | 'narration', text }] }
// 사용자가 쓴 글(user)은 내 웃음, 내 홍조, 내가 부른 이름을 찾을 때만 쓰고 횟수로 세지 않는다.
// 모호하면 세지 않는다. 결과의 각 항목은 원문 근거 구절을 함께 가진다.
(function (root) {
  'use strict';

  const ACTIONS = [
    { id: 'name', label: '이름 부름' },
    { id: 'laugh', label: '웃음' },
    { id: 'face', label: '표정 변화' },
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

  // 일하다가 눈을 두는 곳. 여기로 옮긴 시선은 나를 피한 것으로 보지 않는다.
  const WORK =
    '모니터|화면|포스기|계산대|카운터|키보드|노트북|서류|장부|메뉴판|주문서|책|일|업무|작업|휴대폰|핸드폰|폰|티비|TV';
  const HURRY = /당황|황급|급히|얼른|재빨|서둘|휙|홱|화들짝|놀라|붉어|붉히/;
  // 상대를 볼 때 목적어로 적히는 것
  const SEEN = '(?:얼굴|눈|눈동자|옆얼굴|표정|모습|뒷모습|옆모습|반응|미소|웃음|동선|입|입술|입가)';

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
    return text.replace(new RegExp(`(^|\\s)${esc(alias)}(?=(?:의|에게|한테|을|를|이|가|은|는|과|와|도)?\\s)`, 'g'), `$1${MARK}`)
      // '. 이 웃었다'처럼 조사가 떨어져 적히기도 한다.
      .replace(new RegExp(`${MARK}\\s(?=(?:의|에게|을|를|이|가|은|는)\\s)`, 'g'), MARK);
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
      /웃(?:자(?![고는])|었|으며|으면서|으시|더니|고|다가|어|으|는(?!\s*(?:얼굴|모습|표정|건|것|걸|게|사진)))|(?:웃음|미소)(?:을|를|이|가)?\s*(?:[가-힣]+\s)?(?:터|짓|지으|지었|흘리|흘렸|흘린|띠|띤|띄|머금|번지|번진|번졌|새어|나왔|나온|걸리|걸린|스치|스친|떠오)|코웃음|피식|키득|킥킥|큭큭|입꼬리(?:가|를)?[^,.]{0,10}(?:올라|올리|올렸|휘어)/g,
    blush:
      /(?:얼굴|볼|뺨|양볼|두 볼|귀|귓불|귓볼|귓가|귓바퀴|목덜미|콧등)[^,.]{0,16}?(?:붉|빨개|빨갛|빨갰|발개|발그레|발갛|달아오|달아올|홍조|상기|물들)|홍조(?:가|를)/g,
    avert:
      /(?:시선|눈길|눈)(?:을|를|만)?[^,.]{0,12}?(?:돌리|돌려|돌렸|돌린|피하|피해|피했|피한|거두|거둬|거뒀|거둔|떨구|떨궈|떨궜|떨군|떨어뜨|내리깔|깔았|깐 )|(?:시선|눈길)(?:을|를)\s(?:[가-힣]+\s)?(?:내리|내렸|내린|내려(?!다))|고개를\s(?:휙|홱|급히|황급히|얼른|재빨리)\s?(?:돌리|돌려|돌렸|돌린)/g,
    gaze:
      /바라[보봤본봐볼]|쳐다[보봤본봐볼]|올려다[보봤본봐볼]|내려다[보봤본봐볼]|들여다[보봤본봐볼]|돌아[보봤본봐]|지켜[보봤본봐볼]|훔쳐[보봤본봐볼]|살펴[보봤본봐볼]|응시|주시(?=하|했|한)|관찰(?=하|했|한)|살피|살폈|살핀|훑|포착|(?:시선|힐끔|힐끗|흘끗|흘끔|슬쩍)[^,.]{0,24}확인(?=하|했|한)|(?:빤히|힐끗|흘끗|힐끔|흘끔|슬쩍|지그시|가만히|물끄러미)\s*(?:보|봤|본|봐)|눈을?\s*(?:맞추|맞춰|맞췄|마주)|(?:눈|시선)이\s*마주|(?:시선|눈길|눈동자)[이가은는도][^,.]{0,24}(?:머[무물문]|향[하했한해]|쏠[리렸린]|꽂[히혔힌]|흘러)/g,
  };

  // 붉어짐 말고도 얼굴에 드러난 변화. 붉어짐은 blush로 따로 찾고 셀 때 합친다.
  PATTERNS.face =
    /입꼬리(?:가|를)\s?(?:[가-힣]+\s)?(?:씰룩|떨[리렸린])|(?:볼|뺨|양볼|두 볼)(?:을|를|이)\s?(?:[가-힣]+\s)?(?:부풀|빵빵)|(?:입술|입)(?:을|를|이|가)\s?(?:[가-힣]+\s)?(?:깨물|깨문|삐죽|씰룩|내밀|내민|달싹|꾹 다물|앙다물)|눈(?:이|을|가|동자가)?\s?(?:[가-힣]+\s)?(?:커지|커졌|커진|커다래|동그래|동그랗|휘둥그레|흔들[리렸린])|(?:미간|눈썹|눈살)(?:이|을|가)\s?(?:[가-힣]+\s)?(?:좁[히혀혔아]|찌푸|찡그|구[기겨겼]|올라|치켜|꿈틀)|(?:얼굴|표정)(?:이|을)\s?(?:[가-힣]+\s)?(?:얼어붙|굳[어었은]|풀[리렸린]|풀어|일그러|찡그|찌푸|흔들[리렸린])|(?:당황|당혹|놀란|놀라|부끄러)[가-힣]*\s(?:표정|얼굴|기색|눈빛)/g;
  // 횟수로 세지 않고 심박수에만 쓰는 동요.
  PATTERNS.flutter =
    /말끝(?:을|이)\s?(?:[가-힣]+\s)?흐[리려렸]|말 끝(?:을|이)\s?(?:[가-힣]+\s)?흐[리려렸]|말을\s?더듬|헛기침|(?:심장|가슴)(?:이|은|도)\s(?:[가-힣]+\s){0,3}?(?:뛰|뛴|두근|쿵|철렁|내려앉|요동)|두근거[리렸]|숨을\s?(?:[가-힣]+\s)?(?:멈추|멈췄|삼키|삼켰|들이켜|들이켰)|(?:화|분노|짜증|울화|열)(?:가|이)\s?(?:[가-힣]+\s)?(?:치밀|치민|끓어|솟구|폭발)|목소리(?:가|는)\s?(?:[가-힣]+\s){0,3}?(?:낮아[졌진]|떨[리렸린]|갈라[졌진]|높아[졌진])|당황(?=하|했|한|해)|허둥|머뭇|만지작거/g;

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
    // '웃어보라는 소리', '눈을 마주치거나', '마주칠 수도'는 일어난 일이 아니다.
    if (/거나|겠지|텐데|(?:보라|으라|달라)(?:는|고|며)|칠 수(?!밖에 없었)/.test(clause)) return true;
    if (/(?:(?<![올내])려다|려고|려 했|려는|뻔|싶|것 같|듯|척|을까|ㄹ까|참[으는았])/.test(clause)) return true;
    return /(?:어제|예전|지난번|지난주|작년|그때|옛날|어릴 적|언젠가|만약|상상)/.test(sentence.slice(0, start));
  }

  function makeContext(opts, mine) {
    const userWords = mine ? [MARK, '나', '내', '저', '제'] : USER_WORDS;
    const pronouns = mine ? ['그녀', '그', '그 애', '그애', '당신', '너', '네', '니'] : PRONOUNS;
    const chars = nameForms(opts.characterName);
    const users = hasLetters(opts.userName) ? nameForms(opts.userName) : opts.userName ? [MARK] : [];
    // 대화 속 호칭으로 표시되는 이름. 부름 판정에는 쓰지 않고 대상과 주체를 가릴 때만 쓴다.
    const aliases = [...users, ...(hasLetters(opts.userAlias) ? nameForms(opts.userAlias) : [])];
    const subject = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(${alt([...chars, ...aliases, ...userWords, ...pronouns, ...OTHERS])})(?:이?(?:이|가|은|는|도|께서)(?=[\\s,])|(?:이|가)?의(?=\\s)|(?=\\s(?:얼굴|볼|뺨|귀|귓|눈|시선|입꼬리|목덜미)))`,
      'g'
    );
    const kindOf = (w) => {
      if (chars.includes(w) || pronouns.includes(w)) return 'character';
      if (aliases.includes(w) || userWords.includes(w)) return 'user';
      return 'other';
    };
    const me = alt([...aliases, ...userWords]);
    // '그 웃음을 본다', '.을 문득 본다'처럼 목적어가 나일 때만 흔한 동사 '보다'를 바라봄으로 인정한다.
    const look = new RegExp(
      `(?:(?:^|[\\s,'"“”‘’(*])(?:${me})(?:의\\s*${SEEN}|\\s쪽)?|(?:그|저|이)\\s(?:사람|${SEEN})|상대|뒷모습|옆모습|동선)(?:을|를)\\s(?:[가-힣]+\\s){0,4}?(?:보(?!여|이|내|관|호)|본|봤|훑|살피|살핀)`,
      'g'
    );
    // '당신의 옆모습이 시야에 들어왔다', '서아의 시야에 당신이 잡혔다'
    const sight = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(?:${me})(?:의\\s*${SEEN})?(?:이|가)\\s(?:[가-힣]+\\s)?(?:시야|눈)에\\s(?:[가-힣]+\\s)?(?:들어[오왔온]|잡[히혔힌])|시야에[^.]{0,30}?\\s(?:${me})(?:의\\s*${SEEN})?(?:이|가)\\s(?:[가-힣]+\\s)?(?:들어[오왔온]|잡[히혔힌])`,
      'g'
    );
    // '바라보던 서아의 미간이', '뒷모습을 보며, 서아는'처럼 주어가 행동 뒤에 온다.
    const after = new RegExp(`^([가-힣]{0,4}?),?\\s(${alt([...chars, ...aliases, ...(mine ? [] : [MARK, '당신']), ...OTHERS])})(?:이?(?:이|가|은|는|도)|이?의)(?=[\\s,])`);
    // 나 말고 다른 사람. '저 남자', '남자들'은 누구인지 정하지 않는다.
    const people = new RegExp(`(그|저|이)?\\s?(?<![가-힣])(${alt([...aliases, ...userWords, ...OTHERS])})(?:이|가|은|는|을|를|에게|한테|의|와|과)(?=\\s)(?!\\s(?:없|적|많))`, 'g');
    return { chars, users, subject, kindOf, me, look, sight, after, people, past: '' };
  }

  // 행동 앞에 놓인 가장 가까운 주어. '당신이 웃는 모습을'처럼 다른 말을 꾸미는 절의 주어는 건너뛴다.
  function actorAt(ctx, sentence, index, carried, end) {
    if (end) {
      const next = sentence.slice(end).match(ctx.after);
      const word = next && sentence.slice(index, end) + next[1];
      if (word && (/(?:며|면서|고|다가|던|는)$/.test(word) || (word.charCodeAt(word.length - 1) - 0xac00) % 28 === 4)) return ctx.kindOf(next[2]);
    }
    ctx.subject.lastIndex = 0;
    const found = [];
    const subjects = [];
    let m;
    while ((m = ctx.subject.exec(sentence)) && m.index < index) subjects.push(m);
    for (let i = 0; i < subjects.length; i += 1) {
      m = subjects[i];
      // '당신의 얼굴을 바라본다'의 '당신'은 행동 주체가 아니라 목적어의 소유자다.
      const rest = sentence.slice(m.index + m[0].length, i + 1 < subjects.length ? subjects[i + 1].index : index);
      // '서아의 보랏빛 눈동자가 당신을 올려다본다'에서 보는 쪽은 서아다. 손이나 심장처럼 몸의 일부가 주어일 때도 같다.
      const body = /^\s?(?:[가-힣]+\s)?(?:눈|눈동자|눈길|시선|손|손끝|손가락|입술|미간|심장|가슴)(?:이|가|은|는|도)\s/.test(rest);
      const possessive = !body && (m[0].endsWith('의') || !/(?:이|가|은|는|도|께서)$/.test(m[0]));
      if (possessive && /(?:을|를|에|에게|와|과|쪽|로)\s/.test(rest + ' ')) continue;
      if (!possessive && /(?:는|은|던|한|린|난|운|본|준)\s*(?:모습|뒷모습|옆모습|동선|얼굴|말|걸|것|게|쪽|표정|순간|동안|사이|소리|손|이야기)/.test(rest)) continue;
      found.push(ctx.kindOf(m[1]));
    }
    return found.length ? found[found.length - 1] : carried;
  }

  function lastSubject(ctx, sentence, carried) {
    return actorAt(ctx, sentence, sentence.length, carried);
  }

  const hasOther = (s) => new RegExp(`(?:${alt(OTHERS)})(?:을|를|에게|한테|와|과|랑|의|\\s쪽)`).test(s);

  // '그를', '그의 뒷모습'의 '그'가 나인지. 바로 앞에 나온 사람이 남이면 그 사람이다.
  function himIsMe(ctx, before) {
    const last = [...(ctx.past + ' ' + before).matchAll(ctx.people)].filter((m) => !m[1]).at(-1);
    return !last || ctx.kindOf(last[2]) !== 'other';
  }

  function towardMe(ctx, action, sentence, start, end) {
    const before = sentence.slice(0, start);
    const meObject = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(?:${ctx.me})(?:를|을|에게|한테|와|과|랑|(?:의)?\\s*(?:웃는\\s)?(?:쪽|손|${SEEN})[^\\s,.]{0,3}|(?:이|가)\\s[^,.]{0,40}(?:는|은|던|한|린|난)\\s*(?:모습|뒷모습|옆모습|얼굴|표정|쪽)(?:을|를|으로))`
    );
    const himObject = new RegExp(`(?:^|\\s)(?:(?:그|그녀)(?:를|에게|한테|\\s?쪽|의\\s(?:[가-힣]+\\s)?${SEEN}(?:을|를|에))|(?:그|저)\\s(?:사람|남자|여자|${SEEN})(?:을|를|에게|\\s쪽)|(?:뒷모습|옆모습)(?:을|를))`);
    if (action === 'laugh') {
      if (/비웃/.test(sentence.slice(Math.max(0, start - 1), end))) return false;
      if (new RegExp(`(?:${THINGS})[^,.]{0,14}(?:보며|보고|보면서|보다가|보더니|보는|본|바라보며|때문|에|속)`).test(before)) return false;
      return !hasOther(before);
    }
    if (action === 'blush' || action === 'face' || action === 'flutter') return true;
    if (action === 'avert') {
      const span = before.slice(-14) + sentence.slice(start, end);
      if (new RegExp(`(?:${ctx.me})(?:에게|한테|\\s*쪽|을 향|를 향)(?!서)`).test(span)) return false;
      // '시선을 모니터로 돌렸다'는 일로 돌아간 것이다. 당황해서 급히 돌렸을 때만 센다.
      if (new RegExp(`(?:^|\\s)(?:${WORK})(?:\\s쪽)?(?:으로|로|에)\\s`).test(before.slice(-14) + sentence.slice(start, end)) && !HURRY.test(sentence)) return false;
      // '다시 홀 쪽으로 시선을 돌린다'처럼 하던 일로 돌아가는 시선은 나를 피한 것이 아니다.
      if (/다시\s[^,.]{0,12}(?:쪽으로|에게로|으로|로)\s*$/.test(before)) return false;
      // '시선을 돌려 다음 손님을 맞는다'처럼 볼일을 보러 옮긴 시선도 마찬가지다.
      if (/^(?:고|며|면서)?\s*(?:다음|다른)\s(?:손님|사람|주문|차례)/.test(sentence.slice(end))) return false;
      if (new RegExp(`(?:${THINGS}|${alt(OTHERS)})(?:에서|에게서|한테서)\\s*$`).test(before)) return false;
      return true;
    }
    // gaze: 대상이 나라고 적혀 있거나, 서로 눈이 마주친 경우만 센다.
    const found = sentence.slice(start, end);
    const near = before.split(',').at(-1);
    const mine = (part) => meObject.test(part + found) || (himObject.test(part + found) && himIsMe(ctx, before));
    // 바로 앞의 목적어가 나면, 앞 절에 손님이 나와도 나를 본 것이다.
    if (!hasOther(near) && mine(near)) return true;
    const local = before.split(/,/).slice(-2).join(',');
    if (hasOther(local)) return false;
    if (mine(local)) return true;
    return /^(?:눈을?\s*(?:맞|마주)|(?:눈|시선)이\s*마주)/.test(found) && !new RegExp(`(?:${THINGS})(?:와|과)`).test(local);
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

  // 문장 안에서 상대가 한 행동만 골라 위치와 함께 돌려준다.
  function matchesIn(ctx, action, s, carried) {
    const looks = action === 'gaze' ? [...s.matchAll(ctx.look), ...s.matchAll(ctx.sight)] : [];
    return [...looks, ...s.matchAll(PATTERNS[action])].filter((m) => {
      const start = m.index;
      const end = start + m[0].length;
      if (negated(s, start, end) || unreal(s, start, end)) return false;
      // 목적어까지 함께 잡은 경우에는 동사 자리에서 주어를 찾는다.
      const seen = looks.includes(m);
      const inSight = seen && /시야에|눈에/.test(m[0]);
      if (inSight) {
        // '당신이 시야에 들어왔다'의 '당신'은 보인 쪽이다. 시야의 주인을 찾는다.
        const owner = actorAt(ctx, s, start, carried);
        return (owner || carried) === 'character' || new RegExp(`(?:${alt(ctx.chars)})의\\s*$`).test(s.slice(0, start));
      }
      // '웃어? 뭐가 달라?'처럼 주어 없이 되묻는 말은 자기가 한 행동이 아니다.
      if (/\?\s*$/.test(s) && !actorAt(ctx, s, start, null, end)) return false;
      if (actorAt(ctx, s, seen ? end - 1 : start, carried, end) !== 'character') return false;
      if (seen && /(?:^|\s)(?:그|저|이)\s|^(?:뒷모습|옆모습|동선)/.test(m[0]) && !himIsMe(ctx, s.slice(0, start))) return false;
      return seen || towardMe(ctx, action, s, start, end);
    });
  }

  // 상대의 지문과 내레이션에 적힌 '당신이 웃자', '당신의 웃는 얼굴을' 같은 내 웃음.
  function myLaughs(ctx, s, carried) {
    if (/떠올|기억|기다|상상|그리워/.test(s)) return [];
    const noun = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(?:${ctx.me})(?:의|이|가)?\\s(?:(?![가-힣]*에\\s)[가-힣]+\\s)?(?:웃음|미소|웃는\\s(?:얼굴|모습|표정))(?:을|를|에|이|가)|웃는\\s(?:${ctx.me})(?:을|를)`,
      'g'
    );
    const verbs = [...s.matchAll(PATTERNS.laugh)].filter((m) => actorAt(ctx, s, m.index, carried) === 'user');
    return [...verbs, ...s.matchAll(noun)].filter((m) => !negated(s, m.index, m.index + m[0].length) && !unreal(s, m.index, m.index + m[0].length));
  }

  // '당신의 얼굴이 붉어진다', '당신의 붉어진 볼' 같은 내 홍조.
  function myBlushes(ctx, s, carried) {
    if (/떠올|기억|기다|상상|그리워/.test(s)) return [];
    const noun = new RegExp(
      `(?:^|[\\s,'"“”‘’(*])(?:${ctx.me})의\\s(?:[가-힣]+\\s)?(?:붉어진|붉은|빨개진|빨간|발그레한|달아오른|상기된)\\s(?:얼굴|볼|뺨|양볼|두 볼|귀|귓불|귓가|목덜미)`,
      'g'
    );
    const verbs = [...s.matchAll(PATTERNS.blush)].filter(
      // '당신의 얼굴을 보며 볼이 붉어진다'에서 붉어진 쪽은 내가 아니다.
      (m) => actorAt(ctx, s, m.index, carried) === 'user' && !/(?:을|를)\s[^,.]*(?:보|본|봤|만지|만진|감싸|감싼|쓰다듬|향)/.test(m[0])
    );
    return [...verbs, ...s.matchAll(noun)].filter((m) => !negated(s, m.index, m.index + m[0].length) && !unreal(s, m.index, m.index + m[0].length));
  }

  // 내가 직접 쓴 지문. 여기서는 '나'가 나이고 '너'와 '당신'은 상대다. 대사에 적힌 웃음소리는 세지 않는다.
  function inMyText(turn, opts, find) {
    const mine = makeContext(opts, true);
    for (const block of turn.user || []) {
      const parts = block.kind === 'action' ? [block.text] : [...block.text.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
      for (const s of parts.flatMap((t) => sentences(markUser(t, opts.userAlias)))) {
        if (find(mine, s, 'user').length) return { quote: clip(s, opts.userAlias), kind: 'action', mine: true };
      }
    }
    return null;
  }

  // 내가 대사에서 상대의 이름을 부른 문장.
  function myNameCall(turn, opts) {
    const ctx = { users: nameForms(opts.characterName) };
    for (const block of turn.user || []) {
      if (block.kind === 'action') continue;
      const quote = findNameCall(ctx, block.text.replace(/\([^)]*\)/g, ' '));
      if (quote) return { quote, kind: 'speech', mine: true };
    }
    return null;
  }

  // '내가 웃음 → 상대가 나를 봄 → 시선을 돌림'이 한 턴 안에서 이 순서로 나왔을 때만 장면으로 남긴다.
  function findScene(ctx, turn, opts, eachSentence) {
    let laugh = inMyText(turn, opts, myLaughs);
    let gazed = false;
    let scene = null;
    eachSentence((s, carried, kind) => {
      if (scene) return;
      const quote = clip(s, opts.userAlias);
      const events = [
        ...myLaughs(ctx, s, carried).map((m) => [m.index, 'laugh']),
        ...matchesIn(ctx, 'gaze', s, carried).map((m) => [m.index, 'gaze']),
        ...matchesIn(ctx, 'avert', s, carried).map((m) => [m.index, 'avert']),
      ].sort((a, b) => a[0] - b[0]);
      for (const [, type] of events) {
        if (type === 'laugh') laugh = laugh || { quote, kind };
        else if (type === 'gaze') gazed = gazed || !!laugh;
        else if (gazed) {
          scene = { laugh, quote, kind };
          return;
        }
      }
    });
    return scene;
  }

  // 위협이나 뚜렷한 거절이 있는 턴은 기록만 하고 설레는 연출을 하지 않는다.
  const TENSE = /협박|죽여|죽일|때리|때렸|피투성이|겁에 질|비명|하지 ?마[.!세요]|싫어(?!하)|싫다고|그만해|꺼져|만지지 마|손대지 마|소름|혐오|경멸/;

  function detectTurn(turn, given) {
    const opts = given || {};
    const ctx = makeContext(opts);
    const hits = {};
    // 내 이름이 없으면 0회가 아니라 '판정하지 않음'이다.
    const nameKnown = ctx.users.length > 0;
    // 조연의 말풍선은 관찰 대상이 아니다.
    const observed = (b) => !b.speaker || !opts.characterName || nameForms(b.speaker).some((n) => ctx.chars.includes(n));

    const walk = (visit) => {
      ctx.past = '';
      let narrationSubject = null;
      for (const block of turn.blocks || []) {
        if (block.kind === 'speech') continue;
        // 상대 말풍선 속 지문의 생략된 주어는 상대다. 독립 내레이션은 주어가 나올 때까지 보류한다.
        let carried = block.kind === 'action' && observed(block) ? 'character' : narrationSubject;
        for (const s of sentences(markUser(block.text, opts.userAlias))) {
          visit(s, carried, block.kind);
          carried = lastSubject(ctx, s, carried);
          ctx.past += ` ${s}`;
        }
        if (block.kind === 'narration') narrationSubject = carried;
      }
    };

    for (const block of turn.blocks || []) {
      if (block.kind !== 'speech' || !observed(block) || hits.name) continue;
      const quote = findNameCall(ctx, block.text, opts.userAlias || opts.userName);
      if (quote) hits.name = { quote, kind: block.kind };
    }
    let flutter = false;
    walk((s, carried, kind) => {
      for (const action of ['laugh', 'blush', 'face', 'avert', 'gaze']) {
        if (!hits[action] && matchesIn(ctx, action, s, carried).length) hits[action] = { quote: clip(s, opts.userAlias), kind };
      }
      flutter = flutter || matchesIn(ctx, 'flutter', s, carried).length > 0;
    });
    const out = { hits, nameKnown };
    const scene = hits.gaze && hits.avert && findScene(ctx, turn, opts, walk);
    if (scene) out.scene = scene;
    // 상대가 나중에 같은 것을 처음 해 주었을 때 이을 수 있게, 내가 먼저 한 것을 남긴다.
    const mine = {};
    const called = myNameCall(turn, opts);
    if (called) mine.name = called;
    let blushed = inMyText(turn, opts, myBlushes);
    walk((s, carried, kind) => {
      if (!blushed && myBlushes(ctx, s, carried).length) blushed = { quote: clip(s, opts.userAlias), kind };
    });
    if (blushed) mine.blush = blushed;
    if (called || blushed) out.mine = mine;
    if (TENSE.test((turn.blocks || []).map((b) => b.text).join(' '))) out.tense = true;
    if (flutter) out.flutter = true;
    return out;
  }

  const api = { ACTIONS, detectTurn, hasLetters, nameForms, sentences };
  root.SJ = Object.assign(root.SJ || {}, { detect: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
