// 채팅 프레임의 변화를 지켜보다가, 잠잠해지면 보이는 턴을 상위 패널로 보낸다.
(function () {
  'use strict';
  // 시연 화면은 같은 코드를 쓰되 메시지 통로만 바꿔 끼운다.
  const chrome = globalThis.SJ.bridge || globalThis.chrome;
  const QUIET_MS = chrome.quietMs || 700;
  const runId = new URLSearchParams(location.hash.slice(1)).get('run') || '';
  if (window.top === window || !runId) return;

  let timer = 0;
  let last = '';
  let answering = false; // 답이 만들어지는 것을 이 접속에서 봤다. 새로 받은 답과 지난 기록을 구분한다.
  let peeked = 0;
  let scan = null; // 지난 대화를 훑는 중이면 { stop, byUser }

  function stop() {
    observer.disconnect();
    clearTimeout(timer);
    if (scan) scan.stop = true;
  }

  function send(force) {
    // 확장이 다시 로드되면 이 스크립트는 연결이 끊긴다. 조용히 멈춘다.
    if (!chrome.runtime || !chrome.runtime.id) return stop();
    const snapshot = globalThis.SJ.reader.read(document);
    if (!snapshot) return;
    if (snapshot.busy) answering = true;
    const fresh = answering && snapshot.tailKnown;
    if (fresh) answering = false;
    const text = JSON.stringify(snapshot);
    if (!force && !fresh && text === last) return;
    last = text;
    chrome.runtime.sendMessage({ type: 'sj:snapshot', snapshot: { ...snapshot, fresh, runId } }).catch(() => {});
  }

  const report = (state) => {
    if (chrome.runtime && chrome.runtime.id) chrome.runtime.sendMessage({ type: 'sj:backfill-state', state, runId }).catch(() => {});
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const items = () => [...document.querySelectorAll('[role="log"] [data-index][data-key]')];

  function findScroller() {
    for (let el = items()[0]; el; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    }
    return null;
  }

  // 제타의 목록은 아래에서부터 쌓는다(column-reverse). 맨 아래가 0이고 위로 갈수록 음수다.
  const topOf = (el) => (getComputedStyle(el).flexDirection === 'column-reverse' ? el.clientHeight - el.scrollHeight : 0);

  // 화면 단위로 움직이고(위가 음수) 목록이 실제로 다시 그려질 때까지 기다린다. 그려지기 전에 또 움직이면 중간 대화를 건너뛴다.
  // 탭이 가려진 동안은 그려지지 않으므로, 다시 보일 때까지 여기서 멈춰 있는다.
  async function step(el, screens) {
    const top = topOf(el);
    const target = Math.min(top + el.scrollHeight - el.clientHeight, Math.max(top, el.scrollTop + el.clientHeight * screens));
    const moving = Math.abs(target - el.scrollTop) >= 1;
    let painted = !moving;
    if (!painted) {
      el.addEventListener('scroll', () => requestAnimationFrame(() => requestAnimationFrame(() => (painted = true))), { once: true });
      el.scrollTop = target;
    }
    do await sleep(moving ? 50 : 300);
    while (!painted && !scan.stop);
  }

  // 제타는 화면 근처의 메시지만 그린다. 화면 위아래로 12개씩 더 그려 두므로 두 화면씩 올려도 이어진다.
  // 끝나면 보던 자리로 돌아온다.
  async function backfill() {
    if (scan) return;
    const first = globalThis.SJ.reader.read(document);
    if (!first) return report('failed');
    if (first.busy) return report('busy');
    scan = { stop: false, byUser: false, enough: false };
    report('running');
    const el = findScroller();
    const fromBottom = el ? el.scrollHeight - el.scrollTop + topOf(el) : 0;
    let state = 'done';
    let seen = new Set(items().map((n) => n.dataset.key));
    send(true);
    let idleAtTop = 0;
    let screens = 2;
    while (el && !scan.stop && !scan.enough) {
      const before = el.scrollHeight;
      const from = el.scrollHeight - el.scrollTop + topOf(el);
      await step(el, -screens);
      if (scan.stop) break;
      const keys = items().map((n) => n.dataset.key);
      // 앞 화면과 이어지지 않으면 턴 순서를 알 수 없다. 되돌아가 더 조금씩 올린다.
      if (!keys.some((k) => seen.has(k))) {
        screens /= 2;
        if (screens >= 0.25) {
          el.scrollTop = el.scrollHeight - from + topOf(el);
          await sleep(300);
          continue;
        }
        state = 'failed';
        break;
      }
      const grew = el.scrollHeight !== before || keys.some((k) => !seen.has(k));
      seen = new Set(keys);
      send(true);
      // 맨 위에서는 더 오래된 대화를 불러올 수 있으니, 3초 동안 변화가 없을 때 끝난 것으로 본다.
      idleAtTop = el.scrollTop <= topOf(el) + 1 && !grew ? idleAtTop + 1 : 0;
      if (idleAtTop >= 10) break;
    }
    // 첫 항목까지 닿지 못했으면 다 읽었다고 말하지 않는다.
    if (state === 'done' && !scan.enough && !items().some((n) => n.dataset.index === '0')) state = 'failed';
    if (scan.stop) state = 'stopped';
    if (el && !scan.byUser) el.scrollTop = el.scrollHeight - fromBottom + topOf(el);
    scan = null;
    report(state);
  }

  const NEAR_BOTTOM = 40;
  let away = false; // 장면으로 옮겨 가서 최신 대화가 보이지 않는 상태
  const gapBelow = (el) => topOf(el) + el.scrollHeight - el.clientHeight - el.scrollTop;
  const reportJump = (state) => {
    if (chrome.runtime && chrome.runtime.id) chrome.runtime.sendMessage({ type: 'sj:jump-state', state, runId }).catch(() => {});
  };

  const squash = (s) => s.replace(/\s+/g, '');

  // 공백을 무시하고 문장을 찾아, 그 문장만 감싸는 범위를 만든다. 문장은 여러 요소에 걸쳐 있을 수 있다.
  function rangeOf(chat, needle) {
    const chars = [];
    const walker = document.createTreeWalker(chat, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let i = 0; i < node.data.length; i += 1) if (!/\s/.test(node.data[i])) chars.push([node, i]);
    }
    const at = needle ? chars.map(([n, i]) => n.data[i]).join('').indexOf(needle) : -1;
    if (at < 0) return null;
    const range = document.createRange();
    range.setStart(...chars[at]);
    const [node, i] = chars[at + needle.length - 1];
    range.setEnd(node, i + 1);
    return range;
  }

  // 턴 안에서 근거 문장의 위치를 찾는다. 답을 다시 생성해 문장이 없어졌으면 그 턴의 첫 답으로 가고 강조하지 않는다.
  function findQuote(key, quote, mine) {
    const list = items();
    const from = list.findIndex((n) => n.dataset.key === key);
    if (from < 0) return null;
    const needle = squash(quote.replace(/…$/, ''));
    const box = list[from].closest('[role="log"]').getBoundingClientRect();
    const chats = mine ? [...list[from].querySelectorAll('.chat')] : [];
    for (let i = from + 1; !mine && i < list.length; i += 1) {
      if (list[i].querySelector('.ml-auto .chat')) break;
      chats.push(...[...list[i].querySelectorAll('.chat')].filter((c) => {
        const r = c.getBoundingClientRect();
        const center = r.left + r.width / 2;
        return center > box.left && center < box.right;
      }));
    }
    for (const chat of chats) {
      const range = rangeOf(chat, needle);
      if (range) return { range, place: range };
    }
    return { range: null, place: chats[0] || list[from] };
  }

  let fading = 0;
  function highlight(range) {
    if (!range || !globalThis.Highlight || !CSS.highlights) return;
    clearTimeout(fading);
    CSS.highlights.delete('simjeung-fade');
    CSS.highlights.set('simjeung', new Highlight(range));
    fading = setTimeout(() => {
      CSS.highlights.delete('simjeung');
      CSS.highlights.set('simjeung-fade', new Highlight(range));
      fading = setTimeout(() => CSS.highlights.delete('simjeung-fade'), 700);
    }, 1800);
  }

  // 근거 문장이 있는 곳으로 대화창을 옮긴다. order는 기록된 턴 키를 순서대로 담은 목록이다.
  async function jump({ key, quote, mine, order }) {
    if (scan) return;
    scan = { stop: false, byUser: false };
    const el = findScroller();
    const rank = new Map(order.map((k, i) => [k, i]));
    let screens = 3;
    let last = 0;
    let stuck = 0;
    let target = findQuote(key, quote, mine);
    while (!target && el && !scan.stop && stuck < 10) {
      const seen = items().map((n) => rank.get(n.dataset.key)).filter((i) => i !== undefined);
      // 기록에 없는 턴만 보이면 기록을 시작하기 전이므로 아래로 내려간다.
      const dir = seen.length && Math.min(...seen) > rank.get(key) ? -1 : 1;
      if (last && dir !== last) screens = Math.max(0.5, screens / 2);
      last = dir;
      const before = el.scrollTop;
      const height = el.scrollHeight;
      await step(el, dir * screens);
      stuck = Math.abs(el.scrollTop - before) < 1 && el.scrollHeight === height ? stuck + 1 : 0;
      target = findQuote(key, quote, mine);
    }
    // 새로 그려진 항목의 높이가 정해지면서 위치가 밀릴 수 있어 한 번 더 맞춘다.
    for (let i = 0; target && i < 3 && !scan.stop; i += 1) {
      if (el) {
        const at = target.place.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        el.scrollTop += at.top + Math.min(at.height, box.height) / 2 - (box.top + box.height / 2);
      }
      await sleep(80);
      target = findQuote(key, quote, mine) || target;
    }
    if (target) highlight(target.range);
    const stopped = scan.stop;
    scan = null;
    away = !!el && gapBelow(el) > NEAR_BOTTOM;
    reportJump(!target && !stopped ? 'failed' : away ? 'away' : 'bottom');
  }

  // 장면으로 옮겨 간 뒤 최신 대화로 돌아온다.
  async function toBottom() {
    if (scan) scan.stop = true;
    while (scan) await sleep(50);
    const el = findScroller();
    // 새로 그려진 항목의 높이가 정해지면서 바닥이 밀릴 수 있어 몇 번 맞춘다.
    for (let i = 0; el && i < 4; i += 1) {
      el.scrollTop += gapBelow(el);
      await sleep(80);
    }
    away = false;
    reportJump('bottom');
  }

  // 사용자가 직접 맨 아래로 내려와도 돌아가기 버튼을 치운다.
  addEventListener('scroll', (e) => {
    if (!away || scan || !e.target.closest || !e.target.closest('[role="log"]')) return;
    if (gapBelow(e.target) > NEAR_BOTTOM) return;
    away = false;
    reportJump('bottom');
  }, { capture: true, passive: true });

  // 훑는 중에 사용자가 직접 움직이면 바로 넘겨준다.
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    addEventListener(type, (e) => {
      if (scan && e.isTrusted) Object.assign(scan, { stop: true, byUser: true });
    }, { capture: true, passive: true });
  }

  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(send, QUIET_MS);
    // 답이 쉬지 않고 이어지면 위 타이머가 끝난 뒤에야 돌므로, 생성 중인지는 따로 살핀다.
    if (!answering && Date.now() - peeked > 250) {
      peeked = Date.now();
      const now = globalThis.SJ.reader.read(document);
      answering = !!now && now.busy;
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-key', 'data-index'] });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'sj:rescan') send(true);
    if (msg.type === 'sj:backfill') backfill();
    if (msg.type === 'sj:jump') jump(msg);
    if (msg.type === 'sj:bottom') toBottom();
    if (msg.type === 'sj:backfill-stop' && scan) scan.stop = true;
    if (msg.type === 'sj:backfill-enough' && scan) scan.enough = true;
  });
  timer = setTimeout(send, QUIET_MS);
})();
