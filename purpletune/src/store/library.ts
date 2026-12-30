"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Library } from "@/lib/sync";
import type { HistoryEntry, Playlist, SearchMethod, Track, Video } from "@/lib/types";
import { findDuplicates, toTrack } from "@/lib/youtube";

const HISTORY_LIMIT = 200;
const EMPTY: Library = { queue: [], queueUpdatedAt: 0, history: [], historyUpdatedAt: 0, playlists: [] };

interface LibraryState extends Library {
  hydrated: boolean;
  /** Account this browser's copy belongs to; null for guest data. */
  syncedUserId: string | null;

  addToQueue: (videos: Video[]) => void;
  setQueue: (queue: Track[]) => void;
  removeFromQueue: (uids: Iterable<string>) => void;
  removeQueueDuplicates: () => void;

  createPlaylist: (name: string, videos?: Video[]) => string;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, videos: Video[]) => { added: number; skipped: number };
  setPlaylistItems: (id: string, items: Track[]) => void;

  recordSearch: (keyword: string, method: SearchMethod, resultCount: number) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;

  applyLibrary: (library: Library, userId: string) => void;
  reset: () => void;
  refreshMetadata: (fresh: Map<string, Video | null>) => void;
}

export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => {
      const patchPlaylist = (id: string, patch: (p: Playlist) => Partial<Playlist>) =>
        set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? { ...p, ...patch(p), updatedAt: Date.now() } : p)) }));
      const queue = (update: (q: Track[]) => Track[]) => set((s) => ({ queue: update(s.queue), queueUpdatedAt: Date.now() }));
      const history = (update: (h: HistoryEntry[]) => HistoryEntry[]) =>
        set((s) => ({ history: update(s.history), historyUpdatedAt: Date.now() }));

      return {
        ...EMPTY,
        hydrated: false,
        syncedUserId: null,

        addToQueue: (videos) => queue((q) => [...q, ...videos.map(toTrack)]),
        setQueue: (items) => queue(() => items),
        removeFromQueue: (uids) => {
          const gone = new Set(uids);
          queue((q) => q.filter((t) => !gone.has(t.uid)));
        },
        removeQueueDuplicates: () => {
          const gone = new Set(findDuplicates(get().queue).map((t) => t.uid));
          queue((q) => q.filter((t) => !gone.has(t.uid)));
        },

        createPlaylist: (name, videos = []) => {
          const now = Date.now();
          const id = crypto.randomUUID();
          set((s) => ({ playlists: [{ id, name, items: videos.map(toTrack), createdAt: now, updatedAt: now, deletedAt: null }, ...s.playlists] }));
          return id;
        },
        renamePlaylist: (id, name) => patchPlaylist(id, () => ({ name })),
        deletePlaylist: (id) => patchPlaylist(id, () => ({ items: [], deletedAt: Date.now() })),
        addToPlaylist: (id, videos) => {
          const have = new Set(get().playlists.find((p) => p.id === id)?.items.map((t) => t.videoId));
          const fresh = videos.filter((v) => !have.has(v.videoId) && have.add(v.videoId));
          if (fresh.length) patchPlaylist(id, (p) => ({ items: [...p.items, ...fresh.map(toTrack)] }));
          return { added: fresh.length, skipped: videos.length - fresh.length };
        },
        setPlaylistItems: (id, items) => patchPlaylist(id, () => ({ items })),

        recordSearch: (keyword, method, resultCount) =>
          history((h) =>
            [
              { id: crypto.randomUUID(), keyword, method, resultCount, searchedAt: Date.now() },
              ...h.filter((e) => e.method !== method || e.keyword.toLowerCase() !== keyword.toLowerCase()),
            ].slice(0, HISTORY_LIMIT),
          ),
        removeHistory: (id) => history((h) => h.filter((e) => e.id !== id)),
        clearHistory: () => history(() => []),

        applyLibrary: (library, userId) => set({ ...library, syncedUserId: userId }),
        reset: () => set({ ...EMPTY, syncedUserId: null }),
        // Not a user edit, so the updatedAt stamps used for syncing stay as they are.
        refreshMetadata: (fresh) => {
          const apply = (t: Track): Track => {
            const v = fresh.get(t.videoId);
            if (v === undefined) return t;
            if (v) return { ...t, ...v, unavailable: false };
            return { ...t, title: "Video tidak tersedia lagi", channelTitle: "", channelId: "", thumbnail: "", durationSec: null, viewCount: null, unavailable: true, fetchedAt: Date.now() };
          };
          set((s) => ({ queue: s.queue.map(apply), playlists: s.playlists.map((p) => ({ ...p, items: p.items.map(apply) })) }));
        },
      };
    },
    {
      name: "purpletune-library",
      version: 1,
      skipHydration: true, // rehydrated on mount, so server and first client render agree
      partialize: ({ queue, queueUpdatedAt, history, historyUpdatedAt, playlists, syncedUserId }) =>
        ({ queue, queueUpdatedAt, history, historyUpdatedAt, playlists, syncedUserId }),
      onRehydrateStorage: () => () => useLibrary.setState({ hydrated: true }),
    },
  ),
);

export const activePlaylists = (playlists: Playlist[]) => playlists.filter((p) => !p.deletedAt);
