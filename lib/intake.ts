import { requestLimit, type SourceRef } from "./contract";
export const fileLimit = 5 * 1024 * 1024;
type Fragment = { label: string; text: string };
function assemble(parts: Fragment[]) {
  let text = "";
  const references: SourceRef[] = [];
  for (const part of parts) {
    const line = part.text.trim();
    if (!line) continue;
    if (text) text += "\n";
    references.push({
      start: text.length,
      end: text.length + line.length,
      label: part.label,
    });
    text += line;
    if (text.length > requestLimit)
      throw Error(
        "Document exceeds 10,000 characters. Import a shorter excerpt.",
      );
  }
  if (!text)
    throw Error(
      "No readable text found. For scans, use OCR first and import the text.",
    );
  return { text, references };
}
export function remap(
  refs: SourceRef[] | undefined,
  old: string,
  next: string,
) {
  if (!refs?.length) return undefined;
  return refs.flatMap((ref) => {
    const line = old.slice(ref.start, ref.end);
    if (!line) return [];
    if (next.slice(ref.start, ref.end) === line) return [ref];
    const start = next.indexOf(line);
    return start < 0 || start !== next.lastIndexOf(line)
      ? []
      : [{ ...ref, start, end: start + line.length }];
  });
}
export function referenceAt(
  refs: SourceRef[] | undefined,
  e: { start: number; end: number; sourceId: string },
) {
  return e.sourceId === "original"
    ? refs
        ?.filter((r) => e.end > r.start && e.start < r.end)
        .map((r) => r.label)
        .join(", ")
    : undefined;
}
async function pdfParts(data: Uint8Array) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data,
    stopAtErrors: true,
    disableFontFace: true,
    useWorkerFetch: false,
    useWasm: false,
  });
  const timer = setTimeout(() => void task.destroy(), 20000);
  try {
    const doc = await task.promise;
    if (doc.numPages > 80)
      throw Error("PDF exceeds 80 pages. Choose a shorter excerpt.");
    const parts: Fragment[] = [];
    let size = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
        )
        .join("")
        .trim();
      size += text.length;
      if (size > requestLimit)
        throw Error("PDF exceeds 10,000 characters. Import a shorter excerpt.");
      parts.push({ label: "Page " + n, text });
      page.cleanup();
    }
    return parts;
  } finally {
    clearTimeout(timer);
    await task.destroy();
  }
}
async function wordParts(data: Uint8Array) {
  const { unzipSync } = await import("fflate");
  let count = 0;
  const files = unzipSync(data, {
    filter: (entry) => {
      if (
        entry.name !== "word/document.xml" &&
        entry.name !== "[Content_Types].xml"
      )
        return false;
      if (++count > 2 || entry.originalSize > 4 * 1024 * 1024)
        throw Error("Word entry exceeds the safe import size.");
      return true;
    },
  });
  const decode = (name: string) =>
    new TextDecoder("utf-8", { fatal: true }).decode(files[name]);
  const source = decode("word/document.xml");
  if (
    !decode("[Content_Types].xml").includes(
      "wordprocessingml.document.main+xml",
    ) ||
    /<!DOCTYPE|<!ENTITY/i.test(source)
  )
    throw Error();
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (
    xml.querySelector("parsererror") ||
    xml.documentElement.localName !== "document"
  )
    throw Error();
  return Array.from(xml.getElementsByTagNameNS("*", "p"), (p, i) => ({
    label: "Paragraph " + (i + 1),
    text: Array.from(
      p.getElementsByTagNameNS("*", "t"),
      (node) => node.textContent,
    ).join(""),
  }));
}
export async function extractFile(file: File) {
  if (!file.size || file.size > fileLimit)
    throw Error("Choose a nonempty file up to 5 MB.");
  const ext = file.name.toLowerCase().split(".").pop();
  if (!ext || !["pdf", "docx", "txt", "vtt", "srt"].includes(ext))
    throw Error("Use a PDF, DOCX or UTF-8 TXT, VTT or SRT transcript.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const start = new TextDecoder().decode(bytes.slice(0, 12));
  try {
    if (ext === "pdf" && start.startsWith("%PDF-")) {
      const parts = await pdfParts(bytes);
      const skipped = parts.filter((p) => !p.text).map((p) => p.label);
      return {
        ...assemble(parts),
        warning: skipped.length
          ? "No text on " + skipped.join(", ") + ". Check for scanned content."
          : "",
      };
    }
    if (ext === "docx" && start.startsWith("PK"))
      return { ...assemble(await wordParts(bytes)), warning: "" };
    if (
      ["txt", "srt", "vtt"].includes(ext) &&
      !start.startsWith("%PDF-") &&
      !start.startsWith("PK\u0003")
    ) {
      const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (raw.includes("\0")) throw Error();
      return {
        ...assemble(
          raw
            .split(/\r?\n/)
            .map((text, i) => ({ text, label: "Line " + (i + 1) })),
        ),
        warning: "",
      };
    }
    throw Error();
  } catch (e) {
    if (e instanceof Error && /exceeds|No readable text/.test(e.message))
      throw e;
    throw Error(
      "Cannot read this file. Check its format, encoding, password protection or possible corruption.",
    );
  }
}
