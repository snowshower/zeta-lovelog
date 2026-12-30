// 제타 상위 페이지의 관찰일지 패널. 채팅 프레임이 보낸 턴을 판정하고 방별 기록에 합친다.
(function () {
  'use strict';
  if (window.top !== window || document.getElementById('simjeung-root')) return;

  const { detect, ledger: L } = globalThis.SJ;
  // 시연 화면은 같은 코드를 쓰되 저장소와 메시지 통로만 바꿔 끼운다.
  const chrome = globalThis.SJ.bridge || globalThis.chrome;
  const FIRST_TITLE = {
    name: '처음 내 이름을 부른 순간',
    laugh: '처음 웃은 순간',
    blush: '처음 얼굴을 붉힌 순간',
    avert: '처음 시선을 돌린 순간',
  };

  let current = null; // { id, record, snapshot }
  let openRow = null;
  let openCard = null;
  let openScenes = false; // 해금된 장면만 보는 화면
  let collapsed = window.innerWidth < (chrome.openFrom || 1100);
  let stale = false;
  let jumpFailed = false;
  let away = false; // 장면으로 옮겨 가서 최신 대화가 화면 밖에 있다
  let jumpedFrom = null;
  let scan = null; // 지난 대화 읽기 상태: running | busy | stopped | failed
  const hasGap = (record) => record.ledger.turns.some((t) => t.gap);
  // 이름을 나중에 알아서 아직 호명을 찾아보지 않은 턴이 있다.
  let lastName = ''; // 가장 최근에 대화할 때 쓴 프로필 이름
  let effects = true; // 하트 연출과 알림
  let beat = null; // 하트가 뛰는 중이면 { kind: 'glow' | 'first' | 'unlock', bpm, start }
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
      } else console.warn('[심증]', e && e.message);
    });
    return queue;
  };

  async function load(id) {
    const got = await chrome.storage.local.get(id);
    return got[id] || { userName: '', characterName: '', ledger: L.emptyLedger() };
  }

  function judge(snap, record) {
    const names = { characterName: record.characterName, userName: record.userName, userAlias: snap.userName };
    // 심증을 켜기 전 대화는 대상이 아니다. 위로 스크롤해도 기록을 시작한 턴보다 앞은 버린다.
    const start = record.ledger.turns[0];
    const from = start ? snap.turns.findIndex((t) => t.key === start.key) : -1;
    return snap.turns.slice(Math.max(0, from)).map((t) => {
      const found = detect.detectTurn(t, names);
      // 제타에서 이름을 바꿨어도 예전 이름으로 부른 순간은 그대로 남긴다.
      for (const old of record.pastNames || []) {
        if (found.hits.name) break;
        const past = detect.detectTurn(t, { ...names, userName: old }).hits.name;
        if (past) found.hits.name = past;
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
    const merged = L.merge(record.ledger, judge(snap, record), { tailKnown: snap.tailKnown, whole: snap.whole, now: Date.now() });
    const next = { ...record, ledger: merged.ledger };
    const news = snap.fresh ? receive(snap, record.ledger, next) : null;
    if (JSON.stringify(next) !== JSON.stringify(stored)) await chrome.storage.local.set({ [id]: next });
    if (!current || current.id !== id) {
      openRow = null;
      openCard = null;
      openScenes = false;
      logsTop = 0;
    }
    current = { id, roomId, record: next, snapshot: snap };
    if (scan === 'running' && !hasGap(next) && !nameStale(next)) post('sj:backfill-enough');
    if (news) celebrate(news, next);
    render();
  }

  // 방금 만들어진 답이면 새 카드가 생겼는지 본다. 다시 읽기, 재진입, 과거 대화는 여기로 오지 않는다.
  function receive(snap, before, next) {
    const turn = snap.turns[snap.turns.length - 1];
    const saved = turn && next.ledger.turns.find((t) => t.key === turn.key);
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
    return { card: found && !found.quiet ? found.card : null, glow: Object.keys(saved.hits).length > 0 };
  }

  function celebrate({ card, glow }, record) {
    if (!effects) return;
    if (card) {
      startBeat(card.link ? 'unlock' : 'first', card.link ? 112 : 92, 4000);
      showToast(card, record);
    } else if (glow && !(beat && beat.bpm > 72)) startBeat('glow', 72, 180);
  }

  function startBeat(kind, bpm, ms) {
    clearTimeout(beatTimer);
    beat = { kind, bpm, start: Date.now() };
    beatTimer = setTimeout(() => {
      beat = null;
      render();
    }, ms);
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
    openScenes = false;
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
        title: '그 순간 다시 보기',
        onclick: () => {
          jumpFailed = false;
          jumpedFrom = focus;
          post('sj:jump', { key: e.key, quote: e.quote, mine: !!e.mine, order: current.record.ledger.turns.map((t) => t.key) });
          render();
        },
      },
      e.quote
    );
  const jumpHint = () =>
    h('p', { class: 'meta', role: 'status' }, jumpFailed ? '대화창에서 이 장면을 찾지 못했어요.' : '그 순간 다시 보기');

  // '한서아'는 제목에서 '서아'로 부른다.
  const shortName = (record) => detect.nameForms(record.characterName).pop() || '상대';
  const withSubject = (name) => {
    const code = name.charCodeAt(name.length - 1) - 0xac00;
    return `${name}${code >= 0 && code <= 11171 && code % 28 ? '이' : '가'}`;
  };
  const titleOf = (card, record) => (card.link ? `이번엔 ${withSubject(shortName(record))} 웃었다` : FIRST_TITLE[card.items[0].action]);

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
      h('span', { class: 'meta' }, card.link ? '✦ 장면 해금' : '♥ 새로운 순간'),
      h('span', { class: 'toast-title' }, titleOf(card, record))
    );
    toast.replaceChildren(button);
    const expire = () => {
      if (button.matches(':hover, :focus-visible')) toastTimer = setTimeout(expire, 500);
      else hideToast();
    };
    toastTimer = setTimeout(expire, 3000);
  }

  function openLog(key) {
    const card = current && cardsNow().find((c) => c.key === key);
    if (!card) return;
    collapsed = false;
    openCard = key;
    openScenes = !!card.link; // 이전을 누르면 모아보기로 돌아간다
    jumpFailed = false;
    if (card.link && effects && (current.record.unread || []).includes(key)) sparkle = { key, start: Date.now() };
    render('back');
    const back = shadow.querySelector('[data-focus="back"]');
    if (back) back.scrollIntoView({ block: 'nearest' });
    const el = shadow.querySelector('.card');
    if (el) el.scrollIntoView({ block: 'nearest' });
    enqueue(() => markRead(key));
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
  const heartRow = () =>
    h(
      'div',
      { class: 'beat' },
      heart(),
      h('span', { class: 'bpm' }, String(beat ? beat.bpm : 72)),
      h('span', { class: 'meta' }, 'BPM · 가상 심박'),
      h('button', { class: 'link', 'data-focus': 'effects', onclick: () => enqueue(toggleEffects) }, effects ? '효과 끄기' : '효과 켜기')
    );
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
    // 시선 돌림은 첫 순간과 장면 연결에만 쓰고 횟수로는 보여 주지 않는다.
    return detect.ACTIONS.filter((a) => a.id !== 'avert').map(({ id, label }) => {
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
      return [button, h('div', { class: 'evidence' }, body)];
    });
  }

  function who(record) {
    if (!record.speakers || record.speakers.length < 2) return h('p', { class: 'who' }, record.characterName || '상대');
    const options = record.speakers.map((n) => h('option', { value: n, selected: n === record.characterName }, n));
    return h('select', { class: 'who', 'data-focus': 'who', 'aria-label': '관찰할 상대', onchange: (e) => { const n = e.target.value; enqueue(() => saveCharacter(n)); } }, options);
  }

  // 제타는 첫 메시지를 보내기 전에는 대화창에 내 프로필 이름을 그리지 않는다. 그동안은 최근에 쓴 이름을 보여 주기만 하고
  // 기록에는 넣지 않는다. 첫 메시지를 보내면 그 방의 실제 이름으로 바뀐다.
  const nameOf = (record) => record.userName || (record.ledger.turns.length ? '' : lastName);
  const nameLine = (record) => nameOf(record) && h('p', { class: 'meta my-name' }, `내 이름: ${nameOf(record)}`);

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

  const cut = (title, quotes) => h('div', { class: 'cut' }, h('p', { class: 'cut-title' }, title), quotes);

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
    const laugh = card.items.find((f) => f.action === 'laugh');
    const rest = card.items.filter((f) => f !== laugh);
    const mine = { ...link.laugh, key: link.key };
    const theirs = { key: link.key, quote: link.quote, kind: link.kind };
    const twinkle = () => sparkle && sparkle.key === card.key && resume(h('i', { class: 'spark', 'aria-hidden': 'true' }, '✧'), sparkle.start);
    return [
      h(
        'article',
        { class: 'card unlocked' },
        twinkle(),
        twinkle(),
        h('p', { class: 'meta' }, '✦ 장면 해금'),
        h('h3', {}, titleOf(card, record)),
        cut('당신이 웃었다', [mine.quote !== theirs.quote && quoteButton(mine, 'card-quote-mine'), quoteButton(theirs, 'card-quote-before')]),
        h('p', { class: 'later' }, h('span', { 'aria-hidden': 'true' }, '·'), link.far ? '한참 뒤' : '그 뒤로', h('span', { 'aria-hidden': 'true' }, '·')),
        cut(`${withSubject(shortName(record))} 웃었다`, quoteButton(laugh, 'card-quote-laugh')),
        jumpHint()
      ),
      rest.length > 0 && h('article', { class: 'card' }, rest.map((f) => [h('h3', {}, FIRST_TITLE[f.action]), quoteButton(f, `card-quote-${f.action}`)])),
    ];
  }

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
    if (!sum.cards.length) return h('p', { class: 'empty' }, '첫 순간이 생기면 여기에 남아요.');
    const unread = record.unread || [];
    const dot = (cards) => cards.some((c) => unread.includes(c.key)) && h('i', { class: 'dot', role: 'img', 'aria-label': '새 기록' });
    const arrow = () => h('span', { class: 'meta', 'aria-hidden': 'true' }, '›');
    const scenes = sum.cards.filter((c) => c.link);
    const others = sum.cards.filter((c) => !c.link);
    if (openScenes && scenes.length) {
      return [
        h('button', { class: 'link', 'data-focus': 'scenes-back', onclick: () => { openScenes = false; render('scenes'); shadow.querySelector('[data-focus="scenes"]').scrollIntoView({ block: 'nearest' }); } }, '← 이전'),
        h('h3', {}, '해금된 장면'),
        scenes.map((c) =>
          h(
            'button',
            { class: 'row special', 'data-focus': `card-${c.key}`, onclick: () => openLog(c.key) },
            h('span', {}, h('span', { class: 'meta' }, '✦ 장면 해금'), titleOf(c, record), dot([c])),
            arrow()
          )
        ),
      ];
    }
    openScenes = false;
    return [
      scenes.length > 0 &&
        h(
          'button',
          { class: 'row special scenes', 'data-focus': 'scenes', onclick: () => { openScenes = true; render('scenes-back'); shadow.querySelector('.panel').scrollTop = 0; } },
          h('span', {}, '✦ 해금된 장면', dot(scenes)),
          h('span', { class: 'meta' }, `${scenes.length}개 ›`)
        ),
      others.length > 0 &&
        h(
          'div',
          { class: 'logs' },
          others.map((c) => h('button', { class: 'row', 'data-focus': `card-${c.key}`, onclick: () => openLog(c.key) }, h('span', {}, titleOf(c, record), dot([c])), arrow()))
        ),
    ];
  }

  // 답을 지워 카드가 사라졌으면 점도 남기지 않는다.
  const hasNews = () => !!current && (current.record.unread || []).length > 0 && cardsNow().some((c) => current.record.unread.includes(c.key));

  function toggle() {
    collapsed = !collapsed;
    render(collapsed ? 'open' : 'close');
  }

  let logsTop = 0;
  function render(focus) {
    const active = focus || (shadow.activeElement && shadow.activeElement.getAttribute('data-focus'));
    const scroller = shadow.querySelector('.panel');
    const top = scroller ? scroller.scrollTop : 0;
    const logs = shadow.querySelector('.logs');
    if (logs) logsTop = logs.scrollTop;

    if (collapsed) {
      view.replaceChildren(h(
          'button',
          { class: 'heart', 'data-focus': 'open', 'aria-label': hasNews() ? '심증 패널 열기, 새 기록 있음' : '심증 패널 열기', onclick: toggle },
          heart(),
          hasNews() && h('i', { class: 'dot' })
        ));
    } else {
      const head = h(
        'header',
        {},
        h('div', {}, h('h1', {}, '심증'), current ? who(current.record) : h('p', { class: 'who' }, '관찰 대기 중')),
        h('button', { class: 'fold', 'data-focus': 'close', 'aria-label': '심증 패널 접기', onclick: toggle }, '접기')
      );
      let body;
      if (stale) body = h('p', { class: 'empty' }, '확장이 업데이트됐어요. 이 페이지를 새로고침해 주세요.');
      else if (!current) body = h('p', { class: 'empty' }, '채팅방을 열면 기록을 시작해요.');
      else {
        const sum = L.summarize(current.record.ledger, { userNameSet: !!nameOf(current.record) });
        const entries = log(sum, current.record);
        // 해금된 장면을 보는 동안에는 관찰 기록을 숨기고 그 장면에만 집중한다.
        body = [
          heartRow(),
          !openScenes && h('section', {}, h('h2', {}, '관찰 기록'), h('p', { class: 'meta' }, since(current.record)), backfill(current.record), rows(sum), nameLine(current.record)),
          h('section', {}, !openScenes && h('h2', {}, '러브로그'), entries),
          away && h('div', { class: 'bottom' }, h('button', { class: 'save', 'data-focus': 'to-bottom', onclick: () => post('sj:bottom') }, '최신 대화로 돌아가기 ↓')),
        ];
      }
      view.replaceChildren(h('aside', { class: 'panel', 'aria-label': '심증 관찰일지' }, head, body));
      shadow.querySelector('.panel').scrollTop = top;
      const list = shadow.querySelector('.logs');
      if (list) list.scrollTop = logsTop;
    }
    if (active) {
      const el = shadow.querySelector(`[data-focus="${active}"]`);
      if (el) el.focus({ preventScroll: true });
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
    const got = { ...(await chrome.storage.local.get('sj:settings')), ...(await chrome.storage.local.get('sj:profile')) };
    if (got['sj:profile']) lastName = got['sj:profile'].name || '';
    if (got['sj:settings']) effects = got['sj:settings'].effects !== false;
  });
  rescan();
})();
