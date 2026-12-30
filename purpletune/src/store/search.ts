"use client";
import { create } from "zustand";
import { ApiError, searchYouTube } from "@/lib/api-client";
import type { SearchMethod, Video } from "@/lib/types";
import { useLibrary } from "./library";

export interface SearchResult {
  status: "loading" | "done" | "error";
  videos: Video[];
  nextPageToken: string | null;
  loadingMore: boolean;
  error?: ApiError;
}

/** Results per keyword, kept for the visit so going back to a search is instant and free. */
export const useSearch = create<{ byQuery: Record<string, SearchResult>; lastQuery: string }>(() => ({ byQuery: {}, lastQuery: "" }));

const put = (q: string, patch: Partial<SearchResult>) =>
  useSearch.setState((s) => ({
    byQuery: { ...s.byQuery, [q]: { ...(s.byQuery[q] ?? { status: "loading", videos: [], nextPageToken: null, loadingMore: false }), ...patch } },
  }));

const asApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError("UPSTREAM", "Pencarian gagal. Coba lagi."));

export async function runSearch(q: string, method: SearchMethod) {
  useSearch.setState({ lastQuery: q });
  const known = useSearch.getState().byQuery[q];
  if (known?.status === "loading") return;
  if (known?.status === "done") return useLibrary.getState().recordSearch(q, method, known.videos.length);
  put(q, { status: "loading", error: undefined });
  try {
    const page = await searchYouTube(q);
    put(q, { status: "done", ...page });
    useLibrary.getState().recordSearch(q, method, page.videos.length);
  } catch (e) {
    put(q, { status: "error", error: asApiError(e) });
  }
}

export async function loadMore(q: string): Promise<ApiError | null> {
  const known = useSearch.getState().byQuery[q];
  if (!known?.nextPageToken || known.loadingMore) return null;
  put(q, { loadingMore: true });
  try {
    const page = await searchYouTube(q, { pageToken: known.nextPageToken });
    const have = new Set(known.videos.map((v) => v.videoId));
    put(q, { videos: [...known.videos, ...page.videos.filter((v) => !have.has(v.videoId))], nextPageToken: page.nextPageToken, loadingMore: false });
    return null;
  } catch (e) {
    put(q, { loadingMore: false });
    return asApiError(e);
  }
}
