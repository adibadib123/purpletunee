"use client";
import { useLibrary } from "@/store/library";
import { toast } from "@/store/ui";
import type { Video } from "./types";
import { watchUrl } from "./youtube";

/** Adds to the queue and tells the user what happened, including when a video is already there. */
export function queueVideos(videos: Video[]) {
  const { queue, addToQueue } = useLibrary.getState();
  const have = new Set(queue.map((t) => t.videoId));
  const fresh = videos.filter((v) => !have.has(v.videoId) && have.add(v.videoId));
  if (fresh.length) addToQueue(fresh);
  if (videos.length === 1) {
    if (fresh.length) toast("success", `Ditambahkan ke antrean: ${videos[0].title}`);
    else toast("info", "Video ini sudah ada di antrean.", { label: "Tetap tambahkan", run: () => addToQueue(videos) });
    return;
  }
  const skipped = videos.length - fresh.length;
  if (!fresh.length) toast("info", "Semua video sudah ada di antrean.");
  else toast("success", `${fresh.length} video ditambahkan ke antrean${skipped ? `, ${skipped} duplikat dilewati` : ""}.`);
}

export async function copyLinks(videos: Video[]) {
  try {
    await navigator.clipboard.writeText(videos.map((v) => watchUrl(v.videoId)).join("\n"));
    toast("success", `${videos.length} link disalin.`);
    return true;
  } catch {
    toast("error", "Browser tidak mengizinkan penyalinan otomatis.");
    return false;
  }
}

export function download(filename: string, content: string, type: string) {
  // The BOM makes Excel read the CSV as UTF-8.
  const url = URL.createObjectURL(new Blob([type === "text/csv" ? "\ufeff" : "", content], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileSlug = (name: string) => name.normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "playlist";
