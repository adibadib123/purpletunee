"use client";
import { CopyCheck, Copy, Download, ExternalLink, FileUp, ListMusic, ListPlus, Play, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { exportItems, ImportDialog, LinksDialog, Menu } from "@/components/list-tools";
import { TrackList } from "@/components/track-list";
import { Button, EmptyState, inputClass, LinkButton, PageTitle, RowSkeletons } from "@/components/ui";
import { copyLinks, queueVideos } from "@/lib/actions";
import { normalize } from "@/lib/song-parser";
import type { Track } from "@/lib/types";
import { findDuplicates } from "@/lib/youtube";
import { useLibrary } from "@/store/library";
import { playFrom } from "@/store/player";
import { confirmAction, toast, useUi } from "@/store/ui";

export function QueueView() {
  const { hydrated, queue, setQueue, removeFromQueue, removeQueueDuplicates } = useLibrary();
  const [picked, setPicked] = useState(new Set<string>());
  const [filter, setFilter] = useState("");
  const [links, setLinks] = useState(false);
  const [importing, setImporting] = useState(false);

  const visible = useMemo(() => {
    const words = normalize(filter).split(" ").filter(Boolean);
    return words.length ? queue.filter((t) => { const hay = `${normalize(`${t.title} ${t.channelTitle}`)} ${t.videoId.toLowerCase()}`; return words.every((w) => hay.includes(w)); }) : queue;
  }, [queue, filter]);
  const duplicates = useMemo(() => new Set(findDuplicates(queue).map((t) => t.uid)), [queue]);
  const selected = queue.filter((t) => picked.has(t.uid));
  const allPicked = visible.length > 0 && visible.every((t) => picked.has(t.uid));

  const remove = (tracks: Track[]) => {
    const before = queue;
    removeFromQueue(tracks.map((t) => t.uid));
    setPicked(new Set());
    toast("info", tracks.length === 1 ? "Dihapus dari antrean." : `${tracks.length} video dihapus dari antrean.`, { label: "Urungkan", run: () => setQueue(before) });
  };
  const clear = async () => {
    if (await confirmAction({ title: "Kosongkan antrean?", body: `Semua ${queue.length} lagu akan dihapus dari antrean. Playlist Anda tidak berubah.`, confirmLabel: "Kosongkan antrean" })) {
      setQueue([]);
      setPicked(new Set());
      toast("success", "Antrean dikosongkan.");
    }
  };
  const importDialog = importing && <ImportDialog askName={false} onClose={() => setImporting(false)} onImport={queueVideos} />;

  if (!hydrated) return <><PageTitle title="My Queue" /><RowSkeletons /></>;
  if (!queue.length)
    return (
      <>
        <PageTitle title="My Queue" />
        <EmptyState icon={ListMusic} title="Antrean masih kosong" body="Cari lagu lalu tekan Add to Queue. Lagu-lagunya terkumpul di sini dan bisa diputar berurutan.">
          <LinkButton href="/search" primary>Cari musik</LinkButton><LinkButton href="/photo">Upload foto</LinkButton>
          <Button icon={FileUp} onClick={() => setImporting(true)}>Impor link</Button>
        </EmptyState>
        {importDialog}
      </>
    );
  return (
    <>
      <PageTitle title="My Queue" sub={<><strong className="font-semibold text-light">{queue.length} Songs in Queue</strong> · Putar semua lagu atau atur urutannya</>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" icon={Play} onClick={() => playFrom({ type: "queue" })} className="max-sm:flex-1">Play All</Button>
        <Button icon={ExternalLink} onClick={() => setLinks(true)} className="max-sm:flex-1">Open All on YouTube</Button>
        <Button icon={Copy} onClick={() => copyLinks(queue)}>Copy All Links</Button>
        <Menu label="Export playlist" text="Export" icon={Download} items={exportItems("purpletune-queue", queue)} />
        <Menu label="Lainnya" items={[
          { label: "Simpan sebagai playlist", icon: ListPlus, run: () => useUi.setState({ pickPlaylistFor: queue }) },
          { label: "Impor link", icon: FileUp, run: () => setImporting(true) },
          { label: "Clear Queue", icon: Trash2, run: clear, danger: true },
        ]} />
      </div>

      {duplicates.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn/30 bg-warn/8 py-2 pl-4 pr-2 text-sm">
          <p>{duplicates.size} video muncul lebih dari sekali.</p>
          <Button variant="ghost" icon={CopyCheck} onClick={() => { removeQueueDuplicates(); toast("success", `${duplicates.size} duplikat dihapus.`); }}>Hapus duplikat</Button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-h-11 items-center gap-3 pl-3 text-sm max-sm:pl-0">
          <input type="checkbox" className="size-[18px] accent-primary" checked={allPicked}
            ref={(el) => { if (el) el.indeterminate = !allPicked && selected.length > 0; }}
            onChange={() => setPicked(allPicked ? new Set() : new Set(visible.map((t) => t.uid)))} />
          {selected.length ? `${selected.length} dipilih` : "Select All"}
        </label>
        {selected.length > 0 && (
          <div className="flex animate-rise flex-wrap items-center">
            <Button variant="ghost" icon={Copy} onClick={() => copyLinks(selected)}>Salin link</Button>
            <Button variant="ghost" icon={ListPlus} onClick={() => useUi.setState({ pickPlaylistFor: selected })}>Ke playlist</Button>
            <Button variant="ghost" icon={Trash2} className="text-[#f9a8d4]!" onClick={() => remove(selected)}>Hapus</Button>
          </div>
        )}
        <label className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Cari di antrean" aria-label="Cari di antrean" className={`${inputClass} pl-10!`} />
        </label>
      </div>

      {visible.length
        ? <TrackList tracks={queue} visible={visible} duplicates={duplicates} selected={picked}
            onSelect={(uid, on) => setPicked((s) => { const n = new Set(s); if (on) n.add(uid); else n.delete(uid); return n; })}
            onPlay={(uid) => playFrom({ type: "queue" }, uid)} onRemove={(t) => remove([t])} onReorder={setQueue} />
        : <EmptyState icon={Search} title="Tidak ada di antrean" body={`Tidak ada lagu yang cocok dengan "${filter}".`}><Button onClick={() => setFilter("")}>Tampilkan semua</Button></EmptyState>}
      {links && <LinksDialog tracks={queue} onClose={() => setLinks(false)} />}
      {importDialog}
    </>
  );
}
