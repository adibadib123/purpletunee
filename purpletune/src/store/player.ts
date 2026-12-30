"use client";
import { create } from "zustand";
import type { Track, Video } from "@/lib/types";
import { toTrack, watchUrl } from "@/lib/youtube";
import { useLibrary } from "./library";
import { toast } from "./ui";

/** The queue and playlists are followed live, so edits made while playing take effect. */
export type Source = { type: "queue" } | { type: "playlist"; id: string } | { type: "single"; track: Track };

/**
 * full: overlay with large video and track list.
 * mini: floating video of at least 200x200, the minimum YouTube allows for a playing embed.
 * bar:  controls only; playback is always paused here because YouTube forbids hidden playback.
 */
export type View = "full" | "mini" | "bar";

interface PlayerState {
  source: Source | null;
  current: Track | null;
  index: number;
  view: View;
  playing: boolean;
  /** Changes on every request to load `current`. */
  loadId: number;
}

export const usePlayer = create<PlayerState>(() => ({ source: null, current: null, index: 0, view: "bar", playing: false, loadId: 0 }));

/** Set by PlayerDock once the YouTube iframe is ready. */
export const iframe: { player: YT.Player | null } = { player: null };

export function tracksOf(source: Source | null, lib = useLibrary.getState()): Track[] {
  if (!source) return [];
  if (source.type === "queue") return lib.queue;
  if (source.type === "playlist") return lib.playlists.find((p) => p.id === source.id)?.items ?? [];
  return [source.track];
}

const playable = (t: Track) => t.embeddable && !t.unavailable;

function load(source: Source, index: number, track: Track, view?: View) {
  usePlayer.setState((s) => ({ source, index, current: track, view: view ?? (s.view === "bar" ? "mini" : s.view), loadId: s.loadId + 1 }));
}

/** Loads the first playable track from `from` on, walking in `step` direction. */
function seek(source: Source, from: number, step: 1 | -1, view?: View): boolean {
  const tracks = tracksOf(source);
  let skipped = 0;
  for (let i = from; i >= 0 && i < tracks.length; i += step) {
    if (playable(tracks[i])) {
      if (skipped) toast("info", `${skipped} video dilewati karena tidak bisa diputar di luar YouTube.`);
      load(source, i, tracks[i], view);
      return true;
    }
    skipped++;
  }
  return false;
}

export function playVideo(video: Video) {
  if (!video.embeddable) {
    toast("info", "Pemilik video hanya mengizinkan pemutaran di YouTube.", { label: "Buka", run: () => window.open(watchUrl(video.videoId), "_blank", "noopener") });
    return;
  }
  const track = toTrack(video);
  load({ type: "single", track }, 0, track);
}

export function playFrom(source: Source, uid?: string) {
  const tracks = tracksOf(source);
  const index = uid ? tracks.findIndex((t) => t.uid === uid) : 0;
  if (uid && tracks[index] && !playable(tracks[index])) return playVideo(tracks[index]);
  if (!seek(source, Math.max(0, index), 1, uid ? undefined : "full")) toast("error", "Tidak ada video yang bisa diputar di sini.");
}

/** Where the current track sits now; when it was removed, the slot it used to occupy. */
function position(): { source: Source; index: number; present: boolean } | null {
  const { source, current, index } = usePlayer.getState();
  if (!source || !current) return null;
  const found = tracksOf(source).findIndex((t) => t.uid === current.uid);
  return found >= 0 || source.type === "single" ? { source, index: Math.max(found, 0), present: true } : { source, index, present: false };
}

export function next(): boolean {
  const p = position();
  return p ? seek(p.source, p.present ? p.index + 1 : p.index, 1) : false;
}

export function previous(): boolean {
  const p = position();
  if (!p) return false;
  // Like other players: well into a song, "previous" restarts it.
  if ((iframe.player?.getCurrentTime?.() ?? 0) > 5) {
    iframe.player!.seekTo(0, true);
    return true;
  }
  return seek(p.source, p.index - 1, -1);
}

export function neighbours(source: Source | null, current: Track | null, index: number, tracks: Track[]) {
  if (!source || !current || source.type === "single") return { hasPrev: false, hasNext: false };
  const at = tracks.findIndex((t) => t.uid === current.uid);
  return { hasPrev: at > 0 || (at < 0 && index > 0), hasNext: at >= 0 ? at < tracks.length - 1 : index < tracks.length };
}

export function togglePlay() {
  const { playing, view, loadId } = usePlayer.getState();
  if (playing) return iframe.player?.pauseVideo();
  if (view === "bar") usePlayer.setState({ view: "mini" });
  if (iframe.player) iframe.player.playVideo();
  else usePlayer.setState({ loadId: loadId + 1 });
}

export function setView(view: View) {
  if (view === "bar") iframe.player?.pauseVideo();
  usePlayer.setState({ view });
}

export function closePlayer() {
  iframe.player?.stopVideo();
  usePlayer.setState({ source: null, current: null, playing: false, view: "bar" });
}
