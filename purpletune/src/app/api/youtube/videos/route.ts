import type { NextRequest } from "next/server";
import { guarded } from "@/lib/api-guard";
import { getVideos, YouTubeError } from "@/lib/youtube-server";

export function GET(req: NextRequest) {
  return guarded(req, async () => {
    const ids = [...new Set(req.nextUrl.searchParams.get("ids")?.split(",") ?? [])];
    if (ids.length > 50 || !ids.every((id) => /^[\w-]{11}$/.test(id)))
      throw new YouTubeError("BAD_REQUEST", 400, "Kirim 1–50 video ID yang valid.");
    return { videos: await getVideos(ids) };
  });
}
