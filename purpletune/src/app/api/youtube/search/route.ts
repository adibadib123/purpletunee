import type { NextRequest } from "next/server";
import { guarded } from "@/lib/api-guard";
import { searchVideos, YouTubeError } from "@/lib/youtube-server";

export function GET(req: NextRequest) {
  return guarded(req, () => {
    const q = req.nextUrl.searchParams.get("q")?.trim().replace(/\s+/g, " ") ?? "";
    const pageToken = req.nextUrl.searchParams.get("pageToken") ?? undefined;
    if (!q || q.length > 200) throw new YouTubeError("BAD_REQUEST", 400, "Kata kunci harus 1–200 karakter.");
    if (pageToken && !/^[\w-]{1,100}$/.test(pageToken)) throw new YouTubeError("BAD_REQUEST", 400, "pageToken tidak valid.");
    return searchVideos(q, pageToken);
  });
}
