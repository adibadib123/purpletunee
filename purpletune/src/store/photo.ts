"use client";
import { create } from "zustand";
import { ApiError, runPool, searchYouTube, withRetry } from "@/lib/api-client";
import { readLines } from "@/lib/ocr";
import { isSameSong, matchScore, parseSongs } from "@/lib/song-parser";
import type { Video } from "@/lib/types";
import { useLibrary } from "./library";
import { toast, useSettings } from "./ui";

const CONCURRENCY = 2;
const SURE = 80;
const MAX_BYTES = 20 * 1024 * 1024;
export const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export interface Photo {
  id: string;
  file: File;
  url: string;
  status: "waiting" | "reading" | "done" | "error";
  progress: number;
  songCount: number;
}

export type SongStatus = "idle" | "searching" | "found" | "check" | "missing" | "error";

export interface DetectedSong {
  id: string;
  title: string;
  artist: string;
  confidence: number;
  /** Only confirmed songs are searched. Doubtful readings start unconfirmed. */
  confirmed: boolean;
  status: SongStatus;
  results: Video[];
  chosen: number;
}

interface PhotoState {
  photos: Photo[];
  songs: DetectedSong[];
  merged: number;
  reading: boolean;
  searching: boolean;
  total: number;
  processed: number;
  stopReason: string | null;
}

const initial: PhotoState = { photos: [], songs: [], merged: 0, reading: false, searching: false, total: 0, processed: 0, stopReason: null };
export const usePhoto = create<PhotoState>(() => initial);
const { getState: get, setState: set } = usePhoto;

const patchPhoto = (id: string, patch: Partial<Photo>) => set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
export const patchSong = (id: string, patch: Partial<DetectedSong>) =>
  set((s) => ({ songs: s.songs.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

const newSong = (title: string, artist: string, confidence: number, confirmed: boolean): DetectedSong => ({
  id: crypto.randomUUID(), title, artist, confidence, confirmed, status: "idle", results: [], chosen: 0,
});

export function addPhotos(files: Iterable<File>) {
  const all = [...files];
  const ok = all.filter((f) => ACCEPTED.includes(f.type) && f.size <= MAX_BYTES);
  if (ok.length < all.length) toast("error", `${all.length - ok.length} file dilewati. Gunakan JPG, PNG, atau WEBP hingga 20 MB.`);
  if (!ok.length) return false;
  set((s) => ({
    photos: [...s.photos, ...ok.map((file): Photo => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), status: "waiting", progress: 0, songCount: 0 }))],
  }));
  void readPhotos();
  return true;
}

async function readPhotos() {
  if (get().reading) return;
  set({ reading: true });
  for (let photo; (photo = get().photos.find((p) => p.status === "waiting")); ) {
    const { id, file } = photo;
    patchPhoto(id, { status: "reading", progress: 0 });
    try {
      const lines = await readLines(file, useSettings.getState().ocrLang, (progress) => patchPhoto(id, { progress }));
      if (!get().photos.some((p) => p.id === id)) continue; // removed while reading
      const found = parseSongs(lines);
      set((s) => {
        const songs = [...s.songs];
        let merged = s.merged;
        for (const c of found) {
          const at = songs.findIndex((x) => isSameSong(x, c));
          if (at < 0) songs.push(newSong(c.title, c.artist, c.confidence, c.confidence >= SURE));
          else {
            merged++;
            // The same song read more clearly in another photo.
            if (songs[at].status === "idle" && c.confidence > songs[at].confidence)
              songs[at] = { ...songs[at], title: c.title, artist: c.artist || songs[at].artist, confidence: c.confidence, confirmed: songs[at].confirmed || c.confidence >= SURE };
          }
        }
        return { songs, merged };
      });
      patchPhoto(id, { status: "done", progress: 1, songCount: found.length });
    } catch (e) {
      console.error(e);
      patchPhoto(id, { status: "error" });
    }
  }
  set({ reading: false });
}

export const retryPhoto = (id: string) => {
  patchPhoto(id, { status: "waiting", progress: 0 });
  void readPhotos();
};

export function removePhoto(id: string) {
  const photo = get().photos.find((p) => p.id === id);
  if (photo) URL.revokeObjectURL(photo.url);
  set((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
}

export const addSong = () => set((s) => ({ songs: [...s.songs, newSong("", "", 100, true)] }));
export const removeSong = (id: string) => set((s) => ({ songs: s.songs.filter((x) => x.id !== id) }));
export const confirmAll = (confirmed: boolean) =>
  set((s) => ({ songs: s.songs.map((x) => (x.title.trim() && x.status === "idle" ? { ...x, confirmed } : x)) }));
/** An edited title no longer matches its old results, and typing it counts as confirmation. */
export const editSong = (id: string, patch: Partial<Pick<DetectedSong, "title" | "artist">>) =>
  patchSong(id, { ...patch, confirmed: true, confidence: 100, status: "idle", results: [], chosen: 0 });

let controller: AbortController | null = null;
export const stopSearch = () => controller?.abort();

export function resetPhoto() {
  stopSearch();
  get().photos.forEach((p) => URL.revokeObjectURL(p.url));
  set({ ...initial, reading: get().reading });
}

export const queryOf = (s: Pick<DetectedSong, "title" | "artist">) => `${s.title} ${s.artist}`.trim().replace(/\s+/g, " ").slice(0, 200);

/** What "Cari Semua Lagu" will look up: confirmed songs without a result yet. */
export const pendingSongs = (songs: DetectedSong[]) => songs.filter((s) => s.confirmed && s.title.trim() && (s.status === "idle" || s.status === "error"));

export async function searchSongs(ids?: string[]) {
  if (get().searching) return;
  const todo = ids ? get().songs.filter((s) => ids.includes(s.id) && s.title.trim()) : pendingSongs(get().songs);
  if (!todo.length) return;
  const abort = (controller = new AbortController());
  let stopReason: string | null = null;
  set({ searching: true, total: todo.length, processed: 0, stopReason: null });

  await runPool(todo, CONCURRENCY, abort.signal, async ({ id }) => {
    const song = get().songs.find((s) => s.id === id);
    if (!song) return set((s) => ({ processed: s.processed + 1 }));
    patchSong(id, { status: "searching" });
    try {
      const q = queryOf(song);
      const { videos } = await withRetry(() => searchYouTube(q, { signal: abort.signal }), abort.signal);
      // Relevance order decides; the first result that really carries the title is preselected.
      const score = videos.map((v) => matchScore(song.title, v.title));
      const best = Math.max(0, score.findIndex((n) => n >= 0.75));
      const status = !videos.length ? "missing" : score[best] >= 0.75 ? "found" : "check";
      patchSong(id, { status, results: videos.slice(0, 6), chosen: best < 6 ? best : 0 });
      useLibrary.getState().recordSearch(q, "photo", videos.length);
    } catch (e) {
      patchSong(id, { status: abort.signal.aborted ? "idle" : "error" });
      if (e instanceof ApiError && ["QUOTA", "NO_KEY", "KEY_REJECTED"].includes(e.code)) {
        // Every further request would fail too, so keep the rest for later.
        stopReason = e.message;
        abort.abort();
      }
    }
    if (!abort.signal.aborted) set((s) => ({ processed: s.processed + 1 }));
  });
  set({ searching: false, stopReason });
}
