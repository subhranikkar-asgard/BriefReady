export class InvalidStoreConfig extends Error {}
// One allowance per minute across instances when the Redis REST store is configured.
export async function reserveCall(signal: AbortSignal) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const now = Date.now();
  const window = Math.floor(now / 60000);
  const delay = 60 - Math.floor((now % 60000) / 1000);
  if (!url && !token) {
    if (window !== minute) {
      minute = window;
      calls = 0;
    }
    return ++calls > 10 ? delay : 0;
  }
  if (!url || !token || /\s/.test(token) || !URL.canParse(url))
    throw new InvalidStoreConfig();
  const endpoint = new URL(url);
  if (
    endpoint.protocol !== "https:" ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    endpoint.pathname !== "/"
  )
    throw new InvalidStoreConfig();
  const key = "briefready:analysis:" + window;
  const response = await fetch(new URL("/pipeline", endpoint).href, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(2000)]),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, 120],
    ]),
  });
  if (!response.ok) throw Error("unavailable");
  const data = await response.json();
  const count = data?.[0]?.result;
  if (!Number.isSafeInteger(count) || count < 1 || data?.[1]?.result !== 1)
    throw Error("unavailable");
  return count > 10 ? delay : 0;
}
let minute = -1;
let calls = 0;
