import { NextResponse } from "next/server";
import { YouTubeError } from "./youtube-server";

const WINDOW = 60_000;
const LIMIT = 60;
const hits = new Map<string, number[]>();

/** Best-effort, per-instance limit so one visitor cannot burn through the whole API quota. */
function assertWithinLimit(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= LIMIT) throw new YouTubeError("RATE_LIMITED", 429, "Terlalu banyak pencarian. Tunggu sebentar.");
  hits.set(ip, [...recent, now]);
}

export async function guarded(req: Request, handler: () => Promise<unknown>) {
  try {
    assertWithinLimit(req);
    return NextResponse.json(await handler(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof YouTubeError) return NextResponse.json({ code: e.code, message: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ code: "UPSTREAM", message: "Terjadi kesalahan di server." }, { status: 500 });
  }
}
