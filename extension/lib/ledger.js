// 방과 분기 하나의 기록. 턴 단위로 교체하고 집계는 매번 다시 계산하므로 중복이 쌓이지 않는다.
// 저장하는 것은 턴 키, 판정, 짧은 근거뿐이고 대화 전문은 저장하지 않는다.
(function (root) {
  'use strict';

  const emptyLedger = () => ({ v: 1, startedAt: null, turns: [] });

  // incoming: 화면에 보이는 연속 구간의 턴 [{ key, hits, nameKnown, complete }], 위에서 아래 순서.
  // tailKnown: 마지막 메시지까지 화면에 있어서, 그 뒤의 기존 턴은 삭제되었다고 볼 수 있을 때만 true.
  function merge(ledger, incoming, { tailKnown = false, now = null } = {}) {
    const known = new Map(ledger.turns.map((t, i) => [t.key, i]));
    const fresh = [];
    const seen = new Set();
    for (const t of incoming) {
      if (!t.key || seen.has(t.key)) continue;
      seen.add(t.key);
      const old = known.has(t.key) ? ledger.turns[known.get(t.key)] : null;
      // 생성 중인 턴은 이미 확정된 기록을 덮어쓰지 않고, 새 턴이면 임시로만 둔다.
      if (!t.complete && old && old.complete) {
        const { gap: _gap, ...kept } = old;
        fresh.push(kept);
      } else fresh.push({ key: t.key, hits: t.hits, nameKnown: t.nameKnown, complete: !!t.complete });
    }
    if (!fresh.length) return { ledger, changed: false };

    // 겹치는 턴도 없고 맨 끝도 아니면 어디에 놓을지 알 수 없다. 이어지는 구간이 보일 때까지 기다린다.
    if (ledger.turns.length && !tailKnown && !fresh.some((t) => known.has(t.key))) return { ledger, changed: false };

    const anchors = fresh.filter((t) => known.has(t.key)).map((t) => known.get(t.key));
    let before;
    let after;
    if (!anchors.length) {
      before = ledger.turns;
      after = [];
      // 앞 기록과 이어지는지 모른다. 사이에 읽지 못한 턴이 있을 수 있다고 표시해 둔다.
      if (before.length) fresh[0].gap = true;
    } else {
      // 보이는 구간 안에서 사라진 기존 턴은 삭제된 것이다. 구간 밖은 스크롤로 안 보일 뿐이므로 보존한다.
      const lo = Math.min(...anchors);
      const hi = Math.max(...anchors);
      before = ledger.turns.slice(0, lo);
      if (ledger.turns[lo].gap) fresh[0].gap = true;
      after = tailKnown ? [] : ledger.turns.slice(hi + 1);
    }
    const turns = [...before.filter((t) => !seen.has(t.key)), ...fresh, ...after.filter((t) => !seen.has(t.key))];
    const next = { ...ledger, startedAt: ledger.startedAt || now, turns };
    return { ledger: next, changed: JSON.stringify(turns) !== JSON.stringify(ledger.turns) };
  }

  function summarize(ledger, { userNameSet = false } = {}) {
    const ids = ['name', 'laugh', 'blush', 'avert', 'gaze'];
    const evidence = Object.fromEntries(ids.map((id) => [id, []]));
    let n = 0;
    for (const t of ledger.turns) {
      if (!t.complete) continue;
      n += 1;
      for (const id of ids) {
        if (t.hits[id]) evidence[id].push({ turn: n, key: t.key, ...t.hits[id] });
      }
    }
    const counts = Object.fromEntries(ids.map((id) => [id, evidence[id].length]));
    if (!userNameSet) counts.name = null;
    // 바라봄은 목록에만 남기고 카드로 만들지 않는다.
    const firsts = ids
      .filter((id) => id !== 'gaze' && counts[id])
      .map((id) => ({ action: id, ...evidence[id][0] }))
      .sort((a, b) => b.turn - a.turn);
    return { turns: n, counts, evidence, firsts, gap: ledger.turns.some((t) => t.gap) };
  }

  const api = { emptyLedger, merge, summarize };
  root.SJ = Object.assign(root.SJ || {}, { ledger: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
