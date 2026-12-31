// 제타 상위 페이지의 다이어리 패널. 채팅 프레임이 보낸 턴을 판정하고 방별 기록에 합친다.
(function () {
  'use strict';
  if (window.top !== window || document.getElementById('simjeung-root')) return;

  const { detect, ledger: L, ai: AI, config } = globalThis.SJ;
  // 시연 화면은 같은 코드를 쓰되 저장소와 메시지 통로만 바꿔 끼운다.
  const chrome = globalThis.SJ.bridge || globalThis.chrome;
  // 시연에서는 AI를 쓰지 않는다. 서버 주소가 없으면 메뉴도 나오지 않는다.
  const aiReady = !!AI && !globalThis.SJ.bridge && !!(config && config.aiEndpoint);
  // 페이지 글꼴과 구분되는 이름으로 등록한다. 시연도 같은 로컬 파일을 사용한다.
  const fontBase = typeof chrome.runtime.getURL === 'function'
    ? chrome.runtime.getURL('fonts/')
    : new URL('../fonts/', document.currentScript.src).href;
  for (const [family, file] of [['SJ Jangmi', 'NanumJangmi.woff2'], ['SJ Neuris', 'NanumNeuris.woff2']]) {
    const face = new FontFace(family, `url("${fontBase}${file}")`, {
      weight: '400', display: 'swap', sizeAdjust: family === 'SJ Neuris' ? '140%' : '120%',
      ascentOverride: '85%', descentOverride: '20%', lineGapOverride: '0%',
    });
    document.fonts.add(face);
    face.load().catch(() => console.warn('[러브로그] 글꼴을 불러오지 못했어요:', family));
  }
  const FIRST_TITLE = {
    name: '처음 내 이름을 부른 순간',
    laugh: '처음 웃은 순간',
    blush: '처음 얼굴을 붉힌 순간',
    avert: '내 웃음에 시선을 돌린 순간',
  };

  // 특별한 순간의 문구. 내가 먼저 한 것과 상대가 처음 해 준 것을 나란히 둔다.
  const SPECIAL = {
    laugh: { stamp: '첫 웃음', mine: '내가 웃었다', theirs: '웃었다' },
    name: { stamp: '첫 이름', mine: '내가 이름을 불렀다', theirs: '내 이름을 불렀다' },
    blush: { stamp: '첫 홍조', mine: '내가 얼굴을 붉혔다', theirs: '얼굴을 붉혔다' },
  };

  let current = null; // { id, record, snapshot }
  let openRow = null;
  let openCard = null;
  let page = 0; // PAGES의 순서. 펼친 쪽
  let collapsed = window.innerWidth < (chrome.openFrom || 1100);
  let stale = false;
  let jumpFailed = false;
  let away = false; // 장면으로 옮겨 가서 최신 대화가 화면 밖에 있다
  let jumpedFrom = null;
  let scan = null; // 지난 대화 읽기 상태: running | busy | stopped | failed
  const hasGap = (record) => record.ledger.turns.some((t) => t.gap);
  // 이름을 나중에 알아서 아직 호명을 찾아보지 않은 턴이 있다.
  let lastName = ''; // 가장 최근에 대화할 때 쓴 프로필 이름
  let effects = true; // 심박수 변화와 알림
  let beat = null; // 하트가 뛰는 중이면 { kind: 'stir' | 'first' | 'unlock', start }
  let aiCode = ''; // 저장된 초대 코드
  let aiDraft = '';
  let aiBusy = false;
  let aiNote = null; // 마지막으로 AI를 쓰지 못한 까닭: code | limit | down
  const waiting = new Set(); // AI의 판정을 기다리는 턴. 그동안은 규칙의 판정을 보여 준다.
  const asked = new Map(); // 이 접속에서 AI에게 보낸 턴과 그때의 글 표시
  let warmed = 0;
  let beatTimer = 0;
  let sparkle = null; // 새 해금 카드를 처음 열 때만 반짝인다. { key, start }
  const nameStale = (record) => !!record.userName && record.ledger.turns.some((t) => t.complete && !t.nameKnown);

  const alive = () => !!(chrome && chrome.runtime && chrome.runtime.id);
  // 제타에서 분기를 만들면 새 방 주소가 생기므로 방 주소만으로 분기까지 구분된다.
  const roomOf = (path) => chrome.room || (path.match(/\/rooms\/([\w-]+)/) || [])[1] || null;
  const keyOf = (roomId) => `sj:room:${roomId}`;
  const frameRun = () => {
    if (chrome.run) return chrome.run;
    const frame = document.querySelector('iframe[src^="https://frame.pingpong.ai/"][src*="run="]');
    return frame ? new URLSearchParams(new URL(frame.src).hash.slice(1)).get('run') : null;
  };

  // 저장소 읽기와 쓰기가 겹치지 않도록 한 줄로 세운다.
  let queue = Promise.resolve();
  const enqueue = (job) => {
    queue = queue.then(job).catch((e) => {
      if (!alive()) {
        stale = true;
        render();
      } else console.warn('[러브로그]', e && e.message);
    });
    return queue;
  };

  async function load(id) {
    const got = await chrome.storage.local.get(id);
    return got[id] || { userName: '', characterName: '', ledger: L.emptyLedger() };
  }

  function judge(snap, record) {
    const names = { characterName: record.characterName, userName: record.userName, userAlias: snap.userName };
    // 러브로그를 켜기 전 대화는 대상이 아니다. 위로 스크롤해도 기록을 시작한 턴보다 앞은 버린다.
    const start = record.ledger.turns[0];
    const from = start ? snap.turns.findIndex((t) => t.key === start.key) : -1;
    const stored = new Map(record.ledger.turns.filter((t) => t.ai).map((t) => [t.key, t]));
    return snap.turns.slice(Math.max(0, from)).map((t) => {
      const found = detect.detectTurn(t, names);
      // 제타에서 이름을 바꿨어도 예전 이름으로 부른 순간은 그대로 남긴다.
      for (const old of record.pastNames || []) {
        if (found.hits.name) break;
        const past = detect.detectTurn(t, { ...names, userName: old }).hits.name;
        if (past) found.hits.name = past;
      }
      const old = AI && stored.get(t.key);
      // AI가 읽은 턴은 글이 그대로인 동안 그 판정을 지킨다. 이름만 다시 찾는다.
      if (old && old.ai === AI.sigOf(t)) {
        const { name: _name, ...rest } = old.hits;
        const hits = found.hits.name ? { name: found.hits.name, ...rest } : rest;
        return { ...old, hits, nameKnown: found.nameKnown, complete: t.complete };
      }
      return { key: t.key, complete: t.complete, ...found };
    });
  }

  async function apply(snap, roomId) {
    // 방을 옮기는 사이에 도착한 이전 방의 내용은 버린다.
    if (roomOf(location.pathname) !== roomId) return;
    const id = keyOf(roomId);
    const stored = await load(id);
    const ranked = Object.entries(snap.speakers).sort((a, b) => b[1] - a[1]).map(([n]) => n);
    const record = {
      ...stored,
      characterName: stored.characterName || ranked[0] || '',
      speakers: [...new Set([...(stored.speakers || []), ...ranked])],
    };
    // 이름은 제타 프로필의 이름만 쓴다. 도중에 바뀌면 예전 이름으로 부른 순간도 함께 찾는다.
    if (snap.userName && snap.userName !== stored.userName) {
      record.userName = snap.userName;
      if (stored.userName && !stored.manualName) record.pastNames = [...new Set([...(stored.pastNames || []), stored.userName])];
    }
    delete record.manualName;
    if (snap.userName && snap.userName !== lastName && (snap.fresh || !lastName)) {
      lastName = snap.userName;
      await chrome.storage.local.set({ 'sj:profile': { name: lastName } });
    }
    // 방금 받은 답은 규칙의 판정을 바로 보여 주고, AI의 판정이 오면 바꾼다. 알림은 AI의 판정을 기다린다.
    const turn = snap.turns[snap.turns.length - 1];
    const useAi = aiReady && record.ai && aiCode;
    // 보낸 뒤에 말풍선이 더 붙어 글이 바뀌었으면 다시 묻는다.
    const asks = useAi && turn && turn.complete && (snap.fresh || (asked.has(turn.key) && asked.get(turn.key) !== AI.sigOf(turn)));
    if (asks) {
      waiting.add(turn.key);
      asked.set(turn.key, AI.sigOf(turn));
    } else if (useAi && snap.busy && Date.now() - warmed > 240000) {
      // 답이 만들어지는 동안 서버를 미리 깨워 둔다. 대화는 보내지 않는다.
      warmed = Date.now();
      post('sj:ai-check', { code: aiCode });
    }
    const judged = judge(snap, record);
    const merged = L.merge(record.ledger, judged, { tailKnown: snap.tailKnown, whole: snap.whole, now: Date.now() });
    const next = { ...record, ledger: merged.ledger };
    const news = snap.fresh && turn && !asks ? receive(turn.key, record.ledger, next) : null;
    if (JSON.stringify(next) !== JSON.stringify(stored)) await chrome.storage.local.set({ [id]: next });
    if (!current || current.id !== id) {
      openRow = null;
      openCard = null;
      page = 0;
    }
    current = { id, roomId, record: next, snapshot: snap };
    if (scan === 'running' && !hasGap(next) && !nameStale(next)) post('sj:backfill-enough');
    if (news) celebrate(news, next);
    if (asks && effects && L.gainOf(judged[judged.length - 1])) startBeat('stir');
    render();
    if (asks) askAi(id, turn, record, judged[judged.length - 1], snap.userName);
  }

  async function askAi(id, turn, record, rule, userAlias) {
    let answer;
    try {
      const names = { characterName: record.characterName, userName: record.userName, userAlias };
      answer = await chrome.runtime.sendMessage({ type: 'sj:ai', body: AI.bodyOf(turn, names) });
    } catch {
      answer = null;
    }
    enqueue(() => settle(id, turn, record.characterName, rule, answer));
  }

  // AI의 판정이 왔거나 실패했을 때 기다리던 턴을 확정한다. 실패하면 규칙의 판정을 쓴다.
  async function settle(id, turn, characterName, rule, answer) {
    // 그사이 글이 바뀌어 다시 물었으면 나중 판정만 쓴다.
    if (asked.get(turn.key) !== AI.sigOf(turn)) return;
    waiting.delete(turn.key);
    const usable = answer && Array.isArray(answer.events);
    aiNote = usable ? null : (answer && answer.error) || 'down';
    const stored = await load(id);
    const at = stored.ledger.turns.findIndex((t) => t.key === turn.key);
    // 기다리는 동안 답을 지웠거나 관찰 상대를 바꿨으면 화면을 다시 읽는다.
    if (at < 0 || stored.characterName !== characterName) return rescan();
    const { key: _key, complete: _complete, ...ruled } = rule;
    const verdict = usable ? AI.verdictOf(turn, answer, rule) : ruled;
    const turns = stored.ledger.turns.slice();
    turns[at] = { key: turn.key, ...verdict, complete: true, ...(turns[at].gap ? { gap: true } : {}) };
    const next = { ...stored, ledger: { ...stored.ledger, turns } };
    // 미리 보여 준 규칙의 판정은 아직 알리지 않은 것이므로 새 답으로 보고 알림을 정한다.
    const unseen = { ...stored.ledger, turns: stored.ledger.turns.filter((t) => t.key !== turn.key) };
    const news = receive(turn.key, unseen, next);
    if (news) news.stir = L.gainOf(turns[at]) > L.gainOf(rule);
    await chrome.storage.local.set({ [id]: next });
    if (!current || current.id !== id) return;
    current = { ...current, record: next };
    if (news) celebrate(news, next);
    render();
  }

  // 방금 만들어진 답이면 새 카드가 생겼는지 본다. 다시 읽기, 재진입, 과거 대화는 여기로 오지 않는다.
  function receive(key, before, next) {
    const saved = next.ledger.turns.find((t) => t.key === key);
    if (!saved || !saved.complete) return null;
    // 지난 메시지를 고치거나 취소해서 끝 턴이 그대로면 새 답이 아니다.
    const old = before.turns.find((t) => t.key === saved.key);
    if (old && old.complete && JSON.stringify(old.hits) === JSON.stringify(saved.hits)) return null;
    const alerts = next.alerts || [];
    const found = L.announce(next.ledger, saved.key, { alerts, userNameSet: !!next.userName });
    if (found) {
      next.unread = [...new Set([...(next.unread || []), saved.key])];
      if (!found.quiet) next.alerts = [...alerts, saved.key].slice(-50);
    }
    return { card: found && !found.quiet ? found.card : null, stir: L.gainOf(saved) > 0 };
  }

  function celebrate({ card, stir }, record) {
    if (!effects) return;
    if (card) {
      startBeat(card.link ? 'unlock' : 'first');
      showToast(card, record);
    } else if (stir) startBeat('stir');
  }

  // 하트가 뛰는 움직임만 맡는다. 숫자는 기록에서 계산하므로 다음 답까지 이어진다.
  function startBeat(kind) {
    clearTimeout(beatTimer);
    beat = { kind, start: Date.now() };
    beatTimer = setTimeout(() => {
      beat = null;
      render();
    }, 4000);
  }

  async function markRead(key) {
    if (!current || !(current.record.unread || []).includes(key)) return;
    const { id } = current;
    const saved = await load(id);
    const record = { ...saved, unread: (saved.unread || []).filter((k) => k !== key) };
    await chrome.storage.local.set({ [id]: record });
    if (current && current.id === id) current = { ...current, record: { ...current.record, unread: record.unread } };
    render();
  }

  // 관찰 상대를 바꾸면 이전 상대의 기록과 섞이지 않게 이 방의 기록을 새로 시작한다.
  async function saveCharacter(name) {
    if (!current) return;
    const { id, roomId, snapshot } = current;
    const record = await load(id);
    await chrome.storage.local.set({ [id]: { ...record, characterName: name, ledger: L.emptyLedger(), alerts: [], unread: [] } });
    openRow = null;
    openCard = null;
    page = 0;
    await apply(snapshot, roomId);
  }

  const host = document.createElement('div');
  host.id = 'simjeung-root';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = globalThis.SJ.panelCss;
  const view = document.createElement('div');
  view.className = 'view';
  // 알림은 패널을 다시 그려도 남아 있어야 한 번만 읽힌다.
  const toast = document.createElement('div');
  toast.className = 'toasts';
  toast.setAttribute('aria-live', 'polite');
  const dock = document.createElement('div');
  dock.className = 'dock';
  dock.append(toast, view);
  shadow.append(style, dock);
  // 패널 안의 입력이 제타 단축키로 새지 않게 한다.
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
    return el;
  }

  // 문장을 누르면 대화창이 그 장면으로 간다. 대사는 따옴표로, 지문과 내레이션은 제타처럼 기울여 보여 준다.
  const quoteButton = (e, focus) =>
    h(
      'button',
      {
        class: e.kind === 'speech' ? 'quote speech' : 'quote',
        'data-focus': focus,
        title: '문장을 누르면 대화로 이어져요',
        onclick: () => {
          jumpFailed = false;
          jumpedFrom = focus;
          post('sj:jump', { key: e.key, quote: e.quote, mine: !!e.mine, order: current.record.ledger.turns.map((t) => t.key) });
          render();
        },
      },
      h('span', { class: 'quote-text' }, e.quote)
    );
  const jumpHint = () =>
    h('p', { class: 'meta jump-hint', role: 'status' }, jumpFailed ? '대화창에서 이 장면을 찾지 못했어요.' : '문장을 누르면 대화로 이어져요');

  // '한서아'는 제목에서 '서아'로 부른다.
  const shortName = (record) => detect.nameForms(record.characterName).pop() || '상대';
  const withSubject = (name) => {
    const code = name.charCodeAt(name.length - 1) - 0xac00;
    return `${name}${code >= 0 && code <= 11171 && code % 28 ? '이' : '가'}`;
  };
  const titleOf = (card, record) => (card.link ? `이번엔 ${withSubject(shortName(record))} ${SPECIAL[card.link.action].theirs}` : FIRST_TITLE[card.items[0].action]);

  let toastTimer = 0;
  function hideToast() {
    clearTimeout(toastTimer);
    toast.replaceChildren();
  }
  // 채팅 입력의 포커스는 건드리지 않는다. 마우스나 키보드로 알림에 가 있는 동안에는 사라지지 않는다.
  function showToast(card, record) {
    clearTimeout(toastTimer);
    const button = h(
      'button',
      { class: card.link ? 'toast unlock' : 'toast', onclick: () => { hideToast(); openLog(card.key); } },
      h('span', { class: 'meta' }, card.link ? '✦ 특별한 순간' : '♥ 새로운 순간'),
      h('span', { class: 'toast-title' }, titleOf(card, record))
    );
    toast.replaceChildren(button);
    const expire = () => {
      if (button.matches(':hover, :focus-visible')) toastTimer = setTimeout(expire, 500);
      else hideToast();
    };
    toastTimer = setTimeout(expire, 3000);
  }

  const PAGES = [
    { name: '작은 반응들' },
    { name: '설렌 순간' },
    { name: '특별한 순간' },
  ];
  const scenesOf = (cards) => cards.filter((c) => c.link);
  const isUnread = (card) => (current.record.unread || []).includes(card.key);

  // 알림과 목록에서 카드를 바로 연다.
  function openLog(key) {
    const cards = current ? cardsNow() : [];
    const card = cards.find((c) => c.key === key);
    if (!card) return;
    if (folding) stopBookMotion();
    turnPage(card.link ? 2 : 1, 'back', () => {
      collapsed = false;
      openCard = key;
      if (card.link && effects && isUnread(card)) sparkle = { key, start: Date.now() };
    });
    enqueue(() => markRead(key));
  }

  // 새 쪽을 먼저 그려 두고, 넘어가는 종이만 그 위에 겹쳐 움직인다. 넘기는 중에도 새 쪽을 바로 누를 수 있다.
  function turnPage(to, focus, change = () => {}) {
    stopLeaf();
    const from = page;
    const panel = shadow.querySelector('.panel');
    const still = !panel || from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = still ? null : panel.cloneNode(true);
    const top = still ? 0 : panel.scrollTop;
    page = to;
    openRow = null;
    openCard = null;
    sparkle = null;
    jumpFailed = false;
    change();
    render(focus);
    const now = shadow.querySelector('.panel');
    now.scrollTop = 0;
    if (still) return;
    const box = now.getBoundingClientRect();
    const base = dock.getBoundingClientRect();
    const forward = to > from;
    const moving = forward ? before : now.cloneNode(true);
    const wrap = h('div', { class: 'leaf', 'aria-hidden': 'true' }, before, !forward && moving, rings());
    wrap.inert = true;
    Object.assign(wrap.style, { left: `${box.left - base.left}px`, top: `${box.top - base.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    dock.append(wrap);
    leaf = wrap;
    before.scrollTop = top;
    const flat = { transform: 'rotateY(0deg)', filter: 'brightness(1)' };
    const turned = { transform: 'rotateY(-100deg)', filter: 'brightness(.82)' };
    moving
      .animate(forward ? [flat, turned] : [turned, flat], { duration: 480, easing: 'cubic-bezier(.45, 0, .35, 1)', fill: 'both' })
      .finished.then(() => leaf === wrap && stopLeaf(), () => {});
  }
  // 특별한 순간은 한 쪽에 다 보이게 한다. 문장이 길거나 창이 낮으면 여백, 글자, 줄 수 순서로 줄인다.
  function fitScene() {
    const panel = shadow.querySelector('.view .panel');
    if (!panel) return;
    panel.removeAttribute('data-fit');
    if (!panel.querySelector('.unlocked')) return;
    for (let i = 1; i <= 4 && panel.scrollHeight > panel.clientHeight + 1; i += 1) panel.setAttribute('data-fit', i);
  }
  window.addEventListener('resize', fitScene);
  document.fonts.addEventListener('loadingdone', fitScene);

  function stopLeaf() {
    if (leaf) leaf.remove();
    leaf = null;
  }

  const cardsNow = () => L.summarize(current.record.ledger, { userNameSet: !!current.record.userName }).cards;

  // 다시 그려도 움직임이 처음부터 반복되지 않게, 지난 시간만큼 앞당겨 이어 간다.
  const resume = (el, start) => {
    el.style.setProperty('--since', `${start - Date.now()}ms`);
    return el;
  };
  const heart = () => {
    const el = h('span', { class: beat ? `pulse ${beat.kind}` : 'pulse', 'aria-hidden': 'true' }, '♥');
    return beat ? resume(el, beat.start) : el;
  };
  // 숫자가 바뀌면 굴러가듯 세어 보인다.
  const ROLL = 700;
  let shown = null; // { id, bpm, from, start }
  const rolled = () => {
    const k = Math.min(1, (Date.now() - shown.start) / ROLL);
    return Math.round(shown.from + (shown.bpm - shown.from) * (1 - (1 - k) ** 3));
  };
  function track(bpm) {
    const { id } = current;
    if (!shown || shown.id !== id) shown = { id, bpm, from: bpm, start: 0 };
    if (shown.bpm === bpm) return;
    const now = Date.now();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    shown = { id, bpm, from: still ? bpm : rolled(), start: now };
    const roll = () => {
      const el = shadow.querySelector('.view .bpm');
      if (!shown || shown.start !== now || !effects) return;
      if (el) el.textContent = rolled();
      if (Date.now() - now < ROLL) setTimeout(roll, 40);
    };
    roll();
  }
  // 바로 앞 답보다 얼마나 오르내렸는지. 기록에서 계산하므로 다음 답이 올 때까지 남는다.
  const change = (diff) => diff !== 0 && resume(h('span', { class: diff > 0 ? 'change up' : 'change', 'aria-label': `바로 앞보다 ${Math.abs(diff)} ${diff > 0 ? '올랐어요' : '내렸어요'}`, role: 'img' }, diff > 0 ? `+${diff}` : `−${-diff}`), shown.start);
  // 하트를 누르면 심박수 변화와 알림을 함께 끄고 켠다. 기록은 그대로 쌓인다.
  const heartRow = (record) => {
    const list = L.beats(record.ledger, { userNameSet: !!record.userName });
    const bpm = list.length ? list.at(-1).bpm : 72;
    const diff = bpm - (list.length > 1 ? list.at(-2).bpm : 72);
    track(bpm);
    const warm = effects && bpm > 76;
    const el = heart();
    // 들떠 있는 동안 그 빠르기로 작게 뛴다. 다시 그려도 박자가 이어지게 한다.
    if (warm && !beat) {
      const period = Math.round(60000 / bpm);
      el.classList.add('live');
      el.style.setProperty('--period', `${period}ms`);
      el.style.setProperty('--since', `${-(Date.now() % period)}ms`);
    }
    return h(
      'div',
      { class: `beat${warm ? ' warm' : ''}${effects && bpm >= 100 ? ' hot' : ''}` },
      h(
        'button',
        { class: effects ? `heart-switch${bpm > 72 ? ' warm' : ''}` : 'heart-switch off', 'data-focus': 'effects', 'aria-label': effects ? '심박수와 알림 끄기' : '심박수와 알림 켜기', title: `${effects ? '심박수와 알림 끄기' : '심박수와 알림 켜기'} (연출을 위한 가상 심박수예요)`, onclick: () => enqueue(toggleEffects) },
        el
      ),
      h('span', { class: 'bpm' }, effects ? String(rolled()) : '--'),
      effects && change(diff),
      h('span', { class: 'meta' }, h('span', { class: 'whose' }, `${shortName(record)}의`), '심박수')
    );
  };
  async function toggleEffects() {
    effects = !effects;
    if (!effects) {
      clearTimeout(beatTimer);
      beat = null;
      hideToast();
    }
    render();
    await chrome.storage.local.set({ 'sj:settings': { effects } });
  }

  const since = (record) => {
    if (!record.ledger.startedAt) return '이제부터 기록해요';
    const d = new Date(record.ledger.startedAt);
    return `${d.getMonth() + 1}월 ${d.getDate()}일부터 기록했어요`;
  };

  function rows(sum) {
    // 시선 돌림은 첫 순간과 장면 연결에만 쓰고 횟수로는 보여 주지 않는다. 홍조는 표정 변화에 들어 있다.
    return detect.ACTIONS.filter((a) => a.id !== 'avert' && a.id !== 'blush').map(({ id, label }) => {
      if (openRow && openRow !== id) return null;
      const count = sum.counts[id];
      const open = openRow === id;
      const button = h(
        'button',
        {
          class: 'row',
          'data-focus': `row-${id}`,
          'aria-expanded': String(open),
          onclick: () => {
            openRow = open ? null : id;
            jumpFailed = false;
            render();
            shadow.querySelector('.panel').scrollTop = 0;
          },
        },
        h('span', {}, label),
        h('span', { class: 'count' }, count === null ? '—' : `${count}회`, h('i', { 'aria-hidden': 'true' }, open ? '▴' : '▾'))
      );
      if (!open) return button;
      let body;
      if (count === null) body = h('p', { class: 'empty' }, '첫 메시지를 보내면 제타 프로필의 이름으로 기록해요.');
      else if (!count) body = h('p', { class: 'empty' }, '아직 기록된 순간이 없어요.');
      else body = [jumpHint(), h('ul', {}, sum.evidence[id].slice().reverse().map((e) => h('li', {}, quoteButton(e, `quote-${id}-${e.key}`))))];
      return [h('button', { class: 'link', 'data-focus': `row-${id}`, 'aria-expanded': 'true', onclick: () => { openRow = null; render(`row-${id}`); shadow.querySelector('.panel').scrollTop = 0; } }, '← 이전'), h('h3', {}, label), h('div', { class: 'evidence' }, body)];
    });
  }

  async function setAi(on) {
    if (!current || aiBusy) return;
    const { id } = current;
    const code = aiCode || aiDraft.trim();
    if (on && !code) return;
    if (on) {
      aiBusy = true;
      render();
      const got = await chrome.runtime.sendMessage({ type: 'sj:ai-check', code }).catch(() => null);
      aiBusy = false;
      aiNote = got && got.ok ? null : (got && got.error) || 'down';
      if (aiNote) {
        if (aiNote === 'code') aiCode = '';
        return render();
      }
      aiCode = code;
      aiDraft = '';
    }
    enqueue(async () => {
      if (on) await chrome.storage.local.set({ 'sj:ai': { code } });
      const record = { ...(await load(id)), ai: on };
      await chrome.storage.local.set({ [id]: record });
      aiNote = null;
      if (current && current.id === id) current = { ...current, record: { ...current.record, ai: on } };
      render();
    });
  }

  const AI_NOTES = {
    code: '초대 코드가 맞지 않아요.',
    limit: '오늘 쓸 수 있는 횟수를 다 썼거나 답이 너무 빨리 이어졌어요.',
    down: '지금은 연결이 되지 않아요.',
  };
  const closeAi = () => { openRow = null; render('ai'); shadow.querySelector('.panel').scrollTop = 0; };
  // 대화가 밖으로 나가는 기능이므로 방마다 따로 켠다.
  function aiLink(record) {
    if (!aiReady) return null;
    const on = record.ai && aiCode;
    const text = !on ? '작은 반응 더 꼼꼼히 찾기' : aiNote ? '지금은 간단하게만 기록할 수 있어요' : waiting.size ? '러브로그를 쓰고 있어요…' : '다음 이야기를 기다리고 있어요';
    return h('button', { class: 'link ai-link', 'data-focus': 'ai', onclick: () => { openRow = 'ai'; aiNote = on ? aiNote : null; render('ai-back'); shadow.querySelector('.panel').scrollTop = 0; } }, `${text} ›`);
  }
  function aiPage(record) {
    const on = record.ai && aiCode;
    const note = aiNote && h('p', { class: 'meta ai-note', role: 'status' }, AI_NOTES[aiNote], on && ' 그동안은 간단하게 기록해요.');
    return [
      h('button', { class: 'link', 'data-focus': 'ai-back', onclick: closeAi }, '← 이전'),
      h('h3', {}, '더 꼼꼼하게 기록하기'),
      h('div', { class: 'ai-page' },
        h('p', {}, on ? 'AI가 이 방의 새 답을 읽고, 놓치기 쉬운 작은 반응까지 찾고 있어요.' : 'AI가 이 방의 새 답을 읽고, 놓치기 쉬운 작은 반응까지 찾아요.'),
        h('p', {}, '새 답과 바로 앞에 내가 쓴 글, 두 사람의 이름만 보내요. 지난 대화는 보내지 않아요.'),
        h('p', {}, '러브로그 서버를 거쳐 Anthropic의 AI로 전해져요. 러브로그는 저장하지 않고, Anthropic은 정책에 따라 일정 기간 보관할 수 있어요.'),
        h('p', {}, on ? '끄면 놓치거나 잘못 세는 반응이 더 많아져요. 지금까지의 기록은 그대로 남아요.' : '켜지 않으면 놓치거나 잘못 세는 반응이 더 많아요. 언제든 끌 수 있어요.'),
        !on && !aiCode && h('label', { class: 'ai-code' }, '초대 코드',
          h('input', { type: 'text', 'data-focus': 'ai-code', autocomplete: 'off', spellcheck: 'false', maxlength: '100', value: aiDraft,
            oninput: (e) => { aiDraft = e.target.value; },
            onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) setAi(true); } })),
        note,
        h('button', { class: 'save', 'data-focus': 'ai-set', disabled: aiBusy, onclick: () => setAi(!on) }, aiBusy ? '확인하고 있어요…' : on ? '이 방에서 끄기' : '동의하고 켜기')),
    ];
  }

  function who(record) {
    if (!record.speakers || record.speakers.length < 2) return h('p', { class: 'who' }, record.characterName || '상대');
    const options = record.speakers.map((n) => h('option', { value: n, selected: n === record.characterName }, n));
    return h('select', { class: 'who', 'data-focus': 'who', 'aria-label': '관찰할 상대', onchange: (e) => { const n = e.target.value; enqueue(() => saveCharacter(n)); } }, options);
  }

  // 제타는 첫 메시지를 보내기 전에는 대화창에 내 프로필 이름을 그리지 않는다. 그동안은 최근에 쓴 이름이 있으면 이름 부름을 0회로 보여 주고
  // 기록에는 넣지 않는다. 첫 메시지를 보내면 그 방의 실제 이름으로 바뀐다.
  const nameOf = (record) => record.userName || (record.ledger.turns.length ? '' : lastName);

  // 다른 기기에서 이어 해서 빠진 대화가 있거나 이름을 나중에 알았을 때만, 기록을 시작한 턴까지 거슬러 읽는다.
  function backfill(record) {
    if (scan === 'running') {
      return h(
        'div',
        { class: 'scan' },
        h('p', { class: 'meta', role: 'status' }, '지난 대화를 읽고 있어요. 대화창이 저절로 위로 움직여요.'),
        h('button', { class: 'save', 'data-focus': 'scan-stop', onclick: () => post('sj:backfill-stop') }, '멈추기')
      );
    }
    const gap = hasGap(record);
    // 이어서 나누는 대화는 자동으로 기록되므로, 채울 것이 있을 때만 보여 준다.
    if (!gap && !nameStale(record)) return null;
    const note = {
      busy: '답이 끝난 뒤에 다시 눌러 주세요.',
      stopped: '중간에 멈췄어요. 읽은 데까지는 남아 있어요.',
      failed: '대화를 이어서 읽지 못했어요. 읽은 데까지는 남아 있어요.',
    }[scan] || (gap ? '그사이 읽지 못한 대화가 있어요.' : '지난 기록에서도 내 이름을 찾아볼 수 있어요.');
    return h(
      'div',
      { class: 'scan' },
      h('p', { class: 'meta', role: 'status' }, note),
      h(
        'button',
        {
          class: 'save',
          'data-focus': 'scan',
          onclick: () => post('sj:backfill'),
        },
        gap ? '빠진 대화 읽기' : '지난 기록에서 이름 찾기'
      )
    );
  }

  async function finishScan(state, roomId) {
    if (roomOf(location.pathname) !== roomId) return;
    scan = state === 'done' ? null : state;
    if (state === 'done' && current && current.roomId === roomId) {
      const saved = await load(current.id);
      const turns = saved.ledger.turns.map(({ gap: _gap, ...t }) => ({ ...t, nameKnown: true }));
      const record = { ...saved, ledger: { ...saved.ledger, turns } };
      await chrome.storage.local.set({ [current.id]: record });
      current = { ...current, record };
    }
    render();
  }

  const cut = (title, quotes) => h('div', { class: 'cut' }, h('div', { class: 'polaroid-window' }, quotes), h('p', { class: 'cut-title' }, title));

  function detail(card, record) {
    if (!card.link) {
      return h(
        'article',
        { class: 'card' },
        card.items.map((f) => [h('h3', {}, FIRST_TITLE[f.action]), quoteButton(f, `card-quote-${f.action}`)]),
        jumpHint()
      );
    }
    const { link } = card;
    const words = SPECIAL[link.action];
    const now = card.items.find((f) => f.action === link.action);
    const rest = card.items.filter((f) => f !== now);
    const mine = { ...(link.own || link.laugh), key: link.key };
    const theirs = link.quote && { key: link.key, quote: link.quote, kind: link.kind };
    const twinkle = () => sparkle && sparkle.key === card.key && resume(h('i', { class: 'spark', 'aria-hidden': 'true' }, '✧'), sparkle.start);
    return [
      h(
        'article',
        { class: 'card unlocked', style: sparkle && sparkle.key === card.key ? `--since: ${sparkle.start - Date.now()}ms` : undefined },
        twinkle(),
        twinkle(),
        h('span', { class: 'scene-stamp' }, `♥ ${words.stamp}`),
        h('h3', {}, titleOf(card, record)),
        cut(words.mine, [(!theirs || mine.quote !== theirs.quote) && quoteButton(mine, 'card-quote-mine'), theirs && quoteButton(theirs, 'card-quote-before')]),
        h('p', { class: 'later' }, `${record.ledger.turns.findIndex((t) => t.key === card.key) - record.ledger.turns.findIndex((t) => t.key === link.key)}번의 대화 뒤`),
        cut(`${withSubject(shortName(record))} ${words.theirs}`, quoteButton(now, `card-quote-${link.action}`)),
        jumpHint()
      ),
      rest.length > 0 && h('article', { class: 'card' }, rest.map((f) => [h('h3', {}, FIRST_TITLE[f.action]), quoteButton(f, `card-quote-${f.action}`)])),
    ];
  }

  // 특별한 순간은 앨범처럼 붙여 둔다. 사진을 누르면 두 장면이 담긴 카드가 열린다.
  // 그림은 꽃말로 골랐다. 웃음은 비자나무꽃(사랑스러운 미소), 홍조는 함박꽃(수줍음), 이름은 개미취(당신을 잊지 않는다).
  const INK = '#9c4a68';
  const line = (d, fill = 'none', at, width = 3) => ({ d, fill, stroke: INK, 'stroke-width': width, transform: at });
  const tint = (d, fill, at) => ({ d, fill, transform: at });
  const oval = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
  const ring = (n, make, from = 0) => Array.from({ length: n }, (_, i) => make(from + (i * 360) / n));
  // 비자나무꽃: 길쭉한 바늘잎 사이에 살구색 꽃이 몽글몽글 뭉쳐 핀다.
  const puff = (n, r) => {
    const at = (i) => [Math.sin((i * 2 * Math.PI) / n) * r, -Math.cos((i * 2 * Math.PI) / n) * r].map((v) => v.toFixed(2)).join(' ');
    const bump = (r * Math.sin(Math.PI / n) * 1.12).toFixed(2);
    return `M${at(0)}${Array.from({ length: n }, (_, i) => `A${bump} ${bump} 0 0 1 ${at(i + 1)}`).join('')}Z`;
  };
  const needle = (x, y, turn, size) => {
    const at = `translate(${x} ${y}) rotate(${turn}) scale(${size})`;
    return [line('M0 0C-5.500-12-5-38 0-50 5-38 5.500-12 0 0Z', '#b3cd98', at, 2.4), { ...line('M0-13V-38', 'none', at, 1.6), stroke: '#eaf2d8' }];
  };
  const blossom = (x, y, size, turn = 0) => {
    const at = `translate(${x} ${y}) rotate(${turn}) scale(${size})`;
    return [
      tint(puff(9, 17), '#f7b98c', `translate(3.500 3.500) ${at}`),
      line(puff(9, 16), '#ffdba6', at, 2.6),
      tint(puff(7, 8.5), '#fff0cf', at),
    ];
  };
  const aster = (x, y, size) => {
    const at = `translate(${x} ${y}) scale(${size})`;
    return [
      tint(oval(4, 4, 25), '#c3aee6', at),
      ...ring(13, (r) => line('M0-7C-6-15-5-27 0-28 5-27 6-15 0-7Z', '#cdb8f0', `${at} rotate(${r})`, 2)),
      line(oval(0, 0, 8.5), '#f1bd55', at, 2.8),
    ];
  };
  // 왼쪽 위에 적는 꽃 이름과 겹치지 않게 그림을 조금 비켜 둔다.
  const SHIFT = { laugh: '-3 -7', blush: '-13 -1', name: '-4 -2' };
  const FLOWERS = { laugh: ['비자나무꽃', '사랑스러운 미소'], blush: ['함박꽃', '수줍음'], name: ['개미취', '당신을 잊지 않는다'] };
  const DOODLES = {
    laugh: [
      line('M22 110Q70 92 98 58T132 20', 'none', undefined, 3.2),
      ...[[40, 102, -28, 0.86], [58, 92, -38, 0.98], [77, 79, -46, 1], [95, 61, -50, 0.94], [111, 42, -46, 0.8], [46, 100, 112, 0.86], [66, 88, 106, 0.98], [86, 71, 98, 1], [102, 53, 90, 0.94], [117, 36, 80, 0.78], [131, 22, 38, 0.36]].flatMap((n) => needle(...n)),
      ...blossom(54, 95, 0.68, 12),
      ...blossom(108, 46, 0.64, 30),
      ...blossom(81, 74, 0.9),
    ],
    blush: [
      line('M78 84Q82 100 78 116', 'none', undefined, 3.4),
      line('M79 104C64 92 46 92 34 100 46 110 66 112 79 104Z', '#b9cf9c'),
      line('M81 102C94 90 114 90 126 97 114 108 94 110 81 102Z', '#a9c38d'),
      tint(oval(84, 54, 41), '#f6a5b8'),
      ...ring(7, (r) => line('M0-8C-20-18-22-38-9-42-5-43-2-41 0-38 2-41 5-43 9-42 22-38 20-18 0-8Z', '#fbc6d2', `translate(80 50) rotate(${r})`)),
      ...ring(5, (r) => line('M0-4C-13-9-15-23-6-26-3-27-1-25 0-23 1-25 3-27 6-26 15-23 13-9 0-4Z', '#f7a9bc', `translate(80 50) rotate(${r})`, 2.8), 26),
      line(oval(80, 50, 9), '#f6cd68', undefined, 2.8),
    ],
    name: [
      line('M58 58Q74 88 80 118M110 58Q100 88 80 106M82 96Q84 70 84 40', 'none', undefined, 3.2),
      line('M76 102C62 88 46 88 36 92 46 106 62 110 76 102Z', '#b9cf9c'),
      line('M84 106C98 94 114 94 124 99 112 110 96 112 84 106Z', '#a9c38d'),
      ...aster(118, 50, 0.86),
      ...aster(46, 52, 0.92),
      ...aster(83, 33, 1),
    ],
  };
  const photo = (c, record) => {
    const { action } = c.link;
    const title = titleOf(c, record);
    return h(
      'button',
      { class: `photo ${action}`, 'data-focus': `card-${c.key}`, title, 'aria-label': isUnread(c) ? `${title}, 새 기록` : title, onclick: () => openLog(c.key) },
      svg('svg', { viewBox: `${SHIFT[action]} 160 120`, 'aria-hidden': 'true' }, ...DOODLES[action].map((path) => svg('path', { ...path, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))),
      h('em', {}, FLOWERS[action][0]),
      h('span', {}, SPECIAL[action].stamp),
      h('small', {}, h('b', {}, '꽃말'), ` ${FLOWERS[action][1]}`),
      isUnread(c) && h('i', { class: 'dot' })
    );
  };

  function log(sum, record) {
    if (openCard) {
      const card = sum.cards.find((c) => c.key === openCard);
      if (card) {
        return [
          h('button', { class: 'link', 'data-focus': 'back', onclick: () => { const c = openCard; openCard = null; sparkle = null; render(`card-${c}`); } }, '← 이전'),
          detail(card, record),
        ];
      }
      openCard = null;
    }
    const row = (c, cls) =>
      h(
        'button',
        { class: cls, 'data-focus': `card-${c.key}`, onclick: () => openLog(c.key) },
        h('span', {}, titleOf(c, record), isUnread(c) && h('i', { class: 'dot', role: 'img', 'aria-label': '새 기록' })),
        h('span', { class: 'meta', 'aria-hidden': 'true' }, '›')
      );
    if (page === 2) {
      const scenes = scenesOf(sum.cards);
      if (!scenes.length) return h('p', { class: 'empty' }, '지나간 장면과 이어지는 순간이 오면 여기에 붙여 둘게요.');
      return h('div', { class: `album of-${scenes.length}` }, scenes.map((c) => photo(c, record)));
    }
    const others = sum.cards.filter((c) => !c.link);
    if (!others.length) return h('p', { class: 'empty' }, '첫 순간이 생기면 여기에 남아요.');
    return h('div', { class: 'logs' }, others.map((c) => row(c, 'row')));
  }

  // 색인 탭으로 어느 쪽이든 한 번에 간다. 아래의 넘기기는 옆 쪽으로만 간다.
  const tabs = () => {
    const cards = cardsNow();
    const news = [false, cards.some((c) => !c.link && isUnread(c)), cards.some((c) => c.link && isUnread(c))];
    return h('nav', { class: 'tabs', 'aria-label': '다이어리 쪽' }, PAGES.map((p, i) =>
      h('button', { class: `tab tab-${i}`, 'data-focus': `tab-${i}`, 'aria-current': page === i ? 'page' : undefined, 'aria-label': news[i] ? `${p.name}, 새 기록 있음` : p.name, onclick: () => turnPage(i, `tab-${i}`) },
        p.name, news[i] && h('i', { class: 'dot' }))));
  };
  const pager = () =>
    h('div', { class: 'pager' },
      page > 0 ? h('button', { class: 'link', 'data-focus': 'prev', onclick: () => turnPage(page - 1, page > 1 ? 'prev' : 'next') }, h('i', { 'aria-hidden': 'true' }, '‹'), ` ${PAGES[page - 1].name}`) : h('span', {}),
      page < 2 && h('button', { class: 'link', 'data-focus': 'next', onclick: () => turnPage(page + 1, page < 1 ? 'next' : 'prev') }, `${PAGES[page + 1].name} `, h('i', { 'aria-hidden': 'true' }, '›')));

  // 답을 지워 카드가 사라졌으면 점도 남기지 않는다.
  const hasNews = () => !!current && (current.record.unread || []).length > 0 && cardsNow().some((c) => current.record.unread.includes(c.key));

  // 펼친 다이어리의 두께. 종이 묶음의 옆면과 아랫면, 그 뒤의 가죽 표지를 따로 그린다.
  const tome = () => h('div', { class: 'tome', 'aria-hidden': 'true' }, h('i', { class: 'tome-cover' }), h('i', { class: 'tome-side' }), h('i', { class: 'tome-foot' }));
  const svg = (tag, attrs, ...children) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, v);
    el.append(...children);
    return el;
  };
  // 고리 하나를 무늬로 만들어 패널 높이만큼 반복한다. x=11이 종이의 왼쪽 끝이다.
  const rings = () => {
    const line = (d, stroke, width) => svg('path', { d, stroke, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round' });
    const front = 'M27 14 C21 8 5 7.5 3 15';
    return svg('svg', { class: 'rings', width: '36', height: '100%', 'aria-hidden': 'true' },
      svg('defs', {},
        svg('linearGradient', { id: 'sj-metal', gradientUnits: 'userSpaceOnUse', x1: '2', y1: '0', x2: '28', y2: '0' },
          svg('stop', { offset: '0', 'stop-color': '#9d8f8c' }), svg('stop', { offset: '.35', 'stop-color': '#eee7e3' }), svg('stop', { offset: '1', 'stop-color': '#a99a96' })),
        svg('pattern', { id: 'sj-ring', width: '36', height: '34', patternUnits: 'userSpaceOnUse' },
          line('M13 17.5 C18 14 23 15 27 18.5', '#5b40301f', '5'),
          line('M13 16.5 C18 13 23 14 27 17', '#5b403033', '2.6'),
          svg('ellipse', { cx: '27', cy: '15.2', rx: '4', ry: '3.6', fill: '#fffaf0' }),
          svg('ellipse', { cx: '27', cy: '14.4', rx: '3.7', ry: '3.4', fill: '#4f3a34' }),
          line('M3 15 C3 20.5 7 23.5 12 23.5', '#5d504d', '3'),
          line('M3.2 15.5 C3.6 20 7.2 22.8 12 22.9', '#8b7d79', '1.4'),
          line(front, '#5d504d', '4.6'),
          line(front, 'url(#sj-metal)', '3.2'),
          line('M22 10.6 C16 8 7.5 8.4 4.6 12.2', '#ffffffd9', '1'))),
      svg('rect', { width: '36', height: '100%', fill: 'url(#sj-ring)' }));
  };

  // 접힌 다이어리와 전환용 표지는 같은 그림을 쓴다. 치수가 너비에 비례하므로 크기만 바꾸면 그대로 이어진다.
  const book = () =>
    h('span', { class: 'book', 'aria-hidden': 'true' },
      h('span', { class: 'book-tabs' }, h('i'), h('i'), h('i')),
      h('span', { class: 'book-block' }),
      h('span', { class: 'book-cover' },
        h('span', { class: 'book-title' }, '러브로그'),
        h('span', { class: 'book-line' }, heart())),
      h('span', { class: 'book-strap' }, h('span', { class: 'book-button' })));
  const BOOK = { width: 62, height: 82, right: 12, bottom: 12, tilt: 'rotate(8deg)' };

  function stopBookMotion() {
    motionRun += 1;
    const running = folding || [];
    folding = null;
    running.forEach((a) => a.cancel());
    if (bookLayer) bookLayer.remove();
    bookLayer = null;
    view.removeAttribute('data-hidden');
    view.removeAttribute('data-transition');
  }

  async function toggle() {
    if (folding) return;
    stopLeaf();
    revealStart = Date.now();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      collapsed = !collapsed;
      render(collapsed ? 'open' : 'close');
      return;
    }
    const opening = collapsed;
    const run = ++motionRun;
    folding = [];
    const animate = async (element, frames, duration, extra = {}) => {
      if (run !== motionRun) throw new DOMException('', 'AbortError');
      const animation = element.animate(frames, { duration, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'both', ...extra });
      folding.push(animation);
      await animation.finished;
      if (run !== motionRun) throw new DOMException('', 'AbortError');
    };
    const px = (o, lift = 0, tilt = 'rotate(0deg)') => ({
      width: `${o.width}px`, height: `${o.height}px`, right: `${o.right}px`, bottom: `${o.bottom}px`, transform: `translateY(${lift}px) ${tilt}`,
    });
    const small = px(BOOK, 0, BOOK.tilt);
    const panelBox = () => {
      const box = shadow.querySelector('.panel').getBoundingClientRect();
      const base = dock.getBoundingClientRect();
      return { width: box.width, height: box.height, right: base.right - box.right, bottom: base.bottom - box.bottom };
    };
    view.setAttribute('data-transition', 'book');
    revealStart -= 1000;
    try {
      bookLayer = h('div', { class: 'book-motion', 'aria-hidden': 'true' }, book());
      const [marks, block, cover, strap, button] = ['tabs', 'block', 'cover', 'strap', 'button'].map((n) => bookLayer.querySelector(`.book-${n}`));
      if (opening) {
        // 단추를 풀고, 커지면서 표지가 왼쪽으로 열린다. 표지 밑에는 접기 직전에 보던 쪽이 같은 크기로 함께 커진다.
        Object.assign(bookLayer.style, small);
        dock.append(bookLayer);
        view.setAttribute('data-hidden', '');
        collapsed = false;
        render('close');
        const box = panelBox();
        const full = px(box);
        const dx = box.right + box.width / 2 - BOOK.right - BOOK.width / 2;
        const dy = box.bottom + box.height / 2 - BOOK.bottom - BOOK.height / 2;
        const inside = `translate(${dx}px, ${dy}px) ${BOOK.tilt} scale(${BOOK.width / box.width}, ${BOOK.height / box.height})`;
        await animate(button, [{ transform: 'scale(1)' }, { transform: 'scale(.75)', offset: 0.4 }, { transform: 'scale(1.15)' }], 130);
        await animate(strap, [{ transform: 'rotateY(0deg)', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: 'rotateY(150deg)', opacity: 0 }], 200);
        view.removeAttribute('data-hidden');
        await Promise.all([
          animate(bookLayer, [small, full], 400),
          animate(view, [{ transform: inside }, { transform: 'translate(0px, 0px) rotate(0deg) scale(1, 1)' }], 400),
          animate(block, [{ opacity: 1 }, { opacity: 0 }], 90, { delay: 110 }),
          animate(marks, [{ opacity: 1 }, { opacity: 0 }], 90, { delay: 110 }),
          animate(cover, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-105deg)' }], 680, { delay: 160, easing: 'cubic-bezier(.45, 0, .4, 1)' }),
        ]);
      } else {
        // 왼쪽에서 표지가 덮이고, 단추가 채워진 다음, 작아진 다이어리가 아래로 떨어진다.
        const full = px(panelBox());
        const lift = -Math.min(170, Math.max(60, panelBox().height * 0.28));
        Object.assign(bookLayer.style, full);
        for (const e of [marks, block, strap]) e.style.opacity = '0';
        dock.append(bookLayer);
        await animate(cover, [{ transform: 'rotateY(-105deg)' }, { transform: 'rotateY(0deg)' }], 420, { easing: 'cubic-bezier(.5, 0, .35, 1)' });
        marks.style.opacity = block.style.opacity = '1';
        view.setAttribute('data-hidden', '');
        await animate(strap, [{ transform: 'rotateY(150deg)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'rotateY(0deg)', opacity: 1 }], 240, { easing: 'cubic-bezier(.5, 0, .7, 1)' });
        await animate(button, [{ transform: 'scale(1.2)' }, { transform: 'scale(.75)', offset: 0.45 }, { transform: 'scale(1)' }], 170);
        await animate(bookLayer, [full, px(BOOK, lift, 'rotate(-4deg)')], 280);
        await animate(bookLayer, [
          { transform: `translateY(${lift}px) rotate(-4deg)`, easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: 'translateY(0) rotate(10deg)', offset: 0.6, easing: 'ease-out' },
          { transform: 'translateY(-9px) rotate(6deg)', offset: 0.8, easing: 'ease-in' },
          { transform: `translateY(0) ${BOOK.tilt}` },
        ], 480);
        collapsed = true;
        render('open');
      }
    } catch (error) {
      if (run === motionRun && error.name !== 'AbortError') {
        console.warn('[러브로그] 다이어리 전환을 마치지 못했어요.', error);
        collapsed = !opening;
        render(collapsed ? 'open' : 'close');
      }
    } finally {
      if (run === motionRun) stopBookMotion();
    }
  }

  let leaf = null; // 넘어가는 종이
  let folding = null; // 전환 중인 애니메이션
  let bookLayer = null;
  let motionRun = 0;
  let revealStart = Date.now();
  function render(focus) {
    view.setAttribute('data-effects', 'on');
    view.style.setProperty('--reveal-since', `${revealStart - Date.now()}ms`);
    const active = focus || (shadow.activeElement && shadow.activeElement.getAttribute('data-focus'));
    const caret = shadow.activeElement && shadow.activeElement.tagName === 'INPUT' ? shadow.activeElement.selectionStart : aiDraft.length;
    const scroller = shadow.querySelector('.panel');
    const top = scroller ? scroller.scrollTop : 0;

    if (collapsed) {
      view.replaceChildren(h(
          'button',
          { class: 'heart', 'data-focus': 'open', 'aria-label': hasNews() ? '러브로그 패널 열기, 새 기록 있음' : '러브로그 패널 열기', onclick: toggle },
          book(),
          hasNews() && h('i', { class: 'dot' })
        ));
    } else {
      const head = h(
        'header',
        {},
        h('h1', {}, '러브로그'),
        h('button', { class: 'fold', 'data-focus': 'close', 'aria-label': '러브로그 패널 접기', onclick: toggle }, '접기')
      );
      let body;
      if (stale) body = h('p', { class: 'empty' }, '확장이 업데이트됐어요. 이 페이지를 새로고침해 주세요.');
      else if (!current) body = h('p', { class: 'empty' }, '채팅방을 열면 기록을 시작해요.');
      else {
        const sum = L.summarize(current.record.ledger, { userNameSet: !!nameOf(current.record) });
        const entries = page > 0 && log(sum, current.record);
        const focused = !!(openRow || openCard);
        body = [
          h('div', { class: 'identity' }, who(current.record), page < 2 && heartRow(current.record)),
          page === 0 && !focused && h('p', { class: 'meta started' }, since(current.record)),
          page === 0 && !focused && backfill(current.record),
          page === 0 && (openRow
            ? h('section', { class: 'evidence-page' }, openRow === 'ai' ? aiPage(current.record) : rows(sum))
            : h('section', { class: 'observation' }, h('h2', { class: 'section-label' }, PAGES[0].name), h('div', { class: 'counter-grid' }, rows(sum)), aiLink(current.record))),
          page > 0 && h('section', { class: openCard ? 'detail-page' : `timeline page-${page}` }, !openCard && h('h2', {}, PAGES[page].name), entries),
          !focused && !away && pager(),
          away && h('div', { class: 'bottom' }, h('button', { class: 'save', 'data-focus': 'to-bottom', onclick: () => post('sj:bottom') }, '최신 대화로 돌아가기 ↓')),
        ];
      }
      view.replaceChildren(...[tome(), h('aside', { class: 'panel', 'aria-label': '러브로그 다이어리' }, head, body), current && !stale && tabs(), rings()].filter(Boolean));
      fitScene();
      shadow.querySelector('.panel').scrollTop = top;
    }
    if (active) {
      const el = shadow.querySelector(`[data-focus="${active}"]`);
      if (el) el.focus({ preventScroll: true });
      // 다시 그려도 쓰던 자리에서 이어 쓴다.
      if (el && el.tagName === 'INPUT') el.setSelectionRange(caret, caret);
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (sender.id !== chrome.runtime.id) return;
    const roomId = roomOf(location.pathname);
    if (msg.type === 'sj:backfill-state' && roomId && msg.runId === frameRun()) {
      // 앞서 보낸 턴을 모두 합친 다음에 상태를 바꾼다.
      enqueue(() => finishScan(msg.state, roomId));
      return;
    }
    if (msg.type === 'sj:jump-state' && roomId && msg.runId === frameRun()) {
      jumpFailed = msg.state === 'failed';
      away = msg.state === 'away' || (away && msg.state === 'failed');
      const onButton = shadow.activeElement && shadow.activeElement.getAttribute('data-focus') === 'to-bottom';
      // 버튼이 사라지면 키보드 위치를 눌렀던 문장으로 돌려준다.
      render(!away && onButton ? jumpedFrom : undefined);
      return;
    }
    if (msg.type !== 'sj:snapshot') return;
    if (!roomId || msg.snapshot.runId !== frameRun()) return;
    enqueue(() => apply(msg.snapshot, roomId));
  });

  const post = (type, data) => chrome.runtime.sendMessage({ ...data, type }).catch(() => {});
  const rescan = () => post('sj:rescan');
  // 제타는 새로고침 없이 방을 옮긴다. 주소가 바뀌면 이전 방의 기록을 내린다.
  let path = location.pathname;
  const watch = setInterval(() => {
    if (!alive()) {
      clearInterval(watch);
      stale = true;
      render();
    } else if (path !== location.pathname) {
      path = location.pathname;
      if (current && current.roomId !== roomOf(path)) {
        current = null;
        scan = null;
        away = false;
        jumpFailed = false;
        clearTimeout(beatTimer);
        beat = null;
        hideToast();
        render();
        rescan();
      }
    }
  }, 500);

  document.documentElement.append(host);
  render();
  enqueue(async () => {
    const got = { ...(await chrome.storage.local.get('sj:settings')), ...(await chrome.storage.local.get('sj:profile')), ...(await chrome.storage.local.get('sj:ai')) };
    if (got['sj:ai']) aiCode = got['sj:ai'].code || '';
    if (got['sj:profile']) lastName = got['sj:profile'].name || '';
    if (got['sj:settings']) effects = got['sj:settings'].effects !== false;
  });
  rescan();
})();
