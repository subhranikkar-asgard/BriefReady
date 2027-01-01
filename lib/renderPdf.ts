import { local } from "./language";
import type { BriefDocument } from "./document";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
export async function renderPDF(doc: BriefDocument) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  const scripts = ["bengali", "devanagari"];
  const data = { ...(fonts as unknown as Record<string, string>) };
  const faces: Record<
    string,
    { normal: string; bold: string; italics: string; bolditalics: string }
  > = {
    Roboto: {
      normal: "Roboto-Regular.ttf",
      bold: "Roboto-Medium.ttf",
      italics: "Roboto-Italic.ttf",
      bolditalics: "Roboto-MediumItalic.ttf",
    },
  };
  const sample =
    doc.title +
    doc.brand +
    doc.blocks
      .filter((b) => !b.hidden)
      .map((b) => b.heading + b.body)
      .join("") +
    local("Client brief", doc.lang);
  await Promise.all(
    scripts.map(async (script, i) => {
      if (
        !(i ? /[\u0900-\u0963\u0966-\u097f]/ : /[\u0980-\u09ff]/).test(sample)
      )
        return;
      const file = script + ".ttf",
        res = await fetch("/vendor/" + file);
      if (!res.ok) throw Error("Font unavailable");
      const bytes = new Uint8Array(await res.arrayBuffer());
      let binary = "";
      for (let start = 0; start < bytes.length; start += 8192)
        binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
      data[file] = btoa(binary);
      faces[script] = {
        normal: file,
        bold: file,
        italics: file,
        bolditalics: file,
      };
    }),
  );
  const rich = (value: string) =>
    value
      .split(/([\u0980-\u09ff\u200c\u200d]+|[\u0900-\u097f\u200c\u200d]+)/u)
      .filter(Boolean)
      .map((text) => ({
        text,
        font: /[\u0980-\u09ff]/.test(text)
          ? "bengali"
          : /[\u0900-\u097f]/.test(text)
            ? faces.devanagari
              ? "devanagari"
              : "bengali"
            : "Roboto",
      }));
  const crimson = "#aa1538",
    label = doc.internal
      ? "PRIVATE   /   INTERNAL"
      : doc.lang && doc.lang !== "en"
        ? local("Client brief", doc.lang)
        : "CLIENT BRIEF";
  const blocks = doc.blocks.filter((b) => !b.hidden);
  const split = (text: string) =>
    text.replace(
      /\S{38,}/gu,
      (word) => word.match(/.{1,32}/gu)?.join("\u200b") ?? word,
    );
  const content: Content[] = [
    {
      text: rich(label),
      color: crimson,
      bold: true,
      characterSpacing: doc.lang && doc.lang !== "en" ? 0 : 2,
      margin: [0, 100, 0, 32],
    },
    {
      text: rich(split(doc.title)),
      fontSize: doc.title.length > 66 ? 25 : 35,
      bold: true,
      margin: [0, 0, 0, 20],
    },
    { text: rich(split(doc.brand)), fontSize: 16, color: crimson },
    {
      text:
        "Prepared for review   /   " + new Date().toLocaleDateString("en-GB"),
      margin: [0, 24, 0, 0],
    },
  ];
  if (blocks.length >= 6)
    content.push({
      toc: {
        title: {
          text: rich(local("Contents", doc.lang)),
          fontSize: 24,
          bold: true,
          margin: [0, 0, 0, 22],
        },
      },
      pageBreak: "before",
    });
  blocks.forEach((b, i) => {
    const font = /[\u0980-\u09ff]/.test(b.heading)
      ? "bengali"
      : /[\u0900-\u097f]/.test(b.heading)
        ? "devanagari"
        : "Roboto";
    const approval = b.id.endsWith("Client approval and sign-off");
    content.push({
      id: approval ? "approval-heading" : "section-" + i,
      text: b.heading,
      font,
      tocStyle: { font },
      bold: true,
      fontSize: 15,
      color: crimson,
      tocItem: true,
      tocMargin: [0, 2, 0, 4],
      headlineLevel: 1,
      pageBreak: i === 0 ? "before" : undefined,
      margin: [0, 15, 0, 6],
    });
    // Keep short approval checklists together. Longer custom sections can flow.
    content.push({
      text: rich(split(b.body)),
      lineHeight: 1.28,
      unbreakable:
        approval && b.body.length < 700 && b.body.split("\n").length < 12,
    });
  });
  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [52, 70, 52, 64],
    info: { title: doc.title, author: doc.brand },
    defaultStyle: { fontSize: 11, color: "#2d2528" },
    content,
    header: {
      text: rich(doc.brand.slice(0, 40) + "    /    " + label),
      fontSize: 9,
      margin: [52, 32],
      color: crimson,
    },
    footer: (page, total) => ({
      text: rich(label + "     /     " + page + " / " + total),
      fontSize: 9,
      alignment: "right",
      margin: [52, 22],
    }),
    // An unbreakable block can move to the next page after pdfmake measures
    // its children. Reserve space for the approval heading and four checks.
    pageBreakBefore: (node, following) =>
      node.headlineLevel === 1 &&
      (!following.length ||
        (node.id === "approval-heading" &&
          (node.startPosition?.verticalRatio ?? 0) > 0.78)),
  };
  const pdfDoc = pdf.createPdf(definition, undefined, faces, data);
  return new Promise<Blob>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Rendering timed out")), 45000);
    pdfDoc.getBlob((blob) => {
      clearTimeout(timer);
      resolve(blob);
    });
  });
}
