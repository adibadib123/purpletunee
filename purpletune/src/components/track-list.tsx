"use client";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { ExternalLink, GripVertical, Pause, Play, Trash2 } from "lucide-react";
import { useId } from "react";
import type { Track } from "@/lib/types";
import { watchUrl } from "@/lib/youtube";
import { togglePlay, usePlayer } from "@/store/player";
import { DurationTag } from "./result-row";
import { IconButton, IconLink, Thumb } from "./ui";

interface Props {
  tracks: Track[];
  /** The visible subset while filtering; reordering is off then. */
  visible?: Track[];
  duplicates?: Set<string>;
  selected?: Set<string>;
  onSelect?: (uid: string, on: boolean) => void;
  onPlay: (uid: string) => void;
  onRemove: (track: Track) => void;
  onReorder: (tracks: Track[]) => void;
}

export function TrackList({ tracks, visible = tracks, onReorder, ...rest }: Props) {
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const locked = visible.length !== tracks.length;
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const at = (uid: unknown) => tracks.findIndex((t) => t.uid === uid);
    onReorder(arrayMove(tracks, at(active.id), at(over.id)));
  };
  const number = new Map(tracks.map((t, i) => [t.uid, i + 1]));
  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={visible.map((t) => t.uid)} strategy={verticalListSortingStrategy} disabled={locked}>
        <ol className="space-y-1 max-md:-mx-2">
          {visible.map((t) => <Row key={t.uid} track={t} number={number.get(t.uid)!} locked={locked} {...rest} />)}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function Row({ track, number, locked, duplicates, selected, onSelect, onPlay, onRemove }: Omit<Props, "tracks" | "visible" | "onReorder"> & { track: Track; number: number; locked: boolean }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({ id: track.uid });
  const isCurrent = usePlayer((s) => s.current?.uid === track.uid);
  const isPlaying = usePlayer((s) => s.playing && s.current?.uid === track.uid);
  const checked = selected?.has(track.uid) ?? false;
  const play = () => (isCurrent ? togglePlay() : onPlay(track.uid));
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={clsx("flex items-center gap-2 rounded-2xl p-2 sm:gap-3", isDragging ? "relative z-10 bg-card shadow-[0_16px_40px_-12px_#000]" : checked || isCurrent ? "bg-primary/12" : "hover:bg-surface")}>
      {onSelect && (
        <label className="grid size-10 shrink-0 place-items-center max-sm:-mr-2 max-sm:w-7">
          <input type="checkbox" checked={checked} onChange={(e) => onSelect(track.uid, e.target.checked)} aria-label={`Pilih ${track.title}`} className="size-[18px] accent-primary" />
        </label>
      )}
      <span className="w-6 shrink-0 text-center text-sm text-light tabular-nums max-sm:w-4">{number}</span>
      <button type="button" onClick={play} aria-label={`${isPlaying ? "Jeda" : "Putar"} ${track.title}`} className="group shrink-0 rounded-xl">
        <Thumb src={track.thumbnail} className="w-24 sm:w-32">
          <span className={clsx("absolute inset-0 grid place-items-center bg-black/45 transition", !isCurrent && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>{isPlaying ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}</span>
          <DurationTag video={track} />
        </Thumb>
      </button>
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">{track.title}</h3>
        <p className="truncate text-sm text-muted">{track.channelTitle}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
          <span>ID: <span className="font-mono text-light/80">{track.videoId}</span></span>
          {duplicates?.has(track.uid) && <span className="font-medium text-warn">Duplikat</span>}
          {!track.embeddable && !track.unavailable && <span className="text-warn">Hanya di YouTube</span>}
        </p>
      </div>
      <IconButton label={isPlaying ? "Jeda" : "Play"} icon={isPlaying ? Pause : Play} onClick={play} className="max-md:hidden" />
      <IconLink label="Open on YouTube" icon={ExternalLink} href={watchUrl(track.videoId)} className="max-md:hidden!" />
      <IconButton label="Hapus dari daftar" icon={Trash2} onClick={() => onRemove(track)} className="max-sm:-mx-1 max-sm:w-9" />
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} disabled={locked} aria-label={`Pindahkan ${track.title}`} title={locked ? "Hapus filter untuk mengatur urutan" : "Tarik untuk mengatur urutan"}
        className="grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center text-muted hover:text-ink active:cursor-grabbing disabled:opacity-30"><GripVertical className="size-5" /></button>
    </li>
  );
}
