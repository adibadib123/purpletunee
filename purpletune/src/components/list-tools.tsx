"use client";
import clsx from "clsx";
import { Check, Copy, Ellipsis, ExternalLink, FileJson, FileSpreadsheet, FileUp, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyLinks, download, fileSlug } from "@/lib/actions";
import { ApiError, fetchVideos } from "@/lib/api-client";
import type { Track, Video } from "@/lib/types";
import { extractVideoIds, toCsv, toJson, watchUrl } from "@/lib/youtube";
import { iframe } from "@/store/player";
import { Button, inputClass, Modal } from "./ui";

export interface MenuItem { label: string; icon: LucideIcon; run: () => void; danger?: boolean }

export function Menu({ label, items, icon: Icon = Ellipsis, text }: { label: string; items: MenuItem[]; icon?: LucideIcon; text?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    const all = [...root.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    } else if (e.key === "Escape") {
      setOpen(false);
      root.current!.querySelector("button")?.focus();
    }
  };
  return (
    <div ref={root} className="relative" onKeyDown={open ? onKey : undefined}>
      <Button aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} icon={Icon} onClick={() => setOpen(!open)} className={text ? "" : "px-3.5!"}>{text}</Button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-2 w-60 animate-rise rounded-xl border border-line bg-card p-1.5 shadow-[0_18px_50px_-12px_#000]">
          {items.map(({ label, icon: Icon, run, danger }) => (
            <button key={label} role="menuitem" type="button" onClick={() => { setOpen(false); run(); }}
              className={clsx("flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition hover:bg-line focus:bg-line focus:outline-none", danger && "text-[#f9a8d4]")}>
              <Icon className="size-4 shrink-0" />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const exportItems = (name: string, tracks: Track[]): MenuItem[] => [
  { label: "Export CSV", icon: FileSpreadsheet, run: () => download(`${fileSlug(name)}.csv`, toCsv(tracks), "text/csv") },
  { label: "Export JSON", icon: FileJson, run: () => download(`${fileSlug(name)}.json`, toJson(name, tracks), "application/json") },
];

export function LinksDialog({ tracks, onClose }: { tracks: Track[]; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(new Set<string>());
  return (
    <Modal wide title="Open All on YouTube" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Setiap link membuka video aslinya di tab baru.</p>
      <ol className="-mx-2 max-h-[50dvh] overflow-y-auto">
        {tracks.map((t, i) => (
          <li key={t.uid}>
            <a href={watchUrl(t.videoId)} target="_blank" rel="noopener" onClick={() => { iframe.player?.pauseVideo(); setOpened(new Set(opened).add(t.uid)); }}
              className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-card">
              <span className="w-6 text-center text-sm text-muted tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{t.title}</span><span className="block truncate text-xs text-secondary">{watchUrl(t.videoId)}</span></span>
              {opened.has(t.uid) ? <Check className="size-4 text-secondary" aria-label="Sudah dibuka" /> : <ExternalLink className="size-4 text-muted" />}
            </a>
          </li>
        ))}
      </ol>
      <Button className="mt-4 w-full" icon={copied ? Check : Copy} onClick={async () => setCopied(await copyLinks(tracks))}>{copied ? "Semua link tersalin" : "Copy All Links"}</Button>
    </Modal>
  );
}

/** Reads links from pasted text or a CSV/JSON/TXT file and looks up the real videos. */
export function ImportDialog({ askName, onClose, onImport }: { askName: boolean; onClose: () => void; onImport: (videos: Video[], name: string) => void }) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const ids = extractVideoIds(text);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const videos = await fetchVideos(ids);
      if (!videos.length) return setError("Tidak satu pun video dari link ini masih tersedia di YouTube.");
      onImport(videos, name.trim() || "Playlist impor");
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impor gagal. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal wide title="Impor link YouTube" onClose={onClose}>
      <div className="space-y-3">
        {askName && <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Nama playlist" aria-label="Nama playlist" className={inputClass} />}
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} aria-label="Link YouTube" placeholder={"Tempel link di sini, satu atau banyak\nhttps://www.youtube.com/watch?v=..."} className={`${inputClass} resize-y py-3 font-mono text-xs!`} />
        <input ref={file} type="file" hidden accept=".csv,.json,.txt" aria-label="Pilih file" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) {
            setText(await f.text());
            setName((n) => n || f.name.replace(/\.\w+$/, ""));
          }
        }} />
        {error && <p role="alert" className="text-sm text-[#f9a8d4]">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <Button icon={FileUp} onClick={() => file.current?.click()}>Pilih file CSV/JSON</Button>
          <Button variant="primary" busy={busy} disabled={!ids.length} onClick={run}>{ids.length ? `Impor ${ids.length} video` : "Impor"}</Button>
        </div>
      </div>
    </Modal>
  );
}
