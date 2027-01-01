import { useRef, useState, useEffect } from "react";
import { Mic, FileUp } from "lucide-react";
import { Modal } from "./Controls";
import { extractFile, remap } from "../lib/intake";
import { requestLimit, type SourceRef } from "../lib/contract";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type Recognizer = new () => Recognition;
export function Intake({
  busy,
  text,
  append,
  language,
  choose,
}: {
  busy: boolean;
  text: string;
  append: (value: string, refs: SourceRef[]) => void;
  language: string;
  choose: (v: "en" | "bn" | "hi") => void;
}) {
  const [panel, show] = useState(""),
    [message, notice] = useState(""),
    [draft, edit] = useState(""),
    [reading, wait] = useState(false),
    [recording, record] = useState(false);
  const speech = useRef<Recognition | null>(null),
    sequence = useRef(0);
  const [source, setSource] = useState<{
    text: string;
    references: SourceRef[];
  }>({ text: "", references: [] });
  const file = useRef<HTMLInputElement>(null);
  function cancel() {
    sequence.current++;
    const r = speech.current;
    speech.current = null;
    r?.abort();
    show("");
    record(false);
    notice("");
    edit("");
    wait(false);
    setSource({ text: "", references: [] });
  }
  useEffect(
    () => () => {
      const r = speech.current;
      speech.current = null;
      r?.abort();
    },
    [],
  );
  async function read(f: File) {
    const id = ++sequence.current;
    show("Import preview");
    wait(true);
    try {
      const parsed = await extractFile(f);
      if (id === sequence.current) {
        setSource(parsed);
        edit(parsed.text);
        notice(parsed.warning);
      }
    } catch (e) {
      if (id === sequence.current)
        notice(e instanceof Error ? e.message : "Import failed.");
    } finally {
      if (id === sequence.current) wait(false);
    }
  }
  function start() {
    const api = window as Window & {
      SpeechRecognition?: Recognizer;
      webkitSpeechRecognition?: Recognizer;
    };
    const Speech = api.SpeechRecognition ?? api.webkitSpeechRecognition;
    if (!Speech) {
      notice(
        "Voice recognition is unavailable in this browser. Type or import text instead.",
      );
      return;
    }
    if (speech.current) return;
    const prior = draft.trim();
    try {
      const r = (speech.current = new Speech());
      r.lang =
        language === "bn" ? "bn-IN" : language === "hi" ? "hi-IN" : "en-IN";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        if (speech.current === r)
          edit(
            [prior, ...Array.from(e.results, (row) => row[0].transcript)]
              .join(" ")
              .trim(),
          );
      };
      r.onerror = (e) => {
        if (speech.current === r) {
          speech.current = null;
          record(false);
          notice(
            /not-allowed/.test(e.error)
              ? "Microphone access denied. You can still type your request."
              : "Voice input stopped. Check your microphone and connection or type instead.",
          );
        }
      };
      r.onend = () => {
        if (speech.current === r) {
          speech.current = null;
          record(false);
        }
      };
      notice("");
      record(true);
      r.start();
    } catch {
      speech.current = null;
      record(false);
      notice("Could not start voice input. Check microphone permissions.");
    }
  }
  const voice = panel === "Voice input";
  const offset = text.length + (text ? 1 : 0);
  const over = offset + draft.length > requestLimit;
  return (
    <div className="input-tools">
      <button disabled={busy} onClick={() => file.current?.click()}>
        <FileUp />
        Import PDF, DOCX or text
      </button>
      <input
        ref={file}
        hidden
        type="file"
        aria-label="Import PDF, DOCX or transcript"
        accept=".pdf,.docx,.txt,.srt,.vtt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void read(f);
        }}
      />
      <button disabled={busy} onClick={() => show("Voice input")}>
        <Mic />
        Voice input
      </button>
      <label>
        Output{" "}
        <select
          disabled={busy}
          value={language}
          aria-label="Output language"
          onChange={(e) => choose(e.target.value as "en" | "bn" | "hi")}
        >
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
          <option value="hi">हिन्दी</option>
        </select>
      </label>
      {panel && (
        <Modal title={panel} close={cancel}>
          {voice ? (
            <>
              <p>
                Your browser may send audio to its speech service. Recording
                uses the selected output language. BriefReady keeps only the
                text you add.
              </p>
              <p role="status">{recording ? "Recording…" : "Microphone off"}</p>
              {recording ? (
                <button
                  onClick={() => {
                    speech.current?.stop();
                  }}
                >
                  Stop recording
                </button>
              ) : (
                <button onClick={start}>Start recording</button>
              )}
            </>
          ) : (
            <p>
              Extracted on this device. Review the text before adding it. Only
              Analyse request in Gemini mode sends text to Google.
            </p>
          )}
          {reading && <p role="status">Reading document…</p>}
          {message && <p role="alert">{message}</p>}
          {source.references.length > 0 && (
            <details>
              <summary>Source references · {source.references.length}</summary>
              {source.references.map((ref) => (
                <p key={ref.start}>
                  <b>{ref.label}</b> · {source.text.slice(ref.start, ref.end)}
                </p>
              ))}
            </details>
          )}
          {(voice || source.text) && (
            <label>
              Editable {voice ? "transcript" : "import"}
              <textarea
                aria-label="Review text"
                readOnly={recording}
                rows={7}
                value={draft}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          )}
          {over && (
            <p role="alert">
              Combined text exceeds 10,000 characters. Shorten the excerpt
              first.
            </p>
          )}
          <div className="buttons">
            <button onClick={cancel}>Cancel</button>
            <button
              className="primary"
              disabled={over || !draft.trim() || recording || reading}
              onClick={() => {
                append(
                  (text ? "\n" : "") + draft,
                  (remap(source.references, source.text, draft) ?? []).map(
                    (r) => ({
                      ...r,
                      start: r.start + offset,
                      end: r.end + offset,
                    }),
                  ),
                );
                cancel();
              }}
            >
              Add to request
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
