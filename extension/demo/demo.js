// 시연 순서만 맡는다. 판정, 집계, 연출은 모두 실제 확장과 같은 코드가 한다.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const plain = new URLSearchParams(location.search).has('plain');
  const turns = plain ? SJ.demo.withoutScene : SJ.demo.story;
  $('plain').checked = plain;
  $('plain').addEventListener('change', (e) => location.replace(e.target.checked ? '?plain' : location.pathname));
  $('restart').addEventListener('click', () => location.reload());

  const status = (text) => ($('status').textContent = text);
  const frameReady = async () => {
    while (!SJ.chat) await new Promise((r) => setTimeout(r, 50));
  };

  $('before').addEventListener('click', async () => {
    $('before').disabled = true;
    await frameReady();
    for (let i = 0; i < 33; i += 1) {
      status(`${i + 1} / 33`);
      await SJ.chat.play(i + 1, turns[i], 110);
    }
    status('이제 34턴을 재생해 보세요.');
    $('before').classList.remove('next');
    $('unlock').classList.add('next');
    $('unlock').disabled = false;
    $('unlock').focus();
  });

  $('unlock').addEventListener('click', async () => {
    $('unlock').disabled = true;
    status('');
    await SJ.chat.play(34, turns[33], 700);
    status('알림이나 설렌 순간을 눌러 보세요.');
  });
})();
