"use client";
import clsx from "clsx";
import { Check, ExternalLink, Eye, EyeOff, ListPlus, Pause, Play, Plus } from "lucide-react";
import { queueVideos } from "@/lib/actions";
import type { Video } from "@/lib/types";
import { formatDuration, formatViews, timeAgo, watchUrl } from "@/lib/youtube";
import { useLibrary } from "@/store/library";
import { iframe, playVideo, togglePlay, usePlayer } from "@/store/player";
import { useUi } from "@/store/ui";
import { IconButton, IconLink, Thumb } from "./ui";

export function DurationTag({ video }: { video: Video }) {
  const text = video.isLive ? "LIVE" : formatDuration(video.durationSec);
  return text ? <span className={clsx("absolute bottom-1.5 right-1.5 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums", video.isLive ? "bg-pink text-black" : "bg-black/80")}>{text}</span> : null;
}

export function ResultRow({ video, previewing, onPreview }: { video: Video; previewing: boolean; onPreview: (on: boolean) => void }) {
  const inQueue = useLibrary((s) => s.queue.some((t) => t.videoId === video.videoId));
  const isCurrent = usePlayer((s) => s.current?.videoId === video.videoId);
  const isPlaying = usePlayer((s) => s.playing && s.current?.videoId === video.videoId);
  const play = () => {
    onPreview(false);
    if (isCurrent) togglePlay();
    else playVideo(video);
  };
  return (
    <li className={clsx("animate-rise rounded-2xl p-2 transition-colors", isCurrent ? "bg-primary/12" : "hover:bg-surface")}>
      <div className="flex gap-3 sm:gap-4">
        <button type="button" onClick={play} aria-label={`${isPlaying ? "Jeda" : "Putar"} ${video.title}`} className="group self-start rounded-xl">
          <Thumb src={video.thumbnail} className="w-[42vw] max-w-44 sm:w-44">
            <span className={clsx("absolute inset-0 grid place-items-center bg-black/45 transition", isCurrent ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>
              {isPlaying ? <Pause className="size-8 fill-current" /> : <Play className="size-8 fill-current" />}
            </span>
            <DurationTag video={video} />
          </Thumb>
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-x-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-semibold leading-snug text-pretty">{video.title}</h3>
            <p className="mt-1 truncate text-sm text-light">{video.channelTitle}</p>
            <p className="mt-0.5 text-sm text-muted">{[formatViews(video.viewCount), timeAgo(video.publishedAt)].filter(Boolean).join(" · ")}</p>
            {!video.embeddable && <p className="mt-1 text-xs text-warn">Hanya bisa diputar di YouTube</p>}
          </div>
          <div className="-ml-2.5 mt-1 flex items-center lg:ml-0 lg:mt-0">
            <IconButton label={isPlaying ? "Jeda" : "Play"} icon={isPlaying ? Pause : Play} onClick={play} className="max-sm:hidden" />
            {video.embeddable && <IconButton label={previewing ? "Tutup preview" : "Preview"} icon={previewing ? EyeOff : Eye} aria-expanded={previewing} onClick={() => { iframe.player?.pauseVideo(); onPreview(!previewing); }} />}
            <IconLink label="Open on YouTube" icon={ExternalLink} href={watchUrl(video.videoId)} />
            <IconButton label="Tambah ke playlist" icon={ListPlus} onClick={() => useUi.setState({ pickPlaylistFor: [video] })} />
            <button type="button" onClick={() => queueVideos([video])} aria-label={inQueue ? "Sudah di antrean" : "Add to Queue"} title={inQueue ? "Sudah di antrean" : "Add to Queue"}
              className={clsx("ml-1 inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition active:scale-95 lg:px-4", inQueue ? "bg-primary/20 text-light" : "bg-[#7c3aed] text-white hover:bg-primary")}>
              {inQueue ? <Check className="size-[18px]" /> : <Plus className="size-[18px]" />}
              <span className="max-lg:hidden">{inQueue ? "Di antrean" : "Add to Queue"}</span>
            </button>
          </div>
        </div>
      </div>
      {previewing && (
        <div className="animate-rise pt-3">
          <iframe src={`https://www.youtube.com/embed/${video.videoId}?playsinline=1`} title={`Preview ${video.title}`} allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
            className="aspect-video min-h-[200px] w-full max-w-2xl rounded-xl bg-black" />
        </div>
      )}
    </li>
  );
}
