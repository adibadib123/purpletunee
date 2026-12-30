"use client";
import clsx from "clsx";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ErrorState } from "@/components/error-state";
import { ResultRow } from "@/components/result-row";
import { SearchField, SearchPanel } from "@/components/search-input";
import { Button, EmptyState, PageTitle, RowSkeletons } from "@/components/ui";
import type { SearchMethod, Video } from "@/lib/types";
import { useLibrary } from "@/store/library";
import { loadMore, runSearch, useSearch } from "@/store/search";
import { toast } from "@/store/ui";

// These narrow the results already on screen, so they cost no API quota.
const KINDS: { label: string; test: (v: Video) => boolean }[] = [
  { label: "All", test: () => true },
  { label: "Official", test: (v) => /\bofficial\b|\bresmi\b/i.test(v.title) || / - Topic$|VEVO$/.test(v.channelTitle) },
  { label: "Live", test: (v) => /\blive\b|konser|concert/i.test(v.title) },
  { label: "Lirik", test: (v) => /lyric|lirik/i.test(v.title) },
  { label: "Cover", test: (v) => /\bcover/i.test(v.title) },
  { label: "Karaoke", test: (v) => /karaoke|instrumental/i.test(v.title) },
];
const LENGTHS: { label: string; test: (sec: number) => boolean }[] = [
  { label: "Semua durasi", test: () => true },
  { label: "Di bawah 4 menit", test: (s) => s < 240 },
  { label: "4–20 menit", test: (s) => s >= 240 && s <= 1200 },
  { label: "Di atas 20 menit", test: (s) => s > 1200 },
];

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={clsx("h-10 shrink-0 rounded-full px-4 text-sm font-medium transition", on ? "bg-[#7c3aed] text-white" : "bg-card text-light hover:bg-line")}>{children}</button>
);

export function SearchView() {
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const via = params.get("via");
  const method: SearchMethod = via === "voice" || via === "photo" ? via : "text";
  const hydrated = useLibrary((s) => s.hydrated);

  useEffect(() => {
    if (q && hydrated) void runSearch(q, method);
  }, [q, method, hydrated]);

  if (!q)
    return (
      <div className="mx-auto max-w-2xl">
        <PageTitle title="Search Music" sub="Judul lagu, penyanyi, atau keduanya. Semua hasil langsung dari YouTube." />
        <SearchPanel />
      </div>
    );
  return <Results key={q} q={q} method={method} />;
}

function Results({ q, method }: { q: string; method: SearchMethod }) {
  const result = useSearch((s) => s.byQuery[q]);
  const [kind, setKind] = useState(0);
  const [length, setLength] = useState(0);
  const [showLength, setShowLength] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const videos = useMemo(
    () => (result?.videos ?? []).filter((v) => KINDS[kind].test(v) && (length === 0 || (v.durationSec !== null && LENGTHS[length].test(v.durationSec)))),
    [result?.videos, kind, length],
  );
  const total = result?.videos.length ?? 0;

  return (
    <>
      <div className="mb-5 md:hidden"><SearchField initial={q} mic /></div>
      <h1 className="mb-4 text-xl font-semibold max-md:sr-only md:text-2xl">Hasil YouTube untuk <span className="text-gradient">{q}</span></h1>
      {(!result || result.status === "loading") && <RowSkeletons count={6} />}
      {result?.status === "error" && <ErrorState code={result.error!.code} message={result.error!.message} onRetry={() => runSearch(q, method)} />}
      {result?.status === "done" && total === 0 && <EmptyState icon={SearchX} title="Tidak ada video yang cocok" body="Periksa ejaannya, atau tambahkan nama penyanyi supaya lebih spesifik." />}
      {result?.status === "done" && total > 0 && (
        <>
          <div className="-mx-4 mb-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
            {KINDS.map((k, i) => <Chip key={k.label} on={kind === i} onClick={() => setKind(i)}>{k.label}</Chip>)}
            <button type="button" aria-label="Filter durasi" title="Filter durasi" aria-expanded={showLength} onClick={() => setShowLength(!showLength)}
              className={clsx("grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-card", length ? "text-secondary" : "text-light")}><SlidersHorizontal className="size-5" /></button>
          </div>
          {showLength && <div className="mb-3 flex animate-rise flex-wrap gap-2">{LENGTHS.map((l, i) => <Chip key={l.label} on={length === i} onClick={() => setLength(i)}>{l.label}</Chip>)}</div>}
          {videos.length === 0
            ? <EmptyState icon={SlidersHorizontal} title="Filter ini kosong" body={`Tidak ada yang cocok di antara ${total} hasil yang sudah dimuat.`}><Button onClick={() => { setKind(0); setLength(0); }}>Hapus filter</Button></EmptyState>
            : <ul className="space-y-1 max-md:-mx-2">{videos.map((v) => <ResultRow key={v.videoId} video={v} previewing={preview === v.videoId} onPreview={(on) => setPreview(on ? v.videoId : null)} />)}</ul>}
          {result.nextPageToken && (
            <div className="mt-6 text-center">
              <Button busy={result.loadingMore} onClick={async () => { const e = await loadMore(q); if (e) toast("error", e.message); }}>Muat hasil lainnya</Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
