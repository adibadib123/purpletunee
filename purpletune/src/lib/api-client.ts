import type { ApiErrorCode, SearchPage, Video } from "./types";

export class ApiError extends Error {
  constructor(readonly code: ApiErrorCode, message: string) {
    super(message);
  }
  get retryable() {
    return this.code === "RATE_LIMITED" || this.code === "UPSTREAM" || this.code === "NETWORK";
  }
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError("NETWORK", "Tidak ada koneksi. Periksa internet lalu coba lagi.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new ApiError(body?.code ?? "UPSTREAM", body?.message ?? "Server tidak merespons dengan benar.");
  return body;
}

export const searchYouTube = (q: string, opts: { pageToken?: string; signal?: AbortSignal } = {}) =>
  get<SearchPage>(`/api/youtube/search?${new URLSearchParams({ q, ...(opts.pageToken && { pageToken: opts.pageToken }) })}`, opts.signal);

/** Metadata for any number of IDs, asked for 50 at a time. */
export async function fetchVideos(ids: string[]): Promise<Video[]> {
  const out: Video[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    out.push(...(await get<{ videos: Video[] }>(`/api/youtube/videos?ids=${ids.slice(i, i + 50).join(",")}`)).videos);
  }
  return out;
}

export async function withRetry<T>(fn: () => Promise<T>, signal: AbortSignal, attempts = 3, baseMs = 1200): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await fn();
    } catch (e) {
      if (signal.aborted || n >= attempts || !(e instanceof ApiError) || !e.retryable) throw e;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** (n - 1) + Math.random() * 300));
    }
  }
}

/** Runs `work` over the items with at most `limit` at once; stops picking up new items when aborted. */
export async function runPool<T>(items: T[], limit: number, signal: AbortSignal, work: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined && !signal.aborted; item = queue.shift()) await work(item);
    }),
  );
}
