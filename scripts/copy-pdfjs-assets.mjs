// Copy PDF.js browser assets (worker, CMaps for Korean, standard fonts) into public/pdfjs.
// Library files only — never user data. Runs on postinstall and before dev/build.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(root, "node_modules", "pdfjs-dist");
const dest = path.join(root, "public", "pdfjs");

if (!fs.existsSync(src)) {
  console.warn("copy-pdfjs-assets: pdfjs-dist not installed yet, skipping");
  process.exit(0);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(path.join(src, "build", "pdf.worker.min.mjs"), path.join(dest, "pdf.worker.min.mjs"));
fs.cpSync(path.join(src, "cmaps"), path.join(dest, "cmaps"), { recursive: true });
fs.cpSync(path.join(src, "standard_fonts"), path.join(dest, "standard_fonts"), { recursive: true });
console.log("copy-pdfjs-assets: public/pdfjs ready");
