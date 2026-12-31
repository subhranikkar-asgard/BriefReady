import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type Agreement,
  type Proposal,
  sign,
  readAgreement,
  makeKey,
  summary,
  cents,
  extendsRecord,
} from "../lib/agreement";
const empty: Agreement = {
  header: {
    format: "BriefReady/1",
    id: crypto.randomUUID(),
    project: "Bakery",
    Client: "Sam",
    Freelancer: "Ali",
    currency: "INR",
  },
  entries: [],
};
const work: Proposal = {
  action: "Propose",
  kind: "Project",
  scope: "Menu page",
  delivery: "15 April",
  terms: "Half upfront",
  amount: cents("229.85"),
  owner: "Ali",
  files: [{ name: "sample.txt", data: "data:text/plain;base64,SGk=" }],
};
test("each change needs the second party and history survives a round trip", async () => {
  const f = await makeKey(),
    c = await makeKey();
  const first = await sign(empty, "Client", work, c);
  await assert.rejects(sign(first, "Freelancer", { action: "Approve" }, c));
  await assert.rejects(sign(first, "Client", { action: "Approve" }, c));
  const base = await sign(first, "Freelancer", { action: "Approve" }, f);
  const change = await sign(
    base,
    "Freelancer",
    { ...work, kind: "New request", amount: 15 },
    f,
  );
  assert.equal(summary(change).total, 22985);
  const result = await sign(change, "Client", { action: "Approve" }, c);
  assert.equal(
    summary(await readAgreement(JSON.stringify(result))).total,
    23000,
  );
  assert.ok(extendsRecord(base, result));
  assert.ok(!extendsRecord(result, base));
  await assert.rejects(
    sign(result, "Client", { ...work, kind: "Change", amount: -23001 }, c),
  );
});
test("edited terms, documents or signers invalidate the signed file", async () => {
  const a = await sign(empty, "Client", work, await makeKey());
  const raw = JSON.stringify(a);
  for (const word of ["Sam", "Half upfront", "SGk=", "Menu page", "22985"]) {
    await assert.rejects(
      readAgreement(raw.replace(word, word === "SGk=" ? "QQ==" : word + "1")),
    );
  }
});
test("a revision needs new signatures and keeps the original request", async () => {
  const f = await makeKey(),
    c = await makeKey();
  const a = await sign(empty, "Freelancer", work, f);
  const rejected = await sign(
    a,
    "Client",
    { action: "Request edits", note: "Later please" },
    c,
  );
  await assert.rejects(sign(rejected, "Client", { action: "Approve" }, c));
  const next = await sign(
    rejected,
    "Freelancer",
    { ...work, delivery: "20 April" },
    f,
  );
  assert.equal(summary(next).total, 0);
  assert.deepEqual(next.entries[0].decision, work);
  await assert.rejects(
    sign(next, "Client", { action: "Approve" }, await makeKey()),
  );
  assert.equal(
    summary(await sign(next, "Client", { action: "Approve" }, c)).total,
    22985,
  );
});
