// AI 탐지 서버 주소. 비워 두면 AI 메뉴가 나오지 않고 규칙으로만 기록한다.
(function (root) {
  root.SJ = Object.assign(root.SJ || {}, { config: { aiEndpoint: 'https://zeta-lovelog.vercel.app/api/detect' } });
})(globalThis);
