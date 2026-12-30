"use client";
import clsx from "clsx";
import { ChevronDown, ExternalLink, Maximize2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { formatDuration, watchUrl } from "@/lib/youtube";
import { useLibrary } from "@/store/library";
import { closePlayer, iframe, neighbours, next, playFrom, previous, setView, togglePlay, tracksOf, usePlayer } from "@/store/player";
import { toast, useSettings } from "@/store/ui";
import { IconButton, IconLink, Thumb } from "./ui";

let api: Promise<void> | null = null;
function loadApi(): Promise<void> {
  return (api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve();
    (window as unknown as { onYouTubeIframeAPIReady: () => void }).onYouTubeIframeAPIReady = resolve;
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error("YouTube iframe API failed to load"));
    };
    document.head.append(script);
  }));
}

const PLAYER_ERRORS: Record<number, string> = {
  2: "Video ID ini tidak valid.",
  5: "Video ini tidak bisa diputar di browser ini.",
  100: "Video ini sudah dihapus atau dibuat privat.",
  101: "Pemilik video hanya mengizinkan pemutaran di YouTube.",
  150: "Pemilik video hanya mengizinkan pemutaran di YouTube.",
  153: "YouTube menolak pemutar karena browser menyembunyikan alamat situs (referrer).",
};

function onError(code: number) {
  const { current } = usePlayer.getState();
  usePlayer.setState({ playing: false });
  if (!current) return;
  toast("error", PLAYER_ERRORS[code] ?? "Video gagal diputar.", { label: "Buka di YouTube", run: () => window.open(watchUrl(current.videoId), "_blank", "noopener") });
  if (code !== 153 && useSettings.getState().autoplayNext) next();
}

function onState(state: number) {
  if (state === YT.PlayerState.PLAYING) {
    // Playback that starts after the video was hidden is not allowed to continue.
    if (usePlayer.getState().view === "bar") iframe.player?.pauseVideo();
    else usePlayer.setState({ playing: true });
  } else if (state === YT.PlayerState.PAUSED) usePlayer.setState({ playing: false });
  else if (state === YT.PlayerState.ENDED) {
    usePlayer.setState({ playing: false });
    if (useSettings.getState().autoplayNext) next();
  }
}

/** One YouTube iframe for the whole app. It never moves in the DOM, so changing view does not restart the video. */
export function PlayerDock() {
  const { current, view, loadId, source, index, playing } = usePlayer();
  const queue = useLibrary((s) => s.queue);
  const playlists = useLibrary((s) => s.playlists);
  const host = useRef<HTMLDivElement>(null);
  const creating = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  const full = view === "full" && current !== null;

  useEffect(() => {
    const track = usePlayer.getState().current;
    if (!loadId || !track) return;
    if (iframe.player) return iframe.player.loadVideoById(track.videoId);
    if (creating.current) return; // onReady picks up the newest request
    creating.current = true;
    loadApi().then(
      () => {
        const target = document.createElement("div");
        host.current!.replaceChildren(target);
        new YT.Player(target, {
          width: "100%",
          height: "100%",
          videoId: track.videoId,
          playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: ({ target: player }) => {
              iframe.player = player;
              creating.current = false;
              const now = usePlayer.getState();
              if (!now.current) player.stopVideo();
              else if (now.current.videoId !== track.videoId) player.loadVideoById(now.current.videoId);
              else if (now.view !== "bar") player.playVideo();
            },
            onStateChange: (e) => onState(e.data),
            onError: (e) => onError(e.data),
          },
        });
      },
      () => {
        creating.current = false;
        toast("error", "Pemutar YouTube tidak dapat dimuat. Periksa koneksi atau pemblokir iklan.");
      },
    );
  }, [loadId]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && setView("mini");
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [full]);

  const uid = current?.uid;
  useEffect(() => {
    if (full) list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [full, uid]);

  const lib = { ...useLibrary.getState(), queue, playlists };
  const tracks = tracksOf(source, lib);
  const { hasPrev, hasNext } = neighbours(source, current, index, tracks);
  const sourceName = source?.type === "playlist" ? (playlists.find((p) => p.id === source.id)?.name ?? "Playlist") : source?.type === "queue" ? "My Queue" : "Satu video";

  const controls = (large: boolean) => (
    <div className="flex items-center gap-1">
      <IconButton label="Sebelumnya" icon={SkipBack} iconClass="fill-current" disabled={!hasPrev} onClick={previous} className={large ? "" : "max-sm:hidden"} />
      <IconButton label={playing ? "Jeda" : "Putar"} icon={playing ? Pause : Play} solid iconClass={clsx("fill-current", large && "size-6!")} onClick={togglePlay} className={large ? "size-14!" : ""} />
      <IconButton label="Berikutnya" icon={SkipForward} iconClass="fill-current" disabled={!hasNext} onClick={next} />
    </div>
  );

  return (
    <>
      <section aria-label="Pemutar video" role={full ? "dialog" : undefined} aria-modal={full || undefined}
        className={clsx(
          !current || view === "bar" ? "hidden"
            : full ? "fixed inset-0 z-50 overflow-y-auto bg-bg"
              : "fixed right-3 bottom-[calc(9.25rem+env(safe-area-inset-bottom))] z-40 w-[284px] overflow-hidden rounded-2xl border border-primary/40 bg-surface shadow-[0_18px_50px_-12px_#000] sm:w-[356px] md:right-5 md:bottom-24",
        )}>
        <div className={clsx("flex items-center justify-between", full ? "mx-auto max-w-[1320px] px-4 py-3 md:px-8" : "h-10 pl-3")}>
          <p className="truncate text-sm font-medium text-light">{full ? `Diputar dari ${sourceName}` : "Sedang diputar"}</p>
          <div className="flex">
            {full ? <IconButton label="Kecilkan pemutar" icon={ChevronDown} onClick={() => setView("mini")} iconClass="size-6!" /> : (
              <>
                <IconButton label="Perbesar pemutar" icon={Maximize2} onClick={() => setView("full")} />
                <IconButton label="Jeda dan sembunyikan video" icon={ChevronDown} onClick={() => setView("bar")} />
              </>
            )}
          </div>
        </div>
        <div className={clsx(full && "mx-auto grid max-w-[1320px] gap-6 pb-10 md:px-8 lg:grid-cols-[minmax(0,1fr)_380px]")}>
          <div className="min-w-0">
            <div ref={host} className={clsx("overflow-hidden bg-black [&>iframe]:size-full", full ? "aspect-video min-h-[200px] w-full md:rounded-2xl" : "h-[200px]")} />
            {full && (
              <div className="px-4 pt-5 md:px-0">
                <h2 className="text-xl font-semibold text-pretty md:text-2xl">{current.title}</h2>
                <p className="mt-1 text-muted">{current.channelTitle}</p>
                <div className="mt-5 flex items-center justify-between gap-3">
                  {controls(true)}
                  <a href={watchUrl(current.videoId)} target="_blank" rel="noopener" onClick={() => iframe.player?.pauseVideo()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/45 px-4 text-sm font-medium transition hover:border-primary hover:bg-primary/10">
                    <ExternalLink className="size-4" />Open on YouTube
                  </a>
                </div>
              </div>
            )}
          </div>
          {full && source && (
            <aside className="mx-4 rounded-2xl border border-line bg-surface md:mx-0 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
              <h3 className="sticky top-0 z-10 rounded-t-2xl bg-surface px-4 py-3.5 font-semibold">{sourceName} <span className="font-normal text-muted">{tracks.length} video</span></h3>
              <ol ref={list} className="px-2 pb-2">
                {tracks.map((t, i) => {
                  const on = t.uid === current.uid;
                  return (
                    <li key={t.uid}>
                      <button type="button" aria-current={on || undefined} onClick={() => source.type !== "single" && playFrom(source, t.uid)}
                        className={clsx("flex w-full items-center gap-3 rounded-xl p-2 text-left transition", on ? "bg-primary/20" : "hover:bg-card")}>
                        <span className="w-5 shrink-0 text-center text-sm text-muted tabular-nums">{i + 1}</span>
                        <Thumb src={t.thumbnail} className="w-20 rounded-lg!" />
                        <span className="min-w-0 flex-1">
                          <span className={clsx("line-clamp-2 text-sm font-medium", on && "text-light")}>{t.title}</span>
                          <span className="block truncate text-xs text-muted">{t.channelTitle}</span>
                        </span>
                        <span className="text-xs text-muted tabular-nums">{formatDuration(t.durationSec)}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </aside>
          )}
        </div>
      </section>

      {current && !full && (
        <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-card/95 backdrop-blur-md md:bottom-0 md:left-[76px] xl:left-64" aria-label="Kontrol pemutar" role="region">
          <div className="flex h-[4.5rem] items-center gap-3 px-3 md:px-6">
            <button type="button" aria-label="Buka pemutar" onClick={() => setView("full")} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
              <Thumb src={current.thumbnail} className="w-20 rounded-lg!" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{current.title}</span>
                <span className="block truncate text-xs text-muted">{current.channelTitle}</span>
              </span>
            </button>
            {controls(false)}
            <IconLink label="Open on YouTube" icon={ExternalLink} href={watchUrl(current.videoId)} onClick={() => iframe.player?.pauseVideo()} className="max-md:hidden!" />
            <IconButton label="Tutup pemutar" icon={X} onClick={closePlayer} className="max-sm:-ml-1" />
          </div>
        </div>
      )}
    </>
  );
}
