"use client";
import type { Track } from "./types";

/** Optional: copies a playlist to the user's own YouTube account (OAuth, playlists.insert + playlistItems.insert). */
export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

interface TokenResponse { access_token?: string; error?: string }
interface GoogleIdentity {
  accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; callback(r: TokenResponse): void; error_callback(e: { type: string }): void }): { requestAccessToken(): void } } };
}

const loadGoogle = () =>
  new Promise<GoogleIdentity>((resolve, reject) => {
    const ready = () => (window as unknown as { google: GoogleIdentity }).google;
    if (ready()?.accounts) return resolve(ready());
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => resolve(ready());
    s.onerror = () => reject(new Error("Login Google tidak dapat dimuat."));
    document.head.append(s);
  });

const getToken = async () => {
  const google = await loadGoogle();
  return new Promise<string>((resolve, reject) =>
    google.accounts.oauth2
      .initTokenClient({
        client_id: googleClientId!,
        scope: "https://www.googleapis.com/auth/youtube",
        callback: (r) => (r.access_token ? resolve(r.access_token) : reject(new Error("Izin YouTube tidak diberikan."))),
        error_callback: () => reject(new Error("Jendela login Google ditutup.")),
      })
      .requestAccessToken(),
  );
};

async function post<T>(token: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`https://youtube.googleapis.com/youtube/v3/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message ?? "YouTube menolak permintaan.");
  return data;
}

export async function saveToYouTube(name: string, tracks: Track[], progress: (done: number) => void) {
  const token = await getToken();
  const { id } = await post<{ id: string }>(token, "playlists?part=snippet,status", {
    snippet: { title: name, description: "Dibuat dengan PurpleTune" },
    status: { privacyStatus: "private" },
  });
  let failed = 0;
  // One at a time: YouTube rejects parallel inserts into the same playlist.
  for (const [i, t] of tracks.entries()) {
    await post(token, "playlistItems?part=snippet", {
      snippet: { playlistId: id, resourceId: { kind: "youtube#video", videoId: t.videoId } },
    }).catch(() => failed++);
    progress(i + 1);
  }
  return { url: `https://www.youtube.com/playlist?list=${id}`, failed };
}
