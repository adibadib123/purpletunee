import type { HistoryEntry, Playlist, Track } from "./types";

export interface Library {
  queue: Track[];
  queueUpdatedAt: number;
  history: HistoryEntry[];
  historyUpdatedAt: number;
  playlists: Playlist[];
}

const byNewest = (a: HistoryEntry, b: HistoryEntry) => b.searchedAt - a.searchedAt;

/**
 * Same account: the newest edit of the queue, the history and each playlist wins.
 * First sign-in on this browser: what was collected as a guest is added to the account instead of replacing it.
 */
export function mergeLibrary(local: Library, remote: Library, sameUser: boolean, now = Date.now()): Library {
  const playlists = new Map(remote.playlists.map((p) => [p.id, p]));
  for (const p of local.playlists) {
    const other = playlists.get(p.id);
    if (!other || p.updatedAt > other.updatedAt) playlists.set(p.id, p);
  }
  const merged = { playlists: [...playlists.values()].sort((a, b) => b.createdAt - a.createdAt) };

  if (sameUser) {
    const q = local.queueUpdatedAt > remote.queueUpdatedAt ? local : remote;
    const h = local.historyUpdatedAt > remote.historyUpdatedAt ? local : remote;
    return { ...merged, queue: q.queue, queueUpdatedAt: q.queueUpdatedAt, history: h.history, historyUpdatedAt: h.historyUpdatedAt };
  }
  const have = new Set(remote.queue.map((t) => t.videoId));
  const extra = local.queue.filter((t) => !have.has(t.videoId));
  const known = new Set(remote.history.map((h) => h.id));
  const extraHistory = local.history.filter((h) => !known.has(h.id));
  return {
    ...merged,
    queue: [...remote.queue, ...extra],
    queueUpdatedAt: extra.length ? now : remote.queueUpdatedAt,
    history: [...remote.history, ...extraHistory].sort(byNewest).slice(0, 200),
    historyUpdatedAt: extraHistory.length ? now : remote.historyUpdatedAt,
  };
}
