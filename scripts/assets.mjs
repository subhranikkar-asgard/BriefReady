import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import woff from "wawoff2";

// Same-origin assets only. PDFKit requires decoded TrueType glyph data for subsetting.
const dir = "public/vendor";
await mkdir(dir, { recursive: true });
await copyFile(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  dir + "/pdf.worker.min.mjs",
);
await copyFile("node_modules/pdfjs-dist/LICENSE", dir + "/pdfjs-license.txt");
for (const script of ["bengali", "devanagari"]) {
  const pkg = "node_modules/@fontsource/noto-sans-" + script;
  const data = await readFile(
    pkg + "/files/noto-sans-" + script + "-" + script + "-400-normal.woff2",
  );
  await writeFile(dir + "/" + script + ".ttf", await woff.decompress(data));
  await copyFile(pkg + "/LICENSE", dir + "/" + script + "-license.txt");
}
