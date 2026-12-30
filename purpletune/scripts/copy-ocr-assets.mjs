// Copies the Tesseract worker, WASM core and language data into public/ so OCR
// runs from our own origin (no CDN) and photos never leave the browser.
import { cpSync, mkdirSync } from "node:fs";

const out = "public/ocr";
mkdirSync(out, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const build of ["lstm", "simd-lstm", "relaxedsimd-lstm"]) {
  cpSync(`node_modules/tesseract.js-core/tesseract-core-${build}.wasm.js`, `${out}/tesseract-core-${build}.wasm.js`);
}
for (const lang of ["eng", "ind"]) {
  cpSync(`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `${out}/${lang}.traineddata.gz`);
}
