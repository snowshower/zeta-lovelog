importScripts('lib/config.js');

// AI를 켠 방에서만 패널이 부른다. 초대 코드는 여기서 붙이고, 실패하면 패널이 규칙으로 판정한다.
async function askServer(body, code) {
  const url = SJ.config.aiEndpoint;
  if (!url) return { error: 'down' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...body, code: code || (await chrome.storage.local.get('sj:ai'))['sj:ai']?.code || '' }),
      signal: AbortSignal.timeout(15000),
    });
    const out = await res.json().catch(() => null);
    if (res.ok && out) return out;
    return { error: res.status === 401 ? 'code' : res.status === 429 ? 'limit' : 'down' };
  } catch {
    return { error: 'down' };
  }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0) return;
  if (msg.type === 'sj:ai') askServer(msg.body).then(reply);
  else if (msg.type === 'sj:ai-check') askServer({ check: true }, msg.code).then(reply);
  else return;
  return true;
});

// 채팅 프레임과 같은 탭의 상위 패널 사이에서 메시지만 전달한다. 내용을 저장하지 않는다.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (sender.id !== chrome.runtime.id || !sender.tab) return;
  const tabId = sender.tab.id;
  if (['sj:snapshot', 'sj:backfill-state', 'sj:jump-state'].includes(msg.type) && sender.frameId !== 0) {
    chrome.tabs.sendMessage(tabId, { ...msg, frameId: sender.frameId }, { frameId: 0 }).catch(() => {});
  } else if (['sj:rescan', 'sj:backfill', 'sj:backfill-stop', 'sj:backfill-enough', 'sj:jump', 'sj:bottom'].includes(msg.type) && sender.frameId === 0) {
    chrome.tabs.sendMessage(tabId, msg).catch(() => {});
  }
});

// 도구 모음의 러브로그 아이콘을 누르면 가상 인물로 만든 시연을 새 탭에 연다.
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: chrome.runtime.getURL('demo/demo.html') }));
