"use client";
import clsx from "clsx";
import { ArrowRight, Camera, ImageUp, Keyboard, Mic, Search, Square, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { SearchMethod } from "@/lib/types";
import { ACCEPTED, addPhotos } from "@/store/photo";
import { useSettings } from "@/store/ui";
import { Button, IconButton, Modal } from "./ui";

export function useGoSearch() {
  const router = useRouter();
  return useCallback((q: string, method: SearchMethod = "text") => {
    const query = q.trim().replace(/\s+/g, " ").slice(0, 200);
    if (query) router.push(`/search?${new URLSearchParams({ q: query, ...(method !== "text" && { via: method }) })}`);
  }, [router]);
}

export function SearchField({ initial = "", size = "md", mic, onSearched }: { initial?: string; size?: "md" | "lg"; mic?: boolean; onSearched?: () => void }) {
  const go = useGoSearch();
  const [value, setValue] = useState(initial);
  const [voice, setVoice] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return input.current?.focus();
    go(value);
    input.current?.blur();
    onSearched?.();
  };
  return (
    <>
      <form role="search" onSubmit={submit}
        className={clsx("flex w-full items-center gap-1 rounded-full border border-line bg-card pl-4 pr-1 transition focus-within:border-primary focus-within:shadow-[0_0_0_3px_#8b5cf633]", size === "lg" ? "h-14" : "h-12")}>
        <Search className="size-5 shrink-0 text-secondary" aria-hidden />
        <input ref={input} type="search" enterKeyHint="search" maxLength={200} value={value} onChange={(e) => setValue(e.target.value)}
          aria-label="Cari judul lagu atau penyanyi" placeholder="Cari judul lagu atau penyanyi..."
          className="min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
        {value && <IconButton label="Hapus teks" icon={X} onClick={() => { setValue(""); input.current?.focus(); }} />}
        {mic && <IconButton label="Cari dengan suara" icon={Mic} onClick={() => setVoice(true)} />}
        <button type="submit" aria-label="Cari" className={clsx("grid shrink-0 place-items-center rounded-full bg-[#7c3aed] text-white transition hover:bg-primary active:scale-95", size === "lg" ? "size-12" : "size-10")}>
          <ArrowRight className="size-5" />
        </button>
      </form>
      {voice && <Modal title="Cari dengan suara" onClose={() => setVoice(false)}><VoicePanel autoStart onDone={() => setVoice(false)} /></Modal>}
    </>
  );
}

// --- Voice -----------------------------------------------------------------

interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const speech = () => (window as unknown as SpeechWindow).SpeechRecognition ?? (window as unknown as SpeechWindow).webkitSpeechRecognition;

const VOICE_ERRORS: Record<string, string> = {
  "not-allowed": "Izin mikrofon ditolak. Aktifkan mikrofon untuk situs ini di pengaturan browser.",
  "service-not-allowed": "Browser ini memblokir pengenalan suara.",
  "no-speech": "Tidak ada suara yang terdengar. Tekan mikrofon lalu coba lagi.",
  "audio-capture": "Mikrofon tidak ditemukan.",
  network: "Pengenalan suara butuh koneksi internet.",
};

export function VoicePanel({ autoStart, onDone }: { autoStart?: boolean; onDone?: () => void }) {
  const go = useGoSearch();
  const supported = useSyncExternalStore(() => () => {}, () => Boolean(speech()), () => true);
  const lang = useSettings((s) => s.voiceLang);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const active = useRef<Recognition | null>(null);

  const start = useCallback(() => {
    const Speech = speech();
    if (!Speech || active.current) return;
    const rec = new Speech();
    let text = "";
    let failed = false;
    Object.assign(rec, { lang, interimResults: true, continuous: false });
    rec.onresult = (e) => {
      text = Array.from(e.results, (r) => r[0].transcript).join(" ").trim();
      setHeard(text);
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      failed = true;
      setError(VOICE_ERRORS[e.error] ?? "Suara tidak dapat dikenali. Coba lagi.");
    };
    rec.onend = () => {
      if (active.current !== rec) return;
      active.current = null;
      setListening(false);
      if (text && !failed) {
        go(text, "voice");
        onDone?.();
      } else if (!failed) setError(VOICE_ERRORS["no-speech"]);
    };
    active.current = rec;
    setHeard("");
    setError("");
    setListening(true);
    rec.start();
  }, [go, lang, onDone]);

  const begin = useRef(autoStart ? start : null);
  useEffect(() => {
    const timer = setTimeout(() => begin.current?.());
    return () => {
      clearTimeout(timer);
      const rec = active.current;
      active.current = null;
      rec?.abort();
    };
  }, []);

  if (!supported)
    return (
      <div className="space-y-3 py-2">
        <p className="text-center text-sm text-muted">Browser ini belum mendukung pencarian suara. Ketik judulnya di sini, atau buka PurpleTune di Chrome, Edge, atau Safari.</p>
        <SearchField onSearched={onDone} />
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-3 py-2 text-center">
      <span className="relative grid size-16 place-items-center">
        {listening && <span className="absolute inset-0 animate-ring rounded-full bg-primary" />}
        <button type="button" onClick={() => (listening ? active.current?.stop() : start())} aria-label={listening ? "Selesai bicara" : "Mulai bicara"}
          className="btn-gradient relative grid size-16 place-items-center rounded-full text-white">
          {listening ? <Square className="size-5 fill-current" /> : <Mic className="size-6" />}
        </button>
      </span>
      <p aria-live="polite" className={clsx("min-h-6 text-balance", heard ? "text-lg font-medium" : "text-sm text-muted", error && "text-sm! text-[#f9a8d4]!")}>
        {error || heard || (listening ? "Mendengarkan... sebutkan judul lagu" : "Tekan mikrofon, lalu sebutkan judul lagu atau penyanyi")}
      </p>
    </div>
  );
}

// --- Photo -----------------------------------------------------------------

export function Dropzone({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = (files: FileList | null) => {
    if (files?.length && addPhotos(files)) router.push("/photo");
  };
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
      className={clsx("flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-5 text-center transition", compact ? "py-5" : "py-9", over ? "border-primary bg-primary/15" : "border-primary/40 bg-card/50")}>
      <ImageUp className="size-8 text-secondary" aria-hidden />
      <div>
        <p className="font-semibold">{over ? "Lepaskan untuk mengunggah" : "Upload Foto Daftar Lagu"}</p>
        <p className="text-sm text-muted">Baca banyak judul sekaligus. JPG, PNG, atau WEBP.</p>
      </div>
      <Button icon={Camera} onClick={() => input.current?.click()}>Pilih foto</Button>
      <input ref={input} type="file" multiple hidden accept={ACCEPTED.join(",")} aria-label="Pilih foto daftar lagu" onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

const TABS = [
  { id: "text", label: "Text", icon: Keyboard },
  { id: "voice", label: "Voice", icon: Mic },
  { id: "photo", label: "Photo", icon: Camera },
] as const;

export function SearchPanel() {
  const [tab, setTab] = useState<SearchMethod>("text");
  const at = TABS.findIndex((t) => t.id === tab);
  return (
    <div>
      <div role="tablist" aria-label="Metode pencarian" className="relative grid grid-cols-3 rounded-full border border-line bg-surface">
        <span aria-hidden className="btn-gradient absolute inset-y-0 left-0 w-1/3 rounded-full transition-transform! duration-300! ease-out" style={{ transform: `translateX(${at * 100}%)` }} />
        {TABS.map(({ id, label, icon: Icon }, i) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="search-panel" tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              const to = TABS[(i + step + 3) % 3].id;
              setTab(to);
              document.getElementById(`tab-${to}`)?.focus();
            }}
            className="relative flex h-12 items-center justify-center gap-2 rounded-full font-medium">
            <Icon className="size-[18px]" />{label}
          </button>
        ))}
      </div>
      <div id="search-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab} className="animate-rise pt-4">
        {tab === "text" && <SearchField size="lg" />}
        {tab === "voice" && <VoicePanel />}
        {tab === "photo" && <Dropzone compact />}
      </div>
    </div>
  );
}
