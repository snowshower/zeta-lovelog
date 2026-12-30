// 제타 상위 페이지의 관찰일지 패널. 채팅 프레임이 보낸 턴을 판정하고 방별 기록에 합친다.
(function () {
  'use strict';
  if (window.top !== window || document.getElementById('simjeung-root')) return;

  const { detect, ledger: L } = globalThis.SJ;
  const FIRST_TITLE = {
    name: '처음 내 이름을 부른 순간',
    laugh: '처음 웃은 순간',
    blush: '처음 얼굴을 붉힌 순간',
    avert: '처음 시선을 돌린 순간',
  };

  let current = null; // { id, record, snapshot }
  let openRow = null;
  let openCard = null;
  let editingName = false;
  let collapsed = window.innerWidth < 1100;
  let stale = false;
  let jumpFailed = false;
  let away = false; // 장면으로 옮겨 가서 최신 대화가 화면 밖에 있다
  let jumpedFrom = null;
  let scan = null; // 지난 대화 읽기 상태: running | busy | stopped | failed
  const hasGap = (record) => record.ledger.turns.some((t) => t.gap);
  // 이름을 새로 정해서 아직 호명을 찾아보지 않은 턴이 있다.
  const nameStale = (record) => !!record.userName && record.ledger.turns.some((t) => t.complete && !t.nameKnown);

  const alive = () => !!(globalThis.chrome && chrome.runtime && chrome.runtime.id);
  // 제타에서 분기를 만들면 새 방 주소가 생기므로 방 주소만으로 분기까지 구분된다.
  const roomOf = (path) => (path.match(/\/rooms\/([\w-]+)/) || [])[1] || null;
  const keyOf = (roomId) => `sj:room:${roomId}`;
  const frameRun = () => {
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
    // 제타에서 정한 이름을 그대로 쓴다. 사용자가 패널에서 직접 정했으면 그 이름이 우선이다.
    if (snap.userName && !stored.manualName && snap.userName !== stored.userName) {
      record.userName = snap.userName;
      if (stored.userName) record.pastNames = [...new Set([...(stored.pastNames || []), stored.userName])];
    }
    const merged = L.merge(record.ledger, judge(snap, record), { tailKnown: snap.tailKnown, now: Date.now() });
    const next = { ...record, ledger: merged.ledger };
    if (JSON.stringify(next) !== JSON.stringify(stored)) await chrome.storage.local.set({ [id]: next });
    if (!current || current.id !== id) {
      openRow = null;
      openCard = null;
      editingName = false;
    }
    current = { id, roomId, record: next, snapshot: snap };
    if (scan === 'running' && !hasGap(next) && !nameStale(next)) post('sj:backfill-enough');
    render();
  }

  async function saveName(name) {
    if (!current) return;
    const { id, roomId, snapshot } = current;
    const record = await load(id);
    record.userName = name.trim() || snapshot.userName || '';
    record.manualName = !!name.trim();
    record.pastNames = [];
    // 이름이 바뀌면 예전 이름으로 센 호명은 근거가 아니다. 화면에 남은 턴부터 다시 판정한다.
    record.ledger.turns = record.ledger.turns.map((t) => {
      const { name: _drop, ...hits } = t.hits;
      return { ...t, hits, nameKnown: false };
    });
    await chrome.storage.local.set({ [id]: record });
    editingName = false;
    await apply(snapshot, roomId);
  }

  // 관찰 상대를 바꾸면 이전 상대의 기록과 섞이지 않게 이 방의 기록을 새로 시작한다.
  async function saveCharacter(name) {
    if (!current) return;
    const { id, roomId, snapshot } = current;
    const record = await load(id);
    await chrome.storage.local.set({ [id]: { ...record, characterName: name, ledger: L.emptyLedger() } });
    openRow = null;
    openCard = null;
    await apply(snapshot, roomId);
  }

  const host = document.createElement('div');
  host.id = 'simjeung-root';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = globalThis.SJ.panelCss;
  const view = document.createElement('div');
  shadow.append(style, view);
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
          post('sj:jump', { key: e.key, quote: e.quote, order: current.record.ledger.turns.map((t) => t.key) });
          render();
        },
      },
      e.quote
    );
  const jumpHint = () =>
    h('p', { class: 'meta', role: 'status' }, jumpFailed ? '대화창에서 이 장면을 찾지 못했어요.' : '그 순간 다시 보기');

  const since = (record) => {
    if (!record.ledger.startedAt) return '이제부터 기록해요';
    const d = new Date(record.ledger.startedAt);
    return `${d.getMonth() + 1}월 ${d.getDate()}일부터 기록했어요`;
  };

  function rows(sum) {
    return detect.ACTIONS.map(({ id, label }) => {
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
      if (count === null) body = h('p', { class: 'empty' }, '내 이름을 정하면 이때부터 이름 부름을 기록해요.');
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

  function nameEditor(record) {
    if (!editingName) {
      return h(
        'button',
        {
          class: 'link',
          'data-focus': 'name-edit',
          onclick: () => {
            editingName = true;
            render('name-input');
          },
        },
        record.userName ? `내 이름: ${record.userName}` : '내 이름 정하기'
      );
    }
    return h(
      'form',
      {
        class: 'name',
        onsubmit: (e) => {
          e.preventDefault();
          const value = e.target.elements.who.value;
          enqueue(() => saveName(value));
        },
      },
      h('input', { name: 'who', 'data-focus': 'name-input', 'aria-label': '대화 속 내 이름', placeholder: '대화 속 내 이름', maxlength: '20', autocomplete: 'off', value: record.userName }),
      h('button', { class: 'save', 'data-focus': 'name-save' }, '저장')
    );
  }

  // 다른 기기에서 이어 해서 빠진 대화가 있거나 이름을 바꿨을 때만, 기록을 시작한 턴까지 거슬러 읽는다.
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
    }[scan] || (gap ? '그사이 읽지 못한 대화가 있어요.' : '지난 기록에서도 새 이름을 찾아볼 수 있어요.');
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

  function log(sum) {
    if (openCard) {
      const card = sum.firsts.find((f) => f.action === openCard);
      if (card) {
        return [
          h('button', { class: 'link', 'data-focus': 'back', onclick: () => { const c = openCard; openCard = null; render(`card-${c}`); } }, '← 이전'),
          h(
            'article',
            { class: 'card' },
            h('h3', {}, FIRST_TITLE[card.action]),
            quoteButton(card, 'card-quote'),
            jumpHint()
          ),
        ];
      }
      openCard = null;
    }
    if (!sum.firsts.length) return h('p', { class: 'empty' }, '첫 순간이 생기면 여기에 남아요.');
    return sum.firsts.map((f) =>
      h(
        'button',
        { class: 'row', 'data-focus': `card-${f.action}`, onclick: () => { openCard = f.action; jumpFailed = false; render('back'); } },
        h('span', {}, FIRST_TITLE[f.action]),
        h('span', { class: 'meta', 'aria-hidden': 'true' }, '›')
      )
    );
  }

  function toggle() {
    collapsed = !collapsed;
    render(collapsed ? 'open' : 'close');
  }

  function render(focus) {
    const active = focus || (shadow.activeElement && shadow.activeElement.getAttribute('data-focus'));
    // 이름을 입력하는 도중 새 턴이 와도 입력 내용을 지우지 않는다.
    const draft = shadow.querySelector('input');
    const typed = draft && editingName ? draft.value : null;
    const scroller = shadow.querySelector('.panel');
    const top = scroller ? scroller.scrollTop : 0;

    if (collapsed) {
      view.replaceChildren(h('button', { class: 'heart', 'data-focus': 'open', 'aria-label': '심증 패널 열기', onclick: toggle }, '♥'));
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
        const sum = L.summarize(current.record.ledger, { userNameSet: !!current.record.userName });
        body = [
          h('section', {}, h('h2', {}, '관찰 기록'), h('p', { class: 'meta' }, since(current.record)), backfill(current.record), rows(sum), nameEditor(current.record)),
          h('section', {}, h('h2', {}, '러브로그'), log(sum)),
          away && h('div', { class: 'bottom' }, h('button', { class: 'save', 'data-focus': 'to-bottom', onclick: () => post('sj:bottom') }, '최신 대화로 돌아가기 ↓')),
        ];
      }
      view.replaceChildren(h('aside', { class: 'panel', 'aria-label': '심증 관찰일지' }, head, body));
      const input = shadow.querySelector('input');
      if (input && typed !== null) input.value = typed;
      shadow.querySelector('.panel').scrollTop = top;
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
        render();
        rescan();
      }
    }
  }, 500);

  document.documentElement.append(host);
  render();
  rescan();
})();
