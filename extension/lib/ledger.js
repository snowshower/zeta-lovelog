// 방과 분기 하나의 기록. 턴 단위로 교체하고 집계는 매번 다시 계산하므로 중복이 쌓이지 않는다.
// 저장하는 것은 턴 키, 판정, 짧은 근거뿐이고 대화 전문은 저장하지 않는다.
(function (root) {
  'use strict';

  const emptyLedger = () => ({ v: 1, startedAt: null, turns: [] });

  // incoming: 화면에 보이는 연속 구간의 턴 [{ key, hits, nameKnown, complete }], 위에서 아래 순서.
  // tailKnown: 마지막 메시지까지 화면에 있어서, 그 뒤의 기존 턴은 삭제되었다고 볼 수 있을 때만 true.
  // whole: 방 전체가 화면에 있을 때 true. 기존 기록과 겹치는 턴이 없으면 대화를 처음부터 다시 시작한 것이다.
  function merge(ledger, incoming, { tailKnown = false, whole = false, now = null } = {}) {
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
      } else {
        const next = { key: t.key, hits: t.hits, nameKnown: t.nameKnown, complete: !!t.complete };
        for (const k of ['scene', 'mine', 'tense', 'flutter', 'ai']) if (t[k]) next[k] = t[k];
        fresh.push(next);
      }
    }
    if (!fresh.length) return { ledger, changed: false };
    if (whole && ledger.turns.length && !fresh.some((t) => known.has(t.key))) {
      return { ledger: { ...ledger, startedAt: now, turns: fresh }, changed: true };
    }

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
    const ids = ['name', 'laugh', 'face', 'blush', 'avert', 'gaze'];
    const evidence = Object.fromEntries(ids.map((id) => [id, []]));
    const done = ledger.turns.filter((t) => t.complete);
    let n = 0;
    for (const t of done) {
      n += 1;
      for (const id of ids) {
        // 표정 변화는 홍조까지 함께 센다.
        const hit = t.hits[id] || (id === 'face' && t.hits.blush);
        if (hit) evidence[id].push({ turn: n, key: t.key, ...hit });
      }
    }
    const counts = Object.fromEntries(ids.map((id) => [id, evidence[id].length]));
    if (!userNameSet) counts.name = null;
    // 바라봄과 표정 변화는 목록에만 남기고 카드로 만들지 않는다. 홍조는 따로 카드가 된다.
    // 시선 돌림은 지루하거나 딴 일을 할 때도 나온다. 내가 웃은 것을 보다가 돌린 때만 설렌 순간으로 본다.
    const shy = (e) => { const t = done[e.turn - 1]; return !!t.scene && !t.tense; };
    const firsts = ids
      .filter((id) => id !== 'gaze' && id !== 'face')
      .map((id) => ({ action: id, ...(id === 'avert' ? evidence[id].find(shy) : evidence[id][0]) }))
      .filter((f) => f.key)
      .sort((a, b) => b.turn - a.turn);
    return { turns: n, counts, evidence, firsts, cards: cardsOf(done, firsts), gap: ledger.turns.some((t) => t.gap) };
  }

  // 한 턴에 처음이 여러 개면 카드 한 장으로 합친다. 매번 기록에서 다시 계산하므로 턴을 지우거나 고치면 카드도 따라 바뀐다.
  function cardsOf(done, firsts) {
    const cards = [];
    for (const f of firsts) {
      let card = cards.find((c) => c.key === f.key);
      if (!card) cards.push((card = { key: f.key, turn: f.turn, items: [], link: null }));
      card.items.push(f);
    }
    // 특별한 순간: 내가 먼저 했던 것을 나중에 상대가 처음 해 주었을 때. 한 턴에 여럿이면 이 순서로 하나만 잇는다.
    for (const card of cards) {
      if (done[card.turn - 1].tense) continue;
      for (const action of ['laugh', 'name', 'blush']) {
        if (card.link || !card.items.some((f) => f.action === action)) continue;
        card.link = linkOf(done, card.turn - 1, action);
      }
    }
    return cards;
  }

  // 웃음은 상대가 나를 보다가 시선을 돌린 장면 가운데 가장 가까운 것과, 이름과 홍조는 내가 처음 한 때와 잇는다.
  // 앞선 턴에서만 찾는다. 턴 번호는 거리를 잴 때만 쓴다.
  function linkOf(done, at, action) {
    const past = done.slice(0, at).map((t, i) => ({ t, i })).filter(({ t }) => !t.tense && (action === 'laugh' ? t.scene : t.mine && t.mine[action]));
    const found = action === 'laugh' ? past.at(-1) : past[0];
    if (!found) return null;
    const { t, i } = found;
    return { action, key: t.key, ...(action === 'laugh' ? t.scene : { own: t.mine[action] }), far: at - i >= 10 };
  }

  const QUIET_START = 5;
  const QUIET_BETWEEN = 5;

  // 방금 받은 답(key)을 알릴지 정한다. 새 카드가 아니거나 이미 알린 턴이면 null, 조용히 저장할 때는 quiet.
  function announce(ledger, key, { alerts = [], userNameSet = false } = {}) {
    const sum = summarize(ledger, { userNameSet });
    const card = sum.cards.find((c) => c.key === key);
    if (!card || alerts.includes(key)) return null;
    const done = ledger.turns.filter((t) => t.complete);
    const recent = done.slice(Math.max(0, card.turn - 1 - QUIET_BETWEEN), card.turn - 1).some((t) => alerts.includes(t.key));
    return { card, quiet: card.turn <= QUIET_START || recent || !!done[card.turn - 1].tense };
  }

  const REST = 72;
  const LIVELY = 108;
  const GAIN = { gaze: 6, name: 10, face: 10, avert: 10, laugh: 14, blush: 16 };

  // 한 답에 담긴 반응의 크기. 설렘이 아니어도 화나 긴장으로 마음이 흔들리면 심장은 빨리 뛴다.
  const gainOf = (t) => Object.keys(GAIN).reduce((n, id) => n + (t.hits[id] ? GAIN[id] : 0), (t.flutter ? 12 : 0) + (t.tense ? 14 : 0));
  const STRONG = 16;

  // 가상 심박수. 답마다 들뜬 만큼의 절반이 가라앉고 새 반응만큼 오른다. 처음은 92, 특별한 순간은 112까지 오른다.
  // 끝난 답마다 그때의 심박수를 차례로 돌려준다.
  function beats(ledger, { userNameSet = false } = {}) {
    const out = [];
    const cards = new Map(summarize(ledger, { userNameSet }).cards.map((c) => [c.key, c]));
    let extra = 0;
    for (const t of ledger.turns) {
      if (!t.complete) continue;
      const gain = gainOf(t);
      // 크게 흔들린 답에서는 바로 앞보다 내려가지 않는다. 특별한 순간의 112만 108로 돌아온다.
      extra = Math.min(LIVELY - REST, Math.max(extra / 2 + gain, gain >= STRONG ? extra : 0));
      const card = !t.tense && cards.get(t.key);
      if (card) extra = Math.max(extra, card.link ? 40 : 20);
      if (extra < 2) extra = 0;
      out.push({ key: t.key, bpm: REST + Math.round(extra) });
    }
    return out;
  }
  const pulse = (ledger, opts) => (beats(ledger, opts).at(-1) || { bpm: REST }).bpm;

  const api = { emptyLedger, merge, summarize, announce, gainOf, beats, pulse };
  root.SJ = Object.assign(root.SJ || {}, { ledger: api });
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
