// 시연용 채팅 프레임. 제타 채팅 목록과 같은 모양으로 그려서 실제와 같은 읽기 코드가 읽게 한다.
(function () {
  'use strict';
  const { bridge: _own, demo } = parent.SJ;
  globalThis.SJ = Object.assign(globalThis.SJ || {}, { bridge: parent.SJ.frameBridge });

  const list = document.querySelector('.list');
  const log = document.querySelector('[role="log"]');
  const el = (cls, ...children) => {
    const n = document.createElement('div');
    n.className = cls;
    n.append(...children);
    return n;
  };
  function text(source) {
    return source.split('|').map((line) => {
      const p = document.createElement('p');
      for (const part of line.split(/(\*[^*]+\*)/).filter(Boolean)) {
        if (part[0] !== '*') p.append(part);
        else {
          const em = document.createElement('em');
          em.textContent = part.slice(1, -1);
          p.append(em);
        }
      }
      return p;
    });
  }
  function bubble(name, source, mine) {
    const label = document.createElement('span');
    label.className = 'caption1';
    label.textContent = name;
    return el(`${mine ? 'ml-auto ' : ''}items-start py-2`, label, el('chat', ...text(source)));
  }
  const block = (source) => (source.startsWith('> ') ? el('narration', el('chat', ...text(source.slice(2)))) : bubble(demo.her, source));
  function add(key, ...children) {
    const item = el('', ...children);
    item.dataset.index = String(list.childElementCount);
    item.dataset.key = key;
    list.append(item);
    log.scrollTop = 0;
    return item;
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // 답을 쓰는 중인 모습을 거친 뒤 완성한다. 실제처럼 '방금 받은 답'으로 읽힌다.
  async function play(number, [mine, ...answer], pace) {
    add(`message-u${number}`, bubble(demo.me, mine, true));
    const typing = document.createElement('p');
    typing.textContent = '…';
    const live = el('', el('items-start py-2', el('chat', typing)));
    live.dataset.liveReply = '';
    const item = add(`message-c${number}`, live);
    await wait(pace);
    item.replaceChildren(...answer.map(block));
    log.scrollTop = 0;
    await wait(pace);
  }
  parent.SJ.chat = { play };
})();
