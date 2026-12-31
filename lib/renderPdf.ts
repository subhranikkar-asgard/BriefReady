import type { BriefDocument } from "./document";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
export async function renderPDF(doc: BriefDocument) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  const crimson = "#aa1538",
    label = doc.internal ? "PRIVATE   /   INTERNAL" : "CLIENT BRIEF";
  const blocks = doc.blocks.filter((b) => !b.hidden);
  const split = (text: string) =>
    text.replace(
      /\S{38,}/gu,
      (word) => word.match(/.{1,32}/gu)?.join("\u200b") ?? word,
    );
  const content: Content[] = [
    {
      text: label,
      color: crimson,
      bold: true,
      characterSpacing: 2,
      margin: [0, 100, 0, 32],
    },
    {
      text: split(doc.title),
      fontSize: doc.title.length > 66 ? 25 : 35,
      bold: true,
      margin: [0, 0, 0, 20],
    },
    { text: split(doc.brand), fontSize: 16, color: crimson },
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
          text: "Contents",
          fontSize: 24,
          bold: true,
          margin: [0, 0, 0, 22],
        },
      },
      pageBreak: "before",
    });
  blocks.forEach((b, i) => {
    content.push({
      text: b.heading,
      bold: true,
      fontSize: 15,
      color: crimson,
      tocItem: true,
      tocMargin: [0, 2, 0, 4],
      headlineLevel: 1,
      pageBreak: i === 0 ? "before" : undefined,
      margin: [0, 15, 0, 6],
    });
    content.push({ text: split(b.body), lineHeight: 1.28 });
  });
  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [52, 70, 52, 64],
    info: { title: doc.title, author: doc.brand },
    defaultStyle: { fontSize: 11, color: "#2d2528" },
    content,
    header: {
      text: doc.brand.slice(0, 40) + "    /    " + label,
      fontSize: 9,
      margin: [52, 32],
      color: crimson,
    },
    footer: (page, total) => ({
      text: label + "     /     " + page + " of " + total,
      fontSize: 9,
      alignment: "right",
      margin: [52, 22],
    }),
    pageBreakBefore: (node, following) =>
      node.headlineLevel === 1 && !following.length,
  };
  const pdfDoc = pdf.createPdf(
    definition,
    undefined,
    undefined,
    fonts as unknown as Record<string, string>,
  );
  return new Promise<Blob>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Rendering timed out")), 45000);
    pdfDoc.getBlob((blob) => {
      clearTimeout(timer);
      resolve(blob);
    });
  });
}
