import test from "node:test";
import assert from "node:assert/strict";
import { request } from "../lib/contract";
import { POST } from "../app/api/analyze/route";

test("request size counts UTF-16 units without cutting emoji", () => {
  for (const n of [9999, 10000, 10001])
    assert.equal(
      request.safeParse({ text: "a".repeat(n - 2) + "😀" }).success,
      n <= 10000,
    );
});
const send = (text: string, signal?: AbortSignal) =>
  POST(
    new Request("https://example.test/api/analyze", {
      method: "POST",
      body: JSON.stringify({ text }),
      signal,
    }),
  );
test("server rejects fabricated quotes and malformed output without logging client data", async (t) => {
  const secret = "BR_SECRET_FIXTURE";
  const text = "BR_PRIVATE_FIXTURE";
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = secret;
  t.after(() => {
    if (key) process.env.GEMINI_API_KEY = key;
    else delete process.env.GEMINI_API_KEY;
  });
  const logs: string[] = [];
  t.mock.method(console, "info", (...args: unknown[]) =>
    logs.push(JSON.stringify(args)),
  );
  t.mock.method(console, "warn", (...args: unknown[]) =>
    logs.push(JSON.stringify(args)),
  );
  let item = {
    kind: "work",
    statement: text,
    topic: "Site",
    question: null,
    priority: "scope",
    quotes: ["Invented"],
  };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ items: [item] }) }] },
        },
      ],
    }),
  );
  for (const kind of ["work", "invalid"]) {
    item.kind = kind;
    const response = await send(text);
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /BR_PRIVATE|BR_SECRET/);
  }
  item = { ...item, kind: "work", quotes: [text] };
  const good = await send(text);
  const data = await good.json();
  assert.equal(data.source, "Gemini");
  assert.ok(data.items[0].id);
  assert.ok(good.headers.get("x-request-id"));
  assert.doesNotMatch(logs.join(""), /BR_PRIVATE|BR_SECRET/);
  assert.match(logs.join(""), /invalid_output/);
  item.quotes = ["界".repeat(10000)];
  assert.equal((await send("界".repeat(10000))).status, 200);
  assert.equal((await send("界".repeat(23000))).status, 413);
});

import { analysisItems } from "../lib/session";
import { prepare } from "../lib/verify";
import { buildDocument, markdown } from "../lib/document";
import { initial } from "../lib/review";

test("only pending, uniquely identified suggestions with real source spans enter review", () => {
  const text = "Build a map.";
  const [item] = prepare(text);
  assert.deepEqual(analysisItems([item], text), [item]);
  for (const bad of [
    { id: undefined },
    { status: "approved" },
    { kind: "bogus" },
    { quotes: ["Invented"] },
    { evidence: [{ ...item.evidence[0], start: 1 }] },
  ])
    assert.throws(() => analysisItems([{ ...item, ...bad }], text));
  assert.throws(() => analysisItems([item, item], text));
});
test("studio Markdown treats external links and HTML as client text", () => {
  const doc = buildDocument(initial, "Title");
  doc.blocks[0].body = "<b>Text</b>\n[external](https://example.org)";
  assert.doesNotMatch(markdown(doc), /<b>|\]\(/);
});
test("shared allowance counts attempts across instances and fails closed on store outage", async (t) => {
  const env = process.env;
  process.env = { ...env };
  t.after(() => {
    process.env = env;
  });
  process.env.UPSTASH_REDIS_REST_URL = "https://store.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic";
  process.env.GEMINI_API_KEY = "synthetic";
  const clients = await Promise.all(
    ["a", "b"].map((id) => import("../lib/providerBudget.ts?instance=" + id)),
  );
  const keys = new Set();
  let count = 0,
    down = false;
  t.mock.method(Date, "now", () => 60001);
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.equal(url, "https://store.test/pipeline");
      keys.add(JSON.parse(String(options.body))[0][1]);
      if (down) throw Error("unavailable");
      return Response.json([{ result: ++count }, { result: 1 }]);
    },
  );
  for (let i = 0; i < 11; i++)
    assert.equal(
      await clients[i % 2].reserveCall(new AbortController().signal),
      i === 10 ? 60 : 0,
    );
  assert.equal(keys.size, 1);
  process.env.UPSTASH_REDIS_REST_URL = "http://insecure.test";
  assert.equal(
    (await (await send("Build a map.")).json()).error.code,
    "configuration",
  );
  process.env.UPSTASH_REDIS_REST_URL = "https://store.test";
  down = true;
  assert.equal((await send("Build a map.")).status, 503);
});
test("four stalled analyses block a fifth, propagate cancellation and release capacity", async (t) => {
  const env = process.env;
  process.env = { ...env };
  t.after(() => {
    process.env = env;
  });
  process.env.GEMINI_API_KEY = "synthetic";
  let calls = 0;
  const stop = new AbortController();
  const ready = Promise.withResolvers<void>();
  t.mock.method(globalThis, "fetch", async (_: unknown, opts: RequestInit) => {
    if (++calls === 4) ready.resolve();
    return new Promise((_, reject) =>
      opts.signal?.addEventListener("abort", () => reject(opts.signal?.reason)),
    );
  });
  const pending = Array.from({ length: 4 }, () =>
    send("Build a map.", stop.signal),
  );
  await ready.promise;
  assert.equal((await send("Another project")).status, 429);
  stop.abort();
  for (const res of await Promise.all(pending)) assert.equal(res.status, 499);
  assert.equal(calls, 4);
});
test("provider retries stop at three attempts and never retry timeouts", async (t) => {
  const env = process.env;
  process.env = { ...env };
  t.after(() => {
    process.env = env;
  });
  process.env.GEMINI_API_KEY = "synthetic";
  process.env.UPSTASH_REDIS_REST_URL = "https://store.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic";
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.startsWith("https://store.test"))
      return Response.json([{ result: 1 }, { result: 1 }]);
    if (++calls === 4) throw new DOMException("slow", "TimeoutError");
    return new Response(null, { status: 503 });
  });
  assert.equal((await send("Build a map.")).status, 503);
  assert.equal(calls, 3);
  assert.equal((await send("Build a map.")).status, 504);
  assert.equal(calls, 4);
});
test("a stalled fetch receives the total timeout signal", async (t) => {
  const env = process.env;
  process.env = { ...env, GEMINI_API_KEY: "synthetic" };
  t.after(() => {
    process.env = env;
  });
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  const timer = t.mock.method(AbortSignal, "timeout", (ms: number) =>
    timeout(ms === 15000 ? 20 : ms),
  );
  const keepAlive = setTimeout(() => {}, 1000);
  t.after(() => clearTimeout(keepAlive));
  t.mock.method(
    globalThis,
    "fetch",
    async (_: unknown, opts: RequestInit) =>
      new Promise((_, reject) => {
        opts.signal?.throwIfAborted();
        opts.signal?.addEventListener("abort", () =>
          reject(opts.signal?.reason),
        );
      }),
  );
  const response = await send("Build a map.");
  assert.equal(response.status, 504);
  assert.equal(timer.mock.calls[0].arguments[0], 15000);
});
