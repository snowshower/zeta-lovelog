// AI가 찾은 행동을 원문과 대조해 규칙 판정과 같은 모양으로 바꾼다. DOM과 네트워크를 모르는 순수 함수만 둔다.
// 횟수, 처음인지, 장면 연결, 심박수는 AI가 아니라 ledger.js가 정한다.
(function (root) {
  'use strict';
  const detect = typeof module !== 'undefined' ? require('./detect.js') : root.SJ.detect;

  const squash = (s) => s.replace(/\s+/g, '');
  const clip = (s) => {
    const t = s.replace(/\s+/g, ' ').trim();
    return t.length > 90 ? `${t.slice(0, 89)}…` : t;
  };

  // 같은 턴의 글이 바뀌었는지 알아보는 짧은 표시. 바뀌면 AI의 판정을 더 쓰지 않는다.
  function sigOf(turn) {
    const text = JSON.stringify([...(turn.user || []), ...(turn.blocks || [])].map((b) => [b.kind, b.text]));
    let n = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) n = Math.imul(n ^ text.charCodeAt(i), 0x01000193);
    return `${(n >>> 0).toString(36)}-${text.length.toString(36)}`;
  }

  const bodyOf = (turn, names) => ({
    turn: {
      user: (turn.user || []).map(({ kind, text }) => ({ kind, text })),
      blocks: turn.blocks.map(({ kind, text, speaker }) => ({ kind, text, speaker: speaker || '' })),
    },
    names: { character: names.characterName || '', user: names.userAlias || names.userName || '' },
  });

  // 근거 구절이 지문에 그대로 있을 때만 인정하고, 그 구절이 든 문장을 돌려준다.
  function locate(turn, event) {
    const needle = squash(event.quote);
    if (needle.length < 2) return null;
    const own = (turn.user || []).flatMap((b) =>
      b.kind === 'action' ? [b.text] : [...b.text.matchAll(/\(([^)]+)\)/g)].map((m) => m[1])
    ).map((text) => ({ text, kind: 'action', mine: true }));
    const theirs = (turn.blocks || []).filter((b) => b.kind !== 'speech');
    const places = event.who === 'user' ? [...own, ...theirs] : theirs;
    const base = event.who === 'user' ? -own.length : 0;
    for (let i = 0; i < places.length; i += 1) {
      const at = squash(places[i].text).indexOf(needle);
      if (at < 0) continue;
      let passed = 0;
      for (const s of detect.sentences(places[i].text)) {
        passed += squash(s).length;
        if (passed > at) return { at: [base + i, at], quote: clip(s), kind: places[i].kind, ...(places[i].mine ? { mine: true } : {}) };
      }
    }
    return null;
  }

  // 이름은 규칙이 정확하므로 규칙의 판정을 그대로 쓴다.
  function verdictOf(turn, answer, rule) {
    const found = [];
    for (const e of answer.events) {
      const place = locate(turn, e);
      if (place) found.push({ ...e, place });
    }
    found.sort((a, b) => a.place.at[0] - b.place.at[0] || a.place.at[1] - b.place.at[1]);
    const strip = ({ at: _at, ...rest }) => rest;
    const first = (who, action) => {
      const e = found.find((f) => f.who === who && f.action === action);
      return e && strip(e.place);
    };
    const hits = {};
    if (rule.hits.name) hits.name = rule.hits.name;
    for (const id of ['laugh', 'blush', 'face', 'avert', 'gaze']) {
      const hit = first('character', id);
      if (hit) hits[id] = hit;
    }
    const out = { hits, nameKnown: rule.nameKnown };

    // 내가 웃고, 상대가 나를 보고, 시선을 돌린 순서일 때만 장면으로 남긴다.
    let laugh = null;
    let gazed = false;
    for (const e of found) {
      if (e.who === 'user' && e.action === 'laugh') laugh = laugh || strip(e.place);
      else if (e.who === 'character' && e.action === 'gaze') gazed = gazed || !!laugh;
      else if (e.who === 'character' && e.action === 'avert' && gazed) {
        out.scene = { laugh, quote: e.place.quote, kind: e.place.kind };
        break;
      }
    }
    const mine = {};
    if (rule.mine && rule.mine.name) mine.name = rule.mine.name;
    const blush = first('user', 'blush');
    if (blush) mine.blush = blush;
    if (mine.name || mine.blush) out.mine = mine;
    if (answer.tense || rule.tense) out.tense = true;
    if (first('character', 'flutter')) out.flutter = true;
    out.ai = sigOf(turn);
    return out;
  }

  const api = { sigOf, bodyOf, verdictOf };
  root.SJ = Object.assign(root.SJ || {}, { ai: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
