// 채팅 프레임과 같은 탭의 상위 패널 사이에서 메시지만 전달한다. 내용을 저장하거나 외부로 보내지 않는다.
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
