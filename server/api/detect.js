// Vercel 함수. API 키와 초대 코드는 환경 변수에만 있고, 대화 내용은 저장하거나 로그로 남기지 않는다.
import Anthropic from '@anthropic-ai/sdk';
import { handle, memoryCounter, parseCodes } from '../lib/handler.js';
import { SCHEMA, SYSTEM } from '../lib/prompt.js';

export const config = { maxDuration: 30 };

let client;

async function ask(input) {
  client ??= new Anthropic({ timeout: 12000, maxRetries: 1 });
  const response = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 2048,
    // 짧은 글에서 구절만 옮기는 일이라 생각 과정을 끄고 답을 빨리 받는다.
    thinking: { type: 'disabled' },
    system: SYSTEM,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: JSON.stringify(input) }],
  });
  // 거절하거나 중간에 끊긴 답은 쓰지 않는다. 확장이 규칙으로 판정한다.
  if (response.stop_reason !== 'end_turn') return null;
  const text = response.content.filter((b) => b.type === 'text').at(-1);
  return text ? JSON.parse(text.text) : null;
}

const slow = memoryCounter();

// Upstash Redis를 연결하면 하루 사용량을 모든 서버가 함께 센다. 없으면 서버마다 따로 센다.
function counter() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return slow;
  return async (key, seconds) => {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify([['INCR', `lovelog:${key}`], ['EXPIRE', `lovelog:${key}`, seconds]]),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`counter ${res.status}`);
    return (await res.json())[0].result;
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Cache-Control', 'no-store');
  let out;
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    out = await handle({ method: req.method, body: req.body, ip }, { codes: parseCodes(process.env.INVITE_CODES), count: counter(), slow, ask });
  } catch (e) {
    console.error('detect failed', e?.name, e?.status ?? '');
    out = { status: 502, json: { error: 'down' } };
  }
  res.statusCode = out.status;
  if (!out.json) return res.end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(out.json));
}
