import { HistoryButton } from "./Controls";
import { useState } from "react";
import { compare } from "../lib/analysis";
import { checkpoint } from "../lib/projects";
import type { Projects } from "./useProjects";
import { deriveBrief } from "../lib/review";
export function Versions({ db, close }: { db: Projects; close: () => void }) {
  const p = db.backup();
  const [left, setLeft] = useState(p.versions.length - 1),
    [right, setRight] = useState(-1);
  const [message, show] = useState(""),
    [busy, wait] = useState(false);
  const [label, name] = useState("");
  const options = (
    <>
      <option value={-1}>Current draft</option>
      {p.versions.map((v, i) => (
        <option key={i} value={i}>
          {v.label} · {new Date(v.at).toLocaleString()}
        </option>
      ))}
    </>
  );
  const a = p.versions[left]?.data ?? p.data,
    b = p.versions[right]?.data ?? p.data;
  const changes = compare(a.state, b.state);
  async function save(restore: boolean) {
    if (
      restore &&
      !confirm(
        "Restore the left version? A recovery version of your current draft will be kept.",
      )
    )
      return;
    wait(true);
    try {
      const base = await db.flush();
      if (!base) throw Error();
      const versions = [
        ...base.versions,
        checkpoint(base.data, restore ? "Before restore" : label.trim()),
      ];
      await db.store({ ...base, data: restore ? a : base.data, versions });
      if (restore) close();
      else {
        setLeft(versions.length - 1);
        name("");
        show("Version saved");
      }
    } catch {
      show("Could not save this version. Check storage and other tabs.");
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset className="studio-body" disabled={busy}>
      <h3>Brief history</h3>
      <div className="cluster">
        <input
          placeholder="Version name"
          aria-label="Version name"
          value={label}
          maxLength={80}
          onChange={(e) => name(e.target.value)}
        />
        <button
          className="primary"
          disabled={!label.trim()}
          onClick={() => save(false)}
        >
          Save version
        </button>
      </div>
      <p role="status">{message}</p>
      {p.versions.length ? (
        <>
          <div className="pair">
            {[a, b].map((x, i) => (
              <div key={i}>
                <select
                  aria-label={i ? "Compare to" : "Compare from"}
                  value={i ? right : left}
                  onChange={(e) =>
                    (i ? setRight : setLeft)(Number(e.target.value))
                  }
                >
                  {options}
                </select>
                <p className="box copy-text">
                  {x.name}
                  <br />
                  {deriveBrief(x.state).brief || x.text}
                </p>
                {Object.entries(x.state.document ?? {}).map(([k, v]) => (
                  <p key={k}>
                    {k
                      .replace("client.", "Client · ")
                      .replace("internal.", "Internal · ")
                      .replace(".hide", " hidden")}{" "}
                    · {v}
                  </p>
                ))}
              </div>
            ))}
          </div>
          {changes.map((c) => (
            <div key={c.id} className="box">
              <b>{c.change}</b>
              <div className="pair">
                <p>{c.from}</p>
                <p>{c.to}</p>
              </div>
            </div>
          ))}
          {!changes.length && (
            <p>No requirement changes between these versions.</p>
          )}
          <button
            disabled={left < 0 || right !== -1}
            onClick={() => save(true)}
          >
            Restore left version
          </button>
          <small>
            Compare against the current draft on the right to enable restore.
            The current state is saved first.
          </small>
        </>
      ) : (
        <p>Save your first named version to compare future changes.</p>
      )}
      <HistoryButton state={p.data.state} />
      <h3>Reviewer activity</h3>
      <p>Reviewer decisions are separate from signed agreements.</p>
      {p.data.state.events
        ?.slice()
        .reverse()
        .map((e, i) => (
          <div key={i} className="box">
            <b>{e.action}</b> · {new Date(e.at).toLocaleString()}
            <p>{e.source}</p>
            <small>{e.id}</small>
          </div>
        ))}
    </fieldset>
  );
}
