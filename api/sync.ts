// Holds one encrypted copy of someone's tasks per sync code. The code itself never
// gets here: only a token made from it, which finds the copy but can't open it.
import { createHash } from 'node:crypto';

const MAX_DATA = 1_000_000;
const KEEP_SECONDS = 400 * 24 * 60 * 60;
const NEW_COPIES_PER_DAY = 30;

// Saves only if nobody else saved since the version this device last saw.
const SAVE = `
if (redis.call('HGET', KEYS[1], 'version') or '') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'version', ARGV[2], 'data', ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`;

const hash = (text: string) => createHash('sha256').update(text).digest('hex');

async function redis<T>(...command: (string | number)[]): Promise<T> {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('No database is connected to this project.');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
  });
  const { result, error } = await response.json() as { result: T; error?: string };
  if (error) throw new Error(error);
  return result;
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

async function answer(request: Request): Promise<[number, object]> {
  const { action, token, version, data } = (await request.json().catch(() => null) ?? {}) as Record<string, unknown>;
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return [400, { error: 'bad request' }];
  const key = `sync:${hash(token)}`;

  if (action === 'load') {
    const [current, saved] = await redis<(string | null)[]>('HMGET', key, 'version', 'data');
    if (!current) return [404, { error: 'missing' }];
    return [200, current === version ? { version } : { version: current, data: saved }];
  }

  if (action === 'save') {
    if (!isText(version, 64) || !isText(data, Infinity) || !data) return [400, { error: 'bad request' }];
    if (data.length > MAX_DATA) return [413, { error: 'too big' }];
    if (!version) {
      const visitor = `new:${hash(request.headers.get('x-forwarded-for')?.split(',')[0] ?? '')}`;
      const made = await redis<number>('INCR', visitor);
      if (made === 1) await redis('EXPIRE', visitor, 24 * 60 * 60);
      if (made > NEW_COPIES_PER_DAY) return [429, { error: 'too many' }];
    }
    const next = crypto.randomUUID();
    const saved = await redis<number>('EVAL', SAVE, 1, key, version, next, data, KEEP_SECONDS);
    return saved ? [200, { version: next }] : [409, { error: 'changed' }];
  }

  if (action === 'delete') {
    await redis('DEL', key);
    return [200, {}];
  }
  return [400, { error: 'bad request' }];
}

// The Mac app calls from its own address.
const HEADERS = {
  'Access-Control-Allow-Origin': 'app://todo',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

export const OPTIONS = () => new Response(null, { status: 204, headers: HEADERS });

export async function POST(request: Request) {
  try {
    const [status, body] = await answer(request);
    return Response.json(body, { status, headers: HEADERS });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'unavailable' }, { status: 503, headers: HEADERS });
  }
}
