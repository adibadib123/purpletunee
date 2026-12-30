"use client";
import type { Worker } from "tesseract.js";
import type { OcrLine } from "./song-parser";

let worker: Worker | null = null;
let workerLang = "";
let onProgress: (p: number) => void = () => {};

async function getWorker(lang: string): Promise<Worker> {
  if (worker && workerLang === lang) return worker;
  await worker?.terminate();
  worker = null;
  const { createWorker, OEM } = await import("tesseract.js");
  const base = `${location.origin}/ocr`;
  worker = await createWorker(lang.split("+"), OEM.LSTM_ONLY, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: base,
    logger: (m) => m.status === "recognizing text" && onProgress(m.progress),
  });
  workerLang = lang;
  return worker;
}

/** Scales to a size Tesseract reads well and turns the picture into dark text on an evenly lit light background. */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const longest = Math.max(bitmap.width, bitmap.height);
  // Small screenshots need enlarging; camera photos are shrunk to keep phones responsive.
  const scale = Math.min(3, 3000 / longest, Math.max(1, 1700 / bitmap.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  const { width: w, height: h } = canvas;
  const gray = new Uint8ClampedArray(w * h);
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  if (sum / gray.length < 115) for (let i = 0; i < gray.length; i++) gray[i] = 255 - gray[i];

  // Divide by the local background (bright value per tile, interpolated) to flatten shadows and gradients.
  const tile = Math.max(24, Math.round(w / 24));
  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  const background = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const hist = new Uint32Array(256);
      let n = 0;
      for (let y = r * tile; y < Math.min(h, (r + 1) * tile); y += 2)
        for (let x = c * tile; x < Math.min(w, (c + 1) * tile); x += 2) {
          hist[gray[y * w + x]]++;
          n++;
        }
      let v = 255;
      for (let seen = 0; v > 0 && (seen += hist[v]) < n * 0.2; v--);
      background[r * cols + c] = Math.max(v, 60);
    }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(rows - 1, Math.max(0, y / tile - 0.5));
    const r0 = Math.floor(fy), r1 = Math.min(rows - 1, r0 + 1), ty = fy - r0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(cols - 1, Math.max(0, x / tile - 0.5));
      const c0 = Math.floor(fx), c1 = Math.min(cols - 1, c0 + 1), tx = fx - c0;
      const bg =
        (background[r0 * cols + c0] * (1 - tx) + background[r0 * cols + c1] * tx) * (1 - ty) +
        (background[r1 * cols + c0] * (1 - tx) + background[r1 * cols + c1] * tx) * ty;
      const i = y * w + x;
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = Math.min(255, (gray[i] / bg) * 255);
      px[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Reads one photo in the browser. Call it for one photo at a time. */
export async function readLines(file: File, lang: string, progress: (p: number) => void): Promise<OcrLine[]> {
  const [canvas, w] = await Promise.all([prepare(file), getWorker(lang)]);
  onProgress = progress;
  const { PSM } = await import("tesseract.js");
  await w.setParameters({ tessedit_pageseg_mode: PSM.AUTO, preserve_interword_spaces: "0" });
  const { data } = await w.recognize(canvas, {}, { blocks: true, text: false });
  return (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .map((l) => ({ text: l.text.trim(), confidence: l.confidence, top: l.bbox.y0, bottom: l.bbox.y1 }));
}
