import { assess, affectedWork } from "./analysis";
import { deriveBrief } from "./review";
import { levels, type State } from "./contract";
import type { Execution, Job } from "./executionSchema";
import { cents, readAgreement, sign, type Agreement } from "./agreement";

export function dayKey(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const finished = (job: Job) =>
  ["Completed", "Submitted", "Client approved", "Payment confirmed"].includes(
    job.stage ?? "Pending",
  );
export const locked = (job: Job) => finished(job) && job.stage !== "Completed";
export function plan(state: State, today = dayKey()) {
  const brief = deriveBrief(state);
  const all = assess(state).rows;
  const map = new Map(all.map((r) => [r.id, r]));
  const scope = brief.taskItems.map(({ id, statement }) => ({
    id,
    statement,
    criterion: map.get(id)!.criterion,
  }));
  const data: Execution = state.execution ?? {
    baseline: scope,
    jobs: {},
    received: [],
    revisions: [],
  };
  const changes: string[] = [];
  const impacted = new Set<string>();
  const mark = (id: string) => {
    for (const i of affectedWork(state, id)) impacted.add(i.id);
  };
  const reset = new Set<string>();
  for (const old of data.baseline) {
    const now = scope.find((x) => x.id === old.id);
    if (!now) {
      changes.push("Removed · " + old.statement);
      mark(old.id);
      reset.add(old.id);
    } else if (
      old.statement !== now.statement ||
      old.criterion !== now.criterion
    ) {
      changes.push(
        "Changed · " +
          old.statement +
          " → " +
          now.statement +
          (old.criterion !== now.criterion ? " · acceptance test changed" : ""),
      );
      mark(old.id);
      reset.add(old.id);
    }
  }
  for (const now of scope)
    if (!data.baseline.some((x) => x.id === now.id)) {
      changes.push("Added · " + now.statement);
      mark(now.id);
      reset.add(now.id);
    }
  const rows = scope.map((item) => {
    const r = map.get(item.id)!;
    const job: Job = data.jobs[item.id] ?? {};
    const stage = job.stage ?? "Pending";
    const waiting: string[] = [];
    const seen = new Set<string>();
    const visit = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const other = map.get(id);
      if (
        !other ||
        other.item.status !== "approved" ||
        other.deferred ||
        other.item.kind === "exclusion"
      )
        waiting.push(
          "Resolve in Review · " + (other?.item.statement ?? "Missing input"),
        );
      else if (other.item.kind === "dependency" && !data.received.includes(id))
        waiting.push("Client input · " + other.item.statement);
      else if (other.item.kind === "work" && !finished(data.jobs[id] ?? {}))
        waiting.push("Finish · " + other.item.statement);
      if (other && !other.deferred) other.links.forEach(visit);
    };
    r.links.forEach(visit);
    if (r.cycle) waiting.unshift("Remove the cycle under Dependencies.");
    const blocked = !!waiting.length;
    const due = job.due || "";
    const level = r.m.level;
    const done = finished(job);
    const priority = level ? levels.indexOf(level) : 3;
    const overdue = !!due && due < today && !done;
    const rank =
      (overdue
        ? -100
        : due &&
            due <=
              dayKey(
                new Date(
                  new Date(today + "T12:00:00").getTime() + 2 * 86400000,
                ),
              )
          ? -50
          : 0) +
      priority * 5 +
      (stage === "In progress" ? -2 : 0);
    return {
      ...item,
      r,
      job,
      stage,
      waiting,
      blocked,
      due,
      level,
      done,
      overdue,
      rank,
    };
  });
  const actionable = rows
    .filter((x) => !x.done && !x.blocked)
    .sort(
      (a, b) =>
        a.rank - b.rank || (a.due || "9999").localeCompare(b.due || "9999"),
    );
  const inputs = all.filter(
    (r) => r.item.kind === "dependency" && r.item.status === "approved",
  );
  return {
    rows,
    data,
    scope,
    inputs,
    changes,
    reset,
    impacted: rows.filter((x) => impacted.has(x.id)),
    actionable,
    done: rows.filter((x) => x.done).length,
  };
}
export type Plan = ReturnType<typeof plan>;
export type Row = Plan["rows"][number];
export function logTask(job: Job, change: Partial<Job>, event?: string): Job {
  const updated = { ...job, ...change };
  if (event)
    updated.changes = [...(job.changes ?? []), { at: Date.now(), text: event }];
  return updated;
}
export function revise(p: Plan, note: string): Execution {
  const jobs = { ...p.data.jobs };
  const log = [...p.changes];
  for (const id of p.reset) {
    const job = jobs[id];
    if (job)
      log.push(
        ...(job.changes ?? []).map(
          (e) => new Date(e.at).toISOString() + " · " + e.text,
        ),
      );
    delete jobs[id];
  }
  return {
    ...p.data,
    baseline: p.scope,
    jobs,
    revisions: [
      ...p.data.revisions,
      { at: Date.now(), text: [...log, note].join("\n") },
    ],
  };
}
export function submission(row: Row) {
  const { job } = row;
  return [
    row.statement,
    "Acceptance test (" +
      (row.r.m.agreed ? "agreed" : "proposed") +
      ") · " +
      row.criterion,
    job.proof?.trim(),
    job.link?.trim(),
  ]
    .filter(Boolean)
    .join("\n\n");
}
export async function submit(
  row: Row,
  title: string,
  pair: CryptoKeyPair,
  prior?: Agreement,
) {
  const { job } = row;
  if (
    row.blocked ||
    job.stage !== "Completed" ||
    job.steps?.some((s) => !s.done)
  )
    throw Error("Finish all prerequisites and steps before submitting.");
  if (!job.proof?.trim() && !job.link?.trim() && !job.files?.length)
    throw Error("Add a delivery note, link or attachment.");
  if (job.link && !/^https:\/\/[^\s]+$/i.test(job.link.trim()))
    throw Error("Use an HTTPS delivery link.");
  if (!job.client?.trim() || !job.owner?.trim())
    throw Error("Enter the client and freelancer names.");
  if (
    job.packet &&
    (!prior ||
      prior.header.id !== job.packet ||
      prior.entries.at(-1)?.decision.action !== "Request edits")
  )
    throw Error(
      "Open the original revision record on the signing device first.",
    );
  const base: Agreement = prior ?? {
    header: {
      format: "BriefReady/1",
      id: crypto.randomUUID(),
      project: title.slice(0, 100),
      Client: job.client.trim(),
      Freelancer: job.owner.trim(),
      currency: job.currency ?? "INR",
    },
    entries: [],
  };
  const amount = cents(job.fee || "0");
  if (amount < 0) throw Error("Use a positive milestone amount.");
  return sign(
    base,
    "Freelancer",
    {
      action: "Propose",
      kind: "Project",
      owner: job.owner,
      delivery: job.due || "On review",
      scope: submission(row),
      amount,
      terms:
        (job.milestone?.trim() || "Deliverable acceptance") +
        " · " +
        (amount
          ? "Milestone payable upon acceptance."
          : "No payment requested in this review."),
      files: job.files ?? [],
    },
    pair,
  );
}
export async function verifyReturn(job: Job, raw: string) {
  const a = await readAgreement(raw);
  const prior = a.entries.at(-2),
    last = a.entries.at(-1)!;
  if (
    job.stage !== "Submitted" ||
    a.header.id !== job.packet ||
    !prior ||
    prior.signature !== job.signature ||
    last.role !== "Client" ||
    last.decision.action === "Propose"
  )
    throw Error(
      "Select the client's signed response to this exact submission.",
    );
  return { a, last, decision: last.decision };
}
