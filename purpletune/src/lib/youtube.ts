import type { Track, Video } from "./types";

export const watchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;

/** ISO 8601 duration ("PT4M31S") to seconds; null when YouTube gives none (live streams send P0D). */
export function parseDuration(iso: string | undefined): number | null {
  const m = iso?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [d, h, min, s] = m.slice(1).map((n) => Number(n ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s || null;
}

export function formatDuration(sec: number | null): string {
  if (sec == null) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export const formatViews = (n: number | null) =>
  n == null ? "" : `${new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n)} x ditonton`;

export function timeAgo(date: string | number, now = Date.now()): string {
  const sec = (new Date(date).getTime() - now) / 1000;
  if (!Number.isFinite(sec)) return "";
  const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60],
  ];
  for (const [unit, size] of units) if (Math.abs(sec) >= size) return rtf.format(Math.trunc(sec / size), unit);
  return "baru saja";
}

const LINK =
  /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s"'<>]*?&(?:amp;)?)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})(?![\w-])/gi;

/** Video IDs from any text that contains YouTube links (plain list, CSV or JSON), in order, without repeats. */
export const extractVideoIds = (text: string) => [...new Set([...text.matchAll(LINK)].map((m) => m[1]))];

const csvCell = (value: string) => {
  // A leading formula character would be executed by spreadsheet apps.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

export function toCsv(tracks: Video[]): string {
  const rows = tracks.map((t, i) => [String(i + 1), csvCell(t.title), csvCell(t.channelTitle), csvCell(watchUrl(t.videoId))].join(","));
  return ["No,Judul,Channel,Link YouTube", ...rows].join("\r\n");
}

export const toJson = (name: string, tracks: Video[]) =>
  JSON.stringify(
    { name, exportedAt: new Date().toISOString(), items: tracks.map((t) => ({ title: t.title, channel: t.channelTitle, url: watchUrl(t.videoId) })) },
    null, 2,
  );

export const toTrack = (video: Video): Track => ({ ...video, uid: crypto.randomUUID(), addedAt: Date.now() });

/** Tracks whose video already appears earlier in the list. */
export function findDuplicates(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  return tracks.filter((t) => (seen.has(t.videoId) ? true : (seen.add(t.videoId), false)));
}
