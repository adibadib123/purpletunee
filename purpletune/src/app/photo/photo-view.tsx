"use client";
import clsx from "clsx";
import { ArrowLeftRight, Check, CheckCheck, ChevronDown, CircleAlert, CircleCheck, CircleX, ListPlus, LoaderCircle, Play, Plus, RotateCcw, Search, Square, Trash2, X } from "lucide-react";
import { useState } from "react";
import { DurationTag } from "@/components/result-row";
import { Dropzone } from "@/components/search-input";
import { Button, Card, IconButton, PageTitle, Thumb } from "@/components/ui";
import { queueVideos } from "@/lib/actions";
import { playVideo } from "@/store/player";
import { addSong, confirmAll, editSong, patchSong, pendingSongs, removePhoto, removeSong, resetPhoto, retryPhoto, searchSongs, stopSearch, usePhoto, type DetectedSong, type Photo } from "@/store/photo";
import { confirmAction } from "@/store/ui";

const chosenVideo = (s: DetectedSong) => s.results[s.chosen];

export function PhotoView() {
  const { photos, songs, merged, reading, searching, total, processed, stopReason } = usePhoto();
  const [only, setOnly] = useState<"found" | "check" | "missing" | null>(null);

  const count = (st: DetectedSong["status"]) => songs.filter((s) => s.status === st).length;
  const found = count("found"), check = count("check"), missing = count("missing");
  const pending = pendingSongs(songs);
  const unsure = songs.filter((s) => !s.confirmed && s.status === "idle").length;
  const ready = songs.filter((s) => s.status === "found" && s.confirmed);
  const searched = found + check + missing > 0;
  const shown = only ? songs.filter((s) => s.status === only) : songs;

  const reset = async () => {
    if (await confirmAction({ title: "Mulai dari awal?", body: "Semua foto dan hasil deteksi di halaman ini akan dihapus. Antrean Anda tidak berubah.", confirmLabel: "Mulai dari awal" })) {
      resetPhoto();
      setOnly(null);
    }
  };

  return (
    <>
      <PageTitle title="Photo Recognition" sub="Unggah foto daftar lagu, periksa judulnya, lalu cari semuanya di YouTube.">
        {(photos.length > 0 || songs.length > 0) && <Button variant="ghost" icon={RotateCcw} onClick={reset}>Mulai dari awal</Button>}
      </PageTitle>

      <div className={clsx("grid gap-4", photos.length > 0 && "lg:grid-cols-[320px_minmax(0,1fr)]")}>
        <Dropzone compact={photos.length > 0} />
        {photos.length > 0 && <ul className="flex gap-3 overflow-x-auto pb-1">{photos.map((p) => <PhotoCard key={p.id} photo={p} />)}</ul>}
      </div>

      {!photos.length && !songs.length && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-lg text-sm text-muted">Bisa berupa screenshot playlist, catatan di kertas, atau setlist konser. Foto yang lurus, terang, dan tajam terbaca paling baik.</p>
          <Button variant="ghost" icon={Plus} onClick={addSong}>Tulis daftar manual</Button>
        </div>
      )}
      {photos.length > 0 && !reading && !songs.length && (
        <p className="mt-6 rounded-xl border border-warn/30 bg-warn/8 p-4 text-sm">Tidak ada judul lagu yang terbaca. Coba foto yang lebih tajam atau potong bagian daftarnya saja, atau <button type="button" onClick={addSong} className="font-semibold text-light underline underline-offset-4">tulis judulnya manual</button>.</p>
      )}

      {songs.length > 0 && (
        <section className="mt-8 animate-rise">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div>
              <h2 className="text-xl font-semibold">{songs.length} judul lagu {photos.length > 0 && <span className="text-base font-normal text-muted">dari {photos.length} foto</span>}</h2>
              <p className="text-sm text-muted">
                {unsure ? `${unsure} judul kurang jelas. Perbaiki atau centang agar ikut dicari.` : "Periksa ejaannya sebelum mencari."}
                {merged > 0 && ` ${merged} duplikat digabung.`}
              </p>
            </div>
            <div className="flex flex-wrap">
              <Button variant="ghost" icon={Plus} onClick={addSong}>Tambah judul</Button>
              {unsure > 0 && <Button variant="ghost" icon={CheckCheck} onClick={() => confirmAll(true)}>Konfirmasi semua</Button>}
            </div>
          </div>

          {searched && (
            <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
              {([["found", found, "Lagu ditemukan", CircleCheck, "text-ok"], ["check", check, "Perlu diperiksa", CircleAlert, "text-warn"], ["missing", missing, "Tidak ditemukan", CircleX, "text-pink"]] as const).map(([key, n, label, Icon, color]) => (
                <button key={key} type="button" aria-pressed={only === key} onClick={() => setOnly(only === key ? null : key)}
                  className={clsx("flex items-center gap-3 rounded-xl border p-3 text-left transition max-sm:flex-col max-sm:items-start max-sm:gap-1 sm:px-4", only === key ? "border-primary bg-primary/12" : "border-line bg-surface hover:border-primary/50")}>
                  <Icon className={clsx("size-5 shrink-0", color)} /><span><span className="block text-xl font-semibold leading-tight tabular-nums">{n}</span><span className="block text-xs text-muted sm:text-sm">{label}</span></span>
                </button>
              ))}
            </div>
          )}

          {stopReason && <p role="alert" className="mb-4 rounded-xl border border-pink/40 bg-pink/10 p-4 text-sm">Pencarian dijeda. {stopReason} Judul yang belum dicari tetap tersimpan selama halaman ini terbuka.</p>}

          <Card className="divide-y divide-line">
            {shown.map((s) => <SongRow key={s.id} song={s} locked={searching} />)}
            {!shown.length && <p className="p-6 text-center text-sm text-muted">Tidak ada lagu di kelompok ini. <button type="button" className="font-semibold text-light" onClick={() => setOnly(null)}>Tampilkan semua</button></p>}
          </Card>

          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 mt-4 rounded-2xl border border-primary/40 bg-card/95 p-3 shadow-[0_16px_50px_-14px_#000] backdrop-blur-md md:bottom-4 sm:p-4">
            {searching ? (
              <div className="flex items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p aria-live="polite" className="mb-2 text-sm font-medium">{processed}/{total} lagu berhasil diproses</p>
                  <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={processed} aria-label="Kemajuan pencarian" className="h-2 overflow-hidden rounded-full bg-line"><div className="brand-gradient h-full rounded-full transition-[width] duration-500" style={{ width: `${(processed / total) * 100}%` }} /></div>
                </div>
                <Button icon={Square} onClick={stopSearch}>Hentikan</Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-sm text-muted max-sm:w-full">{pending.length ? `Memakai hingga ${pending.length} dari kuota 100 pencarian YouTube per hari.` : searched ? "Semua judul yang dikonfirmasi sudah dicari." : "Konfirmasi minimal satu judul."}</p>
                {ready.length > 0 && <Button variant={pending.length ? "outline" : "primary"} icon={ListPlus} className="max-sm:flex-1" onClick={() => queueVideos(ready.map(chosenVideo))}>Tambahkan {ready.length} ke antrean</Button>}
                {(pending.length > 0 || !searched) && <Button variant="primary" icon={Search} className="max-sm:flex-1" disabled={!pending.length || reading} onClick={() => searchSongs()}>{searched ? `Cari ${pending.length} lagi` : `Cari Semua Lagu (${pending.length})`}</Button>}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function PhotoCard({ photo }: { photo: Photo }) {
  const pct = Math.round(photo.progress * 100);
  return (
    <li className="relative w-36 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface">
      <img src={photo.url} alt={photo.file.name} className="h-32 w-full object-cover" />
      <button type="button" aria-label={`Hapus foto ${photo.file.name}`} onClick={() => removePhoto(photo.id)} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-black/75 transition hover:bg-black"><X className="size-4" /></button>
      <div className="p-2.5 text-xs">
        <p className="truncate font-medium">{photo.file.name}</p>
        {photo.status === "waiting" && <p className="text-muted">Menunggu giliran</p>}
        {photo.status === "reading" && <><p className="text-light">Membaca {pct}%</p><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line"><div className="brand-gradient h-full transition-[width]" style={{ width: `${pct}%` }} /></div></>}
        {photo.status === "done" && <p className={photo.songCount ? "text-light" : "text-warn"}>{photo.songCount ? `${photo.songCount} judul terbaca` : "Tidak ada judul"}</p>}
        {photo.status === "error" && <button type="button" onClick={() => retryPhoto(photo.id)} className="font-medium text-[#f9a8d4] underline underline-offset-2">Gagal dibaca. Coba lagi</button>}
      </div>
    </li>
  );
}

const field = "min-h-10 w-full rounded-lg border border-transparent bg-transparent px-2 transition hover:border-line focus:border-primary focus:bg-card focus:outline-none disabled:hover:border-transparent placeholder:text-muted/80";

function SongRow({ song, locked }: { song: DetectedSong; locked: boolean }) {
  const [open, setOpen] = useState(false);
  const video = chosenVideo(song);
  const badge = {
    idle: song.confirmed ? null : ["Perlu diperiksa", "text-warn"], searching: ["Mencari...", "text-light"], found: ["Ditemukan", "text-ok"],
    check: ["Perlu diperiksa", "text-warn"], missing: ["Tidak ditemukan", "text-[#f9a8d4]"], error: ["Gagal dicari", "text-[#f9a8d4]"],
  }[song.status];
  return (
    <div className="p-2.5 sm:px-4">
      <div className="flex items-center gap-1 sm:gap-2">
        <label className="grid size-10 shrink-0 place-items-center">
          <input type="checkbox" className="size-[18px] accent-primary" checked={song.confirmed} disabled={locked} onChange={(e) => patchSong(song.id, { confirmed: e.target.checked })} aria-label={`Konfirmasi judul ${song.title}`} />
        </label>
        <div className="grid min-w-0 flex-1 sm:grid-cols-[3fr_2fr] sm:gap-2">
          <input value={song.title} disabled={locked} autoFocus={!song.title} maxLength={120} onChange={(e) => editSong(song.id, { title: e.target.value })} aria-label="Judul lagu" placeholder="Judul lagu" className={`${field} font-medium`} />
          <input value={song.artist} disabled={locked} maxLength={80} onChange={(e) => editSong(song.id, { artist: e.target.value })} aria-label="Penyanyi" placeholder="Penyanyi (opsional)" className={`${field} text-sm text-light`} />
        </div>
        {badge && <span className={clsx("flex shrink-0 items-center gap-1.5 text-xs font-medium max-sm:hidden", badge[1])}>{song.status === "searching" && <LoaderCircle className="size-3.5 animate-spin" />}{badge[0]}</span>}
        <IconButton label="Tukar judul dan penyanyi" icon={ArrowLeftRight} disabled={locked || !song.artist} onClick={() => editSong(song.id, { title: song.artist, artist: song.title })} className="max-sm:hidden" />
        <IconButton label="Cari judul ini" icon={Search} disabled={locked || !song.title.trim()} onClick={() => { patchSong(song.id, { confirmed: true }); void searchSongs([song.id]); }} className="max-sm:w-8" />
        <IconButton label="Hapus judul" icon={Trash2} disabled={locked} onClick={() => removeSong(song.id)} className="max-sm:w-8" />
      </div>
      {badge && <p className={clsx("pl-12 text-xs font-medium sm:hidden", badge[1])}>{badge[0]}</p>}
      {song.status === "missing" && <p className="pl-14 text-sm text-muted">YouTube tidak menemukan video untuk judul ini. Perbaiki ejaannya lalu cari lagi.</p>}

      {video && (
        <div className="mt-1 animate-rise sm:pl-12">
          <div className="flex items-center gap-3 rounded-xl bg-card/70 p-2">
            <button type="button" aria-label={`Putar ${video.title}`} onClick={() => playVideo(video)} className="group rounded-lg">
              <Thumb src={video.thumbnail} className="w-28 rounded-lg!"><span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Play className="size-6 fill-current" /></span><DurationTag video={video} /></Thumb>
            </button>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium">{video.title}</p><p className="truncate text-xs text-muted">{video.channelTitle}</p>
              <div className="-ml-2 flex flex-wrap">
                {song.results.length > 1 && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-secondary hover:text-ink">Ganti video <ChevronDown className={clsx("size-3.5 transition", open && "rotate-180")} /></button>}
                {song.status === "check" && <button type="button" onClick={() => patchSong(song.id, { status: "found", confirmed: true })} className="flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-warn hover:text-ink"><Check className="size-3.5" />Ini benar</button>}
              </div>
            </div>
            <IconButton solid label="Add to Queue" icon={Plus} onClick={() => queueVideos([video])} />
          </div>
          {open && (
            <ul className="mt-1 animate-rise">
              {song.results.map((v, i) => (
                <li key={v.videoId}>
                  <button type="button" aria-pressed={i === song.chosen} onClick={() => { patchSong(song.id, { chosen: i, status: "found", confirmed: true }); setOpen(false); }}
                    className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-card">
                    <Thumb src={v.thumbnail} className="w-20 rounded-lg!"><DurationTag video={v} /></Thumb>
                    <span className="min-w-0 flex-1"><span className="line-clamp-1 text-sm">{v.title}</span><span className="block truncate text-xs text-muted">{v.channelTitle}</span></span>
                    {i === song.chosen && <Check className="size-4 text-secondary" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
