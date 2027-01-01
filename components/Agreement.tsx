"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  FileSignature,
  Download,
  Plus,
  Upload,
  Check,
  Paperclip,
  Send,
  Trash2,
  PenLine,
  History,
  ShieldCheck,
} from "lucide-react";
import {
  type Agreement,
  type Role,
  type Header,
  type Attachment,
  type Proposal,
  type Decision,
  summary,
  opposite,
  nextRole,
  money,
  sign,
  readAgreement,
  maxBytes,
  publicId,
  cents,
} from "../lib/agreement";
import {
  records,
  saveRecord,
  removeRecord,
  identity,
} from "../lib/agreementStore";
import { Modal, Copy } from "./Controls";

const roles: Role[] = ["Client", "Freelancer"];
const filename = (a: Agreement) =>
  "BriefReady-" +
  a.header.project.replace(/[^a-z0-9]+/gi, "-") +
  "-v" +
  a.entries.length +
  ".briefready";
function packet(a: Agreement) {
  return new File([JSON.stringify(a)], filename(a), {
    type: "application/octet-stream",
  });
}
function download(a: Agreement) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(packet(a));
  link.download = filename(a);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export async function attach(f: File): Promise<Attachment> {
  if (
    !/\.(pdf|txt|jpe?g|png|webp)$/i.test(f.name) ||
    ![
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
      "text/plain",
    ].includes(f.type) ||
    !f.size ||
    f.size > 3000000 ||
    f.name.length > 180
  )
    throw Error(
      "Choose a JPG, PNG, WebP, PDF or TXT file up to 3 MB with a short filename.",
    );
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ name: f.name, data: String(reader.result) });
    reader.onerror = () => reject(Error("Could not read this file."));
    reader.readAsDataURL(f);
  });
}
function Files({
  files,
  remove,
}: {
  files: Attachment[];
  remove?: (i: number) => void;
}) {
  return files.map((f, i) => (
    <div className="ag-file" key={i}>
      {f.data.startsWith("data:image/") ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={f.data} width={56} height={44} alt="" />
      ) : (
        <Paperclip size={17} />
      )}
      <a href={f.data} download={f.name}>
        {f.name}
      </a>
      {remove && (
        <button
          type="button"
          aria-label={"Remove " + f.name}
          onClick={() => remove(i)}
        >
          <Trash2 />
        </button>
      )}
    </div>
  ));
}
function Details({ a, p }: { a: Agreement; p: Proposal }) {
  return (
    <div className="ag-details">
      <div className="ag-grid">
        <div>
          <small>Responsible for delivery</small>
          {p.owner}
        </div>
        <div>
          <small>Delivery</small>
          {p.delivery}
        </div>
      </div>
      <h3>{p.kind === "Project" ? "Scope of work" : "Request details"}</h3>
      <p>{p.scope}</p>
      <h3>Terms & payment schedule</h3>
      <p>{p.terms}</p>
      <strong>
        {p.kind === "Project" ? "Project fee" : "Fee adjustment"} ·{" "}
        {money(a.header, p.amount)}
      </strong>
      <Files files={p.files} />
    </div>
  );
}
type Seed = {
  project: string;
  scope: string;
  unresolved: number;
  blockers: number;
  draft: boolean;
};
export function Agreements({ seed }: { seed?: Seed }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {seed ? (
        <div className="card ag-prompt">
          <FileSignature />
          <div>
            <strong>
              {seed.draft
                ? "Draft · review before sign-off"
                : "Ready to request approval"}
            </strong>
            <p>
              {seed.draft
                ? seed.unresolved +
                  " pending decisions · " +
                  seed.blockers +
                  " blockers. Check remaining readiness items in Manage scope."
                : "Check the scope, fee and terms with the other party."}
            </p>
          </div>
          <button
            onClick={() => {
              if (
                !seed.draft ||
                confirm(
                  "This brief is still a draft. Pending decisions are left out. Continue preparing an agreement?",
                )
              )
                setOpen(true);
            }}
          >
            {seed.draft ? "Prepare draft" : "Set up sign-off"} <PenLine />
          </button>
        </div>
      ) : (
        <button
          className="plain ag-open"
          aria-label="Agreements"
          title="Agreements"
          onClick={() => setOpen(true)}
        >
          <FileSignature />
          <span>Agreements</span>
        </button>
      )}
      {open && <Desk seed={seed} close={() => setOpen(false)} />}
    </>
  );
}

function Desk({ seed, close }: { seed?: Seed; close: () => void }) {
  const [list, setList] = useState<Agreement[]>([]);
  const [a, setA] = useState<Agreement>();
  const [mode, setMode] = useState<
    "list" | "view" | "form" | "edits" | "approve"
  >(seed ? "form" : "list");
  const [role, setRole] = useState<Role>("Freelancer");
  const [device, setDevice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [currency, setCurrency] = useState<Header["currency"]>("INR");
  const [amount, setAmount] = useState("");
  const [nativeShare, setNative] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const state = a && summary(a);
  const last = state?.last;
  const pending = state?.pending;
  const mine = a?.entries.find((e) => e.publicKey === device)?.role;
  const other = a?.entries[0]?.role;
  const actor = mine ?? (other ? opposite(other) : role);
  const allowed =
    !!device &&
    (mine || a?.entries.every((e) => e.role === other)) &&
    (!a || !nextRole(a) || nextRole(a) === actor);
  const revision =
    last?.decision.action === "Request edits"
      ? a?.entries.at(-2)?.decision
      : undefined;
  const old = revision?.action === "Propose" ? revision : undefined;
  const original = !state?.approved;
  const h = a?.header;
  const signer = h?.[actor];
  const recipient = a && last ? opposite(last.role) : undefined;
  const message =
    a && recipient
      ? "Hi " +
        a.header[recipient] +
        ", please open the attached " +
        filename(a) +
        " at " +
        location.origin +
        " → Agreements → Open file. " +
        (pending
          ? "Review the scope, terms and fee, then approve or request edits."
          : old
            ? "Please review my requested edits."
            : "Here’s the signed copy for your records.")
      : "";
  useEffect(() => {
    let active = true;
    Promise.all([records(), identity().then(publicId)])
      .then(([items, id]) => {
        if (active) {
          setList(items);
          setDevice(id);
        }
      })
      .catch(() =>
        setError(
          "Enable browser storage and use HTTPS or localhost to sign and save agreements.",
        ),
      );
    return () => {
      active = false;
    };
  }, []);
  function go(m: typeof mode) {
    dirty.current = false;
    setMode(m);
    setError("");
    top.current?.closest("dialog")?.scrollTo({ top: 0 });
  }
  function discard() {
    return !busy && (!dirty.current || confirm("Discard your unsigned edits?"));
  }
  function show(item?: Agreement) {
    setA(item);
    setFiles([]);
    setAmount("");
    setCurrency(item?.header.currency ?? "INR");
    setNative(!!item && !!navigator.canShare?.({ files: [packet(item)] }));
    go(item ? "view" : "list");
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setError(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Could not save this record. Check your browser storage and file size.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function keep(item: Agreement) {
    await saveRecord(item);
    setList((prev) => [
      item,
      ...prev.filter((x) => x.header.id !== item.header.id),
    ]);
    show(item);
  }
  function start() {
    setFiles(old?.files ?? []);
    setAmount(old ? String(old.amount / 100) : a ? "0" : "");
    go("form");
  }
  function submit(form: HTMLFormElement) {
    const fields = new FormData(form);
    const get = (key: string) => String(fields.get(key) ?? "").trim();
    run(async () => {
      const base = a ?? {
        header: {
          format: "BriefReady/1",
          id: crypto.randomUUID(),
          project: get("project"),
          Client: get("Client"),
          Freelancer: get("Freelancer"),
          currency,
        },
        entries: [],
      };
      if (
        !base.header.project ||
        !base.header.Client ||
        !base.header.Freelancer
      )
        throw Error("Enter the project and both names.");
      if (get("signature") !== base.header[actor])
        throw Error(
          "Type your name exactly as shown for " +
            actor +
            " — " +
            base.header[actor] +
            ".",
        );
      const decision: Decision =
        mode === "approve"
          ? { action: "Approve" }
          : mode === "edits"
            ? { action: "Request edits", note: get("note") }
            : {
                action: "Propose",
                kind: original
                  ? "Project"
                  : get("kind") === "Change"
                    ? "Change"
                    : "New request",
                owner: get("owner"),
                delivery: get("delivery"),
                terms: get("terms"),
                amount: cents(amount),
                scope: get("scope"),
                files,
              };
      if (
        (decision.action === "Propose" &&
          (!decision.scope ||
            !decision.owner ||
            !decision.delivery ||
            !decision.terms)) ||
        (decision.action === "Request edits" && !decision.note)
      )
        throw Error("Complete each required field before signing.");
      await keep(await sign(base, actor, decision, await identity()));
    });
  }
  const title =
    mode === "list"
      ? "Agreements"
      : mode === "view"
        ? "Sign-off record"
        : mode === "edits"
          ? "Request edits"
          : mode === "approve"
            ? "Review & approve"
            : old
              ? "Revise proposal"
              : original
                ? "Project agreement"
                : "Propose a request";
  const back = () => {
    if (discard()) show(mode === "view" ? undefined : a);
  };
  return (
    <Modal
      title={title}
      close={() => {
        if (discard()) close();
      }}
    >
      <div ref={top} className="ag">
        {mode !== "list" && (
          <button className="ag-back" onClick={back}>
            <ArrowLeft />
            {mode === "view" || !a ? "All agreements" : "Back to record"}
          </button>
        )}
        {mode === "list" ? (
          <>
            <div className="ag-hero">
              <FileSignature />
              <div>
                <strong>One written record for both sides</strong>
                <p>
                  Start with a project fee and scope. Send the file for approval
                  and agree on each extra request before work starts.
                </p>
              </div>
            </div>
            <div className="ag-actions">
              <button className="primary" onClick={start}>
                <Plus />
                New agreement
              </button>
              <label className="ag-upload">
                <Upload />
                Open file
                <input
                  type="file"
                  disabled={busy}
                  accept=".briefready,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f)
                      run(async () => {
                        if (f.size > maxBytes)
                          throw Error("Choose a BriefReady file under 12 MB.");
                        let item: Agreement;
                        try {
                          item = await readAgreement(await f.text());
                        } catch {
                          throw Error(
                            "This file is invalid or a signature failed. Ask for the original BriefReady file.",
                          );
                        }
                        await keep(item);
                      });
                  }}
                />
              </label>
            </div>
            <h3>Saved in this browser</h3>
            {list.length === 0 && (
              <p>
                Received a file? Choose Open file above. Only open files from
                someone you trust.
              </p>
            )}
            {list.map((item) => (
              <div key={item.header.id} className="ag-item">
                <button onClick={() => show(item)}>
                  <span>
                    {item.header.project}
                    <small>
                      {item.header.Client} · {item.header.Freelancer} · v
                      {item.entries.length}
                    </small>
                  </span>
                  {nextRole(item) ? "Awaiting " + nextRole(item) : "Approved"}
                </button>
                <button
                  aria-label={"Remove " + item.header.project}
                  onClick={() => {
                    if (
                      confirm(
                        "Remove the local copy? Save a file first if you need it later.",
                      )
                    )
                      run(async () => {
                        if (!(await removeRecord(item)))
                          throw Error(
                            "Reopen Agreements to load the latest record.",
                          );
                        setList(await records());
                      });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <p className="ag-note">
              Keep a backup. Clearing site data removes saved copies and your
              signing key. Return to this browser for future approvals.
            </p>
          </>
        ) : mode === "view" && a && h && state && last ? (
          <>
            <div className="ag-hero">
              <div>
                <small>
                  {state.approved ? "Agreed total" : "Proposed fee"} ·{" "}
                  {h.currency}
                </small>
                <b>
                  {money(
                    h,
                    state.approved
                      ? state.total
                      : pending?.decision.action === "Propose"
                        ? pending.decision.amount
                        : (old?.amount ?? 0),
                  )}
                </b>
                <strong>{h.project}</strong>
              </div>
              <div
                className="ag-ring"
                data-progress={pending ? 1 : old ? 0 : 2}
              >
                <span>{pending ? 1 : old ? 0 : 2}/2</span>
              </div>
            </div>
            <div className="ag-grid">
              {roles.map((r) => (
                <div className="ag-party" key={r}>
                  <small>
                    {r}
                    {mine === r ? " · You" : ""}
                  </small>
                  <strong>{h[r]}</strong>
                  <p>
                    {old
                      ? "Revision needed"
                      : pending && pending.role !== r
                        ? "Awaiting signature"
                        : "✓ Signed"}
                  </p>
                </div>
              ))}
            </div>
            {pending?.decision.action === "Propose" && (
              <>
                <h3>
                  {pending.decision.kind} · awaiting {h[opposite(pending.role)]}
                </h3>
                <Details a={a} p={pending.decision} />
                {!!state.approved && (
                  <p>
                    Total after approval{" "}
                    <strong>
                      {money(h, state.total + pending.decision.amount)}
                    </strong>
                  </p>
                )}
              </>
            )}
            {last.decision.action === "Request edits" && (
              <>
                <h3>{h[last.role]} requested edits</h3>
                <p>{last.decision.note}</p>
              </>
            )}
            {allowed ? (
              <div className="ag-actions">
                {pending ? (
                  <>
                    <button className="primary" onClick={() => go("approve")}>
                      <Check />
                      Review & approve
                    </button>
                    <button onClick={() => go("edits")}>Request edits</button>
                  </>
                ) : (
                  <button className="primary" onClick={start}>
                    <Plus />
                    {old ? "Revise proposal" : "Change or add work"}
                  </button>
                )}
              </div>
            ) : !mine && device ? (
              <p className="ag-note">
                Both roles are linked. Use your original browser to sign.
              </p>
            ) : null}
            <div className="ag-send">
              <strong>
                <Send size={17} />{" "}
                {mine === last.role
                  ? "Send to " + h[opposite(last.role)]
                  : "Keep a copy"}
              </strong>
              <p>
                {mine === last.role
                  ? "Download and attach this file to your message. They’ll open it in Agreements on their own browser. Send only the latest version."
                  : "Includes the full history and attachments. Only open attachments you trust."}
              </p>
              <div className="ag-actions">
                <button disabled={busy} onClick={() => download(a)}>
                  <Download />
                  Download v{a.entries.length}
                </button>
                {mine === last.role && <Copy name="message" value={message} />}
                {nativeShare && mine === last.role && (
                  <button
                    onClick={() =>
                      run(() =>
                        navigator.share({ files: [packet(a)], text: message }),
                      )
                    }
                  >
                    Share file
                  </button>
                )}
              </div>
            </div>
            <h3>
              <History size={17} /> Approval history
            </h3>
            {a.entries
              .map((e, i) => (
                <details
                  key={e.signature}
                  open={!pending && i === a.entries.length - 2}
                >
                  <summary>
                    v{i + 1} · {h[e.role]}{" "}
                    {e.decision.action === "Propose"
                      ? "proposed " + e.decision.kind.toLowerCase()
                      : e.decision.action === "Approve"
                        ? "approved v" + i
                        : "requested edits"}
                    <small>
                      {e.role} · {new Date(e.at).toLocaleString()}
                    </small>
                  </summary>
                  {e.decision.action === "Propose" ? (
                    <Details a={a} p={e.decision} />
                  ) : (
                    <p>
                      {e.decision.action === "Approve"
                        ? "I approve the scope, owner, delivery, price and terms of v" +
                          i +
                          "."
                        : e.decision.note}
                    </p>
                  )}
                </details>
              ))
              .reverse()}
            <p className="ag-note">
              <ShieldCheck size={16} /> Signatures link each version to a
              browser key. Names and signing times are self-reported. Confirm
              identities directly. Files are unencrypted.
            </p>
          </>
        ) : (
          <form
            key={mode}
            onChange={() => {
              dirty.current = true;
            }}
            onSubmit={(e) => {
              e.preventDefault();
              submit(e.currentTarget);
            }}
          >
            <fieldset disabled={busy}>
              {mode === "form" ? (
                <>
                  {!a ? (
                    <>
                      <p>
                        1. Name both parties. 2. Write the terms. 3. Sign and
                        send the file for review.
                      </p>
                      <label>
                        Project name
                        <input
                          name="project"
                          required
                          maxLength={100}
                          defaultValue={seed?.project.slice(0, 100)}
                          placeholder="Bakery website"
                        />
                      </label>
                      <label>
                        I am the
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value as Role)}
                        >
                          {roles.map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      </label>
                      <div className="ag-grid">
                        {roles.map((r) => (
                          <label key={r}>
                            {r} name{r === role ? " (you)" : ""}
                            <input
                              name={r}
                              required
                              maxLength={100}
                              autoComplete="off"
                            />
                          </label>
                        ))}
                      </div>
                      {!!seed?.unresolved && (
                        <p className="ag-note">
                          {seed.unresolved} unresolved review items left out.
                          Check the scope before signing.
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <strong>
                        {h?.project} · {signer}
                      </strong>
                      {last?.decision.action === "Request edits" && (
                        <p className="ag-note">
                          Requested edits — {last.decision.note}
                        </p>
                      )}
                      {!original && (
                        <label>
                          Request type
                          <select name="kind" defaultValue={old?.kind}>
                            <option value="Change">Change existing work</option>
                            <option>New request</option>
                          </select>
                        </label>
                      )}
                    </>
                  )}
                  <label>
                    {original ? "Scope of work" : "What changes and why?"}
                    <textarea
                      required
                      name="scope"
                      maxLength={16000}
                      defaultValue={old?.scope ?? (!a ? seed?.scope : "")}
                      placeholder="Describe the deliverables, examples, exclusions and what counts as finished."
                    />
                  </label>
                  <div className="ag-grid">
                    <label>
                      Who will do the work?
                      <input
                        name="owner"
                        required
                        maxLength={100}
                        defaultValue={old?.owner ?? h?.Freelancer}
                        placeholder="Responsible person or team"
                      />
                    </label>
                    <label>
                      Delivery date or timeline
                      <input
                        name="delivery"
                        maxLength={100}
                        required
                        defaultValue={old?.delivery}
                        placeholder="15 March 2027"
                      />
                    </label>
                    <label>
                      {original ? "Project fee" : "Fee adjustment"}
                      <input
                        type="number"
                        step=".01"
                        min={original ? 0 : -(state?.total ?? 0) / 100}
                        max={999999999.99}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        required
                        placeholder="0.00"
                      />
                    </label>
                    <label>
                      Currency
                      <select
                        value={currency}
                        disabled={!!a}
                        onChange={(e) =>
                          setCurrency(e.target.value as Header["currency"])
                        }
                      >
                        {["INR", "USD", "EUR", "GBP", "CAD", "AUD", "AED"].map(
                          (c) => (
                            <option key={c}>{c}</option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                  {!original && h && (
                    <p>
                      Enter 0 for no cost or a negative amount for a discount.
                      Proposed total{" "}
                      <strong>
                        {money(
                          h,
                          state!.total + Math.round(Number(amount) * 100),
                        )}
                      </strong>
                    </p>
                  )}
                  <label>
                    Terms & payment schedule
                    <textarea
                      name="terms"
                      maxLength={16000}
                      required
                      defaultValue={old?.terms}
                      placeholder="For example, 50% upfront, balance on handover. Two revisions included. Describe ownership and cancellation terms."
                    />
                  </label>
                  <label className="ag-upload">
                    <Paperclip />
                    Attach references
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp,.txt,.pdf"
                      onChange={(e) => {
                        const selected = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        run(async () => {
                          if (files.length + selected.length > 5)
                            throw Error(
                              "Attach up to five files per proposal.",
                            );
                          setFiles([
                            ...files,
                            ...(await Promise.all(selected.map(attach))),
                          ]);
                        });
                      }}
                    />
                  </label>
                  <small>
                    Up to 5 images, PDFs or text files · 3 MB each · 12 MB total
                    record
                  </small>
                  <Files
                    files={files}
                    remove={(i) => {
                      setFiles(files.filter((_, j) => i !== j));
                      dirty.current = true;
                    }}
                  />
                </>
              ) : (
                a &&
                pending?.decision.action === "Propose" && (
                  <>
                    <strong>
                      {h?.project} · v{a.entries.length}
                    </strong>
                    <Details a={a} p={pending.decision} />
                    <p>
                      Total after approval{" "}
                      <strong>
                        {money(
                          a.header,
                          state!.total + pending.decision.amount,
                        )}
                      </strong>
                    </p>
                    {mode === "edits" && (
                      <label>
                        What needs to change?
                        <textarea
                          name="note"
                          required
                          maxLength={16000}
                          placeholder="Describe your proposed price, terms or changes."
                        />
                      </label>
                    )}
                  </>
                )
              )}
              <div className="ag-sign">
                <label>
                  Type your full name to sign
                  {signer ? " as " + signer : " as " + actor}
                  <input
                    name="signature"
                    required
                    autoComplete="off"
                    maxLength={100}
                    placeholder="Match your name exactly"
                  />
                </label>
                <label>
                  <input type="checkbox" required />{" "}
                  {mode === "edits"
                    ? "I request these edits and withhold approval."
                    : "I agree to this scope, owner, delivery, price and payment terms."}
                </label>
                <p>
                  This saves the signed record and signing key in this browser.
                  Each party needs a separate browser profile. Names are
                  self-reported. No payment is taken.
                </p>
                <button className="primary" disabled={!device}>
                  <PenLine />
                  {mode === "approve"
                    ? "Sign approval"
                    : mode === "edits"
                      ? "Sign edit request"
                      : "Sign proposal"}
                </button>
              </div>
            </fieldset>
          </form>
        )}
        {busy && <p role="status">Working…</p>}
        {error && (
          <p className="ag-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
