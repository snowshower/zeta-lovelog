// 시연 화면의 메시지 통로와 저장소. 실제 방의 기록과 섞이지 않도록 이 탭의 메모리에만 둔다.
(function () {
  'use strict';
  const memory = {};
  const toPanel = [];
  const toFrame = [];
  const cast = (list, msg) => setTimeout(() => list.forEach((f) => f(structuredClone(msg), { id: 'demo' })));
  const side = (own, other) => ({
    run: 'demo',
    quietMs: 40,
    runtime: { id: 'demo', onMessage: { addListener: (f) => own.push(f) }, sendMessage: async (msg) => cast(other, msg) },
  });
  globalThis.SJ = Object.assign(globalThis.SJ || {}, {
    bridge: {
      ...side(toPanel, toFrame),
      room: 'demo',
      openFrom: 760,
      storage: {
        local: {
          get: async (k) => (k in memory ? { [k]: structuredClone(memory[k]) } : {}),
          set: async (o) => void Object.assign(memory, structuredClone(o)),
        },
      },
    },
    frameBridge: side(toFrame, toPanel),
    demoRecord: () => structuredClone(memory['sj:room:demo'] || null),
  });
})();
