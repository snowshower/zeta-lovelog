// 제타 채팅 목록 DOM을 턴으로 바꾼다. 셀렉터가 바뀌면 이 파일만 고친다.
//
// 확인한 구조 (2026-12-31)
// - 목록: [role=log] 안의 가상 스크롤. 화면 근처의 [data-index][data-key] 항목만 DOM에 있다.
// - 저장된 메시지 키: message-<id>. 이번 접속에서 받은 답은 reply-<턴>이고 새로고침하면 message-<id>로 바뀐다.
//   그래서 새로고침해도 그대로인 '사용자 메시지의 키'를 턴 키로 쓴다.
// - 보내는 중인 입력은 pending-user-message, 생성 중인 답은 [data-live-reply] 안에 그려진다.
// - 한 답 안에 말풍선과 내레이션이 여러 개 들어간다. 사용자 말풍선 행에는 ml-auto가 있다.
(function (root) {
  'use strict';

  const ITEM = '[role="log"] [data-index][data-key]';

  // 제타가 한 번에 불러오는 양보다 충분히 작은 값. 목록 맨 앞 안내 항목은 위에 대화가 더 있어도 그려지므로 근거로 쓰지 않는다.
  const WHOLE_MAX = 10;

  // em은 기울임 지문, 나머지는 대사. 문단과 줄바꿈은 문장 경계로 남긴다.
  function segments(el) {
    const out = [];
    const push = (kind, text) => {
      const last = out[out.length - 1];
      if (last && last.kind === kind) last.text += text;
      else out.push({ kind, text });
    };
    const walk = (node, italic) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) push(italic ? 'action' : 'speech', child.data);
        else if (child.nodeType === 1) {
          const tag = child.tagName;
          if (tag === 'BR') push(italic ? 'action' : 'speech', '\n');
          else {
            // 지문의 여는 별표가 목록 기호로 해석되면 '• 지문*'으로 그려진다.
            const broken = tag === 'LI' && /\*\s*$/.test(child.textContent);
            walk(child, italic || tag === 'EM' || broken);
            if (/^(P|DIV|LI|H\d|BLOCKQUOTE)$/.test(tag)) push(italic ? 'action' : 'speech', '\n');
          }
        }
      }
    };
    walk(el, false);
    return out.map((s) => ({ ...s, text: s.text.replace(/\*\s*$/gm, '').trim() })).filter((s) => s.text);
  }

  // 마지막 답은 옆으로 넘기는 슬라이드다. 재생성 후보와 '다시 생성' 로딩 칸이 화면 밖에 늘 그려져 있으므로
  // 목록의 가로 범위 안에 있는 것만 현재 답과 생성 중 표시로 본다.
  function onStage(el, box) {
    const r = el.getBoundingClientRect();
    if (!box.width || !r.width) return true;
    const center = r.left + r.width / 2;
    return center > box.left && center < box.right;
  }

  function readItem(item, box) {
    const blocks = [];
    let userName = '';
    for (const chat of item.querySelectorAll('.chat')) {
      if (chat.parentElement.closest('.chat') || !onStage(chat, box)) continue;
      const row = chat.closest('.items-start.py-2');
      const inItem = row && item.contains(row);
      const label = inItem ? row.querySelector('span.caption1') : null;
      const name = label && !label.hasAttribute('aria-hidden') ? label.textContent.trim() : '';
      if (inItem && row.classList.contains('ml-auto')) {
        userName = name || userName;
        blocks.push({ side: 'user', text: segments(chat) });
      } else if (inItem) {
        for (const s of segments(chat)) blocks.push({ side: 'character', name, ...s });
      } else {
        const text = segments(chat).map((s) => s.text).join('\n');
        if (text) blocks.push({ side: 'narrator', kind: 'narration', text });
      }
    }
    return {
      index: Number(item.dataset.index),
      key: item.dataset.key,
      bottom: item.getBoundingClientRect().bottom,
      live: [...item.querySelectorAll('[data-live-reply], [data-testid="message-loading"], textarea')].some((el) => onStage(el, box)),
      isUser: blocks.length > 0 && blocks.every((b) => b.side === 'user'),
      userName,
      mine: blocks.filter((b) => b.side === 'user').flatMap((b) => b.text),
      blocks: blocks.filter((b) => b.side !== 'user'),
    };
  }

  // 번호가 끊기지 않는 가장 긴 구간만 쓴다.
  function longestRun(items) {
    let best = [];
    let run = [];
    for (const it of items) {
      if (run.length && it.index !== run[run.length - 1].index + 1) run = [];
      run.push(it);
      if (run.length > best.length) best = run.slice();
    }
    return best;
  }

  function read(doc) {
    const nodes = [...doc.querySelectorAll(ITEM)];
    if (!nodes.length) return null;
    const box = nodes[0].closest('[role="log"]').getBoundingClientRect();
    const items = longestRun(nodes.map((n) => readItem(n, box)).sort((a, b) => a.index - b.index));
    const last = items[items.length - 1];
    const listBottom = nodes[0].parentElement.getBoundingClientRect().bottom;
    const atTail = !doc.querySelector('[data-testid="chat-jump-to-latest"]') && Math.abs(listBottom - last.bottom) < 4;

    const turns = [];
    const speakers = {};
    let userName = '';
    let turn = null;
    for (const it of items) {
      if (it.isUser || it.key === 'pending-user-message') {
        userName = it.userName || userName;
        if (turn) turn.complete = !turn.live;
        // 아직 저장되지 않은 입력은 새로고침 후에도 남는 키가 없으므로 확정될 때까지 기다린다.
        turn = it.key.startsWith('message-') ? { key: it.key, live: false, complete: false, user: it.mine, blocks: [] } : null;
        if (turn) turns.push(turn);
        continue;
      }
      for (const b of it.blocks) if (b.side === 'character' && b.name) speakers[b.name] = (speakers[b.name] || 0) + 1;
      // 첫 사용자 입력 이전의 도입부와, 입력이 화면 밖에 있는 잘린 턴은 세지 않는다.
      if (!turn) continue;
      turn.live = turn.live || it.live;
      turn.blocks.push(...it.blocks.map(({ kind, text, name }) => ({ kind, text, speaker: name || '' })));
    }
    const busy = items.some((it) => it.live || it.key === 'pending-user-message');
    if (turn) turn.complete = atTail && !turn.live && turn.blocks.length > 0;
    return {
      turns: turns.map(({ key, complete, user, blocks }) => ({ key, complete, user, blocks })),
      speakers,
      userName,
      busy,
      tailKnown: atTail && !busy,
      // 불러온 목록의 처음부터 끝까지 다 보이고 아주 짧으면, 위에 더 불러올 대화가 없는 갓 시작한 방이다.
      whole: atTail && !busy && items[0].index === 0 && items.length <= WHOLE_MAX,
    };
  }

  const api = { read };
  root.SJ = Object.assign(root.SJ || {}, { reader: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
