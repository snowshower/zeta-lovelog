// 요청 확인, 초대 코드, 사용량 제한. AI 호출과 횟수 저장은 밖에서 받아서 시험하기 쉽게 한다.
import { createHash, timingSafeEqual } from 'node:crypto';
import { ACTIONS } from './prompt.js';

const MAX_CHARS = 12000;
const MAX_BLOCKS = 80;
const PER_MINUTE = 20;
const BAD_PER_MINUTE = 10;
const DEFAULT_DAILY = 300;

const digest = (s) => createHash('sha256').update(s).digest();

// INVITE_CODES="코드:하루횟수,코드:하루횟수"
export function parseCodes(text) {
  return (text || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [code, limit] = s.split(':').map((v) => v.trim());
    return { hash: digest(code), limit: /^\d+$/.test(limit || '') ? Number(limit) : DEFAULT_DAILY };
  });
}

// 한 서버 안에서만 세는 횟수. 서버가 새로 뜨면 0부터 다시 센다.
export function memoryCounter(now = Date.now) {
  const seen = new Map();
  return async (key, seconds) => {
    const t = now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
    const old = seen.get(key);
    const next = old && old.until > t ? { n: old.n + 1, until: old.until } : { n: 1, until: t + seconds * 1000 };
    seen.set(key, next);
    return next.n;
  };
}

const isText = (v, max) => typeof v === 'string' && v.length <= max;

function cleanTurn(body) {
  const { turn, names } = body;
  if (!turn || !names || !isText(names.character, 60) || !isText(names.user, 60)) return null;
  const { user, blocks } = turn;
  if (!Array.isArray(user) || !Array.isArray(blocks) || !blocks.length || user.length + blocks.length > MAX_BLOCKS) return null;
  let total = 0;
  const pick = (b) => {
    if (!b || !['speech', 'action', 'narration'].includes(b.kind) || !isText(b.text, MAX_CHARS)) throw new Error('bad block');
    total += b.text.length;
    return { kind: b.kind, text: b.text, ...(isText(b.speaker, 60) && b.speaker ? { speaker: b.speaker } : {}) };
  };
  try {
    const clean = { names: { character: names.character, user: names.user }, user: user.map(pick), blocks: blocks.map(pick) };
    return total <= MAX_CHARS ? clean : null;
  } catch {
    return null;
  }
}

// 정해진 모양이 아닌 답은 버린다.
export function cleanAnswer(out) {
  if (!out || !Array.isArray(out.events) || typeof out.tense !== 'boolean') return null;
  const events = out.events
    .filter((e) => e && ['character', 'user'].includes(e.who) && ACTIONS.includes(e.action) && isText(e.quote, 600))
    .slice(0, 60)
    .map(({ who, action, quote }) => ({ who, action, quote }));
  return { events, tense: out.tense };
}

export async function handle({ method, body, ip }, { codes, count, slow = count, ask, today = () => new Date().toISOString().slice(0, 10) }) {
  if (method === 'OPTIONS') return { status: 204 };
  if (method !== 'POST') return { status: 405, json: { error: 'method' } };
  if (!body || typeof body !== 'object' || !isText(body.code, 100)) return { status: 400, json: { error: 'request' } };
  const given = digest(body.code.trim());
  const found = codes.filter((c) => timingSafeEqual(c.hash, given))[0];
  if (!found) {
    // 코드를 마구 넣어 보는 것을 늦춘다.
    return (await slow(`bad:${ip}`, 60)) > BAD_PER_MINUTE ? { status: 429, json: { error: 'limit' } } : { status: 401, json: { error: 'code' } };
  }
  if (body.check === true) return { status: 200, json: { ok: true } };
  const input = cleanTurn(body);
  if (!input) return { status: 400, json: { error: 'request' } };
  const id = found.hash.toString('hex').slice(0, 16);
  if ((await slow(`minute:${id}:${ip}`, 60)) > PER_MINUTE) return { status: 429, json: { error: 'limit' } };
  if ((await count(`day:${id}:${today()}`, 90000)) > found.limit) return { status: 429, json: { error: 'limit' } };
  const answer = cleanAnswer(await ask(input));
  return answer ? { status: 200, json: answer } : { status: 502, json: { error: 'answer' } };
}
