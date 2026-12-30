import type { ApiErrorCode, SearchPage, Video } from "./types";
import { parseDuration } from "./youtube";

// Overridable only so tests can point at a local stand-in; production uses Google's endpoint.
const API = process.env.YOUTUBE_API_BASE_URL ?? "https://youtube.googleapis.com/youtube/v3";
const SEARCH_TTL = 60 * 60 * 24;

export class YouTubeError extends Error {
  constructor(readonly code: ApiErrorCode, readonly status: number, message: string) {
    super(message);
  }
}

interface ApiVideo {
  id: string;
  snippet: {
    title: string; channelTitle: string; channelId: string; publishedAt: string; liveBroadcastContent?: string;
    thumbnails?: Record<string, { url: string } | undefined>;
  };
  contentDetails?: { duration?: string };
  statistics?: { viewCount?: string };
  status?: { embeddable?: boolean };
}

async function call<T>(path: string, params: Record<string, string>, revalidate: number): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new YouTubeError("NO_KEY", 503, "YOUTUBE_API_KEY belum diatur di server.");

  let res: Response;
  try {
    // Successful responses are cached, so repeating a search does not spend quota again.
    res = await fetch(`${API}/${path}?${new URLSearchParams(params)}`, {
      headers: { "X-Goog-Api-Key": key },
      next: { revalidate },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new YouTubeError("UPSTREAM", 502, "YouTube tidak dapat dihubungi. Coba lagi sebentar.");
  }
  if (res.ok) return res.json() as Promise<T>;

  const body = await res.json().catch(() => null);
  const reason: string = body?.error?.errors?.[0]?.reason ?? "";
  const status: string = body?.error?.status ?? "";
  console.error(`YouTube ${path} ${res.status} ${reason || status}: ${body?.error?.message ?? ""}`);
  if (/^(quotaExceeded|dailyLimitExceeded)$/.test(reason) || (status === "RESOURCE_EXHAUSTED" && /per day/i.test(body?.error?.message ?? "")))
    throw new YouTubeError("QUOTA", 429, "Kuota harian YouTube API habis. Kuota direset tengah malam waktu Pasifik (sekitar 14.00–15.00 WIB).");
  if (res.status === 429 || /rateLimitExceeded/i.test(reason))
    throw new YouTubeError("RATE_LIMITED", 429, "Terlalu banyak permintaan ke YouTube. Coba lagi sebentar.");
  if (res.status === 401 || res.status === 403 || reason === "badRequest" && /api key/i.test(body?.error?.message ?? ""))
    throw new YouTubeError("KEY_REJECTED", 502, "YouTube menolak API key server. Periksa key dan pastikan YouTube Data API v3 aktif.");
  if (res.status === 400) throw new YouTubeError("BAD_REQUEST", 400, "YouTube tidak bisa memproses pencarian ini.");
  throw new YouTubeError("UPSTREAM", 502, "YouTube sedang bermasalah. Coba lagi sebentar.");
}

/** Metadata for up to 50 IDs, in the order asked. IDs YouTube no longer knows are left out. */
export async function getVideos(ids: string[], revalidate = 60 * 60): Promise<Video[]> {
  if (!ids.length) return [];
  const data = await call<{ items?: ApiVideo[] }>(
    "videos", { part: "snippet,contentDetails,statistics,status", id: ids.join(","), maxResults: "50" }, revalidate,
  );
  const byId = new Map(data.items?.map((v) => [v.id, v]));
  return ids.flatMap((id) => {
    const v = byId.get(id);
    if (!v) return [];
    const t = v.snippet.thumbnails ?? {};
    return [{
      videoId: v.id,
      title: v.snippet.title,
      channelTitle: v.snippet.channelTitle,
      channelId: v.snippet.channelId,
      thumbnail: (t.medium ?? t.high ?? t.default)?.url ?? "",
      durationSec: parseDuration(v.contentDetails?.duration),
      isLive: v.snippet.liveBroadcastContent === "live",
      publishedAt: v.snippet.publishedAt,
      viewCount: v.statistics?.viewCount ? Number(v.statistics.viewCount) : null,
      embeddable: v.status?.embeddable !== false,
      fetchedAt: Date.now(),
    }];
  });
}

/** search.list finds the videos; videos.list (cheap) adds duration, views and whether embedding is allowed. */
export async function searchVideos(q: string, pageToken?: string, maxResults = 15): Promise<SearchPage> {
  const data = await call<{ items?: { id?: { videoId?: string } }[]; nextPageToken?: string }>(
    "search",
    {
      part: "snippet", type: "video", q, order: "relevance", regionCode: "ID", relevanceLanguage: "id",
      maxResults: String(maxResults), ...(pageToken && { pageToken }),
    },
    SEARCH_TTL,
  );
  const ids = [...new Set(data.items?.flatMap((i) => i.id?.videoId ?? []))];
  return { videos: await getVideos(ids, SEARCH_TTL), nextPageToken: data.nextPageToken ?? null };
}
