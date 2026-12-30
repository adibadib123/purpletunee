"use client";
import { ChevronRight, Heart, History, ListMusic, Play, ScanText, Settings } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { MethodIcon } from "@/components/method-icon";
import { SearchPanel, useGoSearch } from "@/components/search-input";
import { Button, Card, Thumb } from "@/components/ui";
import { timeAgo } from "@/lib/youtube";
import { useLibrary } from "@/store/library";
import { playFrom } from "@/store/player";

const MENU = [
  { href: "/queue", label: "My Queue", icon: ListMusic },
  { href: "/playlists", label: "My Playlists", icon: Heart },
  { href: "/history", label: "Search History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Discover() {
  const { hydrated, queue, history } = useLibrary();
  const go = useGoSearch();
  return (
    <div className="space-y-6">
      <section className="relative -mx-4 overflow-x-clip px-4 pb-2 md:mx-0 md:overflow-hidden md:rounded-3xl md:border md:border-line md:bg-surface md:p-10 lg:p-12">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-10 size-64 rounded-full bg-[radial-gradient(circle,#6d28d9aa,transparent_68%)] md:-right-10 md:top-1/2 md:size-[560px] md:-translate-y-1/2" />
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute right-0 top-1/2 hidden w-[400px] -translate-y-1/2 lg:block">
          {[90, 125, 160, 195].map((r) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="#a78bfa" strokeOpacity={0.32 - r / 900} />)}
        </svg>
        <LogoMark className="pointer-events-none absolute right-[92px] top-1/2 hidden w-56 -translate-y-1/2 drop-shadow-[0_12px_40px_#6d28d9] lg:block" />
        <LogoMark orbit={false} className="pointer-events-none absolute right-3 top-3 w-20 drop-shadow-[0_6px_24px_#6d28d9] md:hidden" />
        <div className="relative max-w-xl">
          <h1 className="text-[2.6rem] font-bold leading-[1.05] tracking-tight max-md:max-w-64 md:text-6xl">Find your <span className="text-gradient">music.</span></h1>
          <p className="mt-3 mb-7 text-pretty text-muted max-md:max-w-72 md:text-lg">Search, discover, and organize your favorite YouTube music.</p>
          <SearchPanel />
        </div>
      </section>

      <Link href="/photo" className="group flex items-center gap-4 rounded-2xl border border-dashed border-primary/50 bg-card/60 p-5 transition hover:border-primary hover:bg-card">
        <ScanText className="size-9 shrink-0 text-secondary" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Punya foto daftar lagu?</span>
          <span className="block text-sm text-muted">Baca screenshot playlist, catatan, atau setlist, lalu cari semuanya sekaligus.</span>
        </span>
        <ChevronRight className="size-5 text-light transition group-hover:translate-x-1" />
      </Link>

      <section className="md:hidden">
        <h2 className="mb-3 text-lg font-semibold">Menu Utama</h2>
        <div className="grid grid-cols-2 gap-3">
          {MENU.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition active:bg-card"><Icon className="size-5 shrink-0 text-secondary" />{label}</Link>
          ))}
        </div>
      </section>

      {hydrated && (queue.length > 0 || history.length > 0) && (
        <div className="grid animate-rise items-start gap-6 lg:grid-cols-2">
          {queue.length > 0 && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold"><Link href="/queue" className="hover:text-light">Antrean Anda</Link> <span className="text-base font-normal text-muted">{queue.length} lagu</span></h2>
                <Button variant="primary" icon={Play} onClick={() => playFrom({ type: "queue" })}>Play All</Button>
              </div>
              <ul>
                {queue.slice(0, 4).map((t) => (
                  <li key={t.uid}>
                    <button type="button" onClick={() => playFrom({ type: "queue" }, t.uid)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl p-2 text-left transition hover:bg-card">
                      <Thumb src={t.thumbnail} className="w-20 rounded-lg!" />
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{t.title}</span><span className="block truncate text-xs text-muted">{t.channelTitle}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {history.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-3 flex min-h-11 items-center text-lg font-semibold"><Link href="/history" className="hover:text-light">Pencarian terakhir</Link></h2>
              <ul>
                {history.slice(0, 5).map((h) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => go(h.keyword)} className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 text-left transition hover:bg-card">
                      <MethodIcon method={h.method} /><span className="min-w-0 flex-1 truncate text-sm font-medium">{h.keyword}</span><span className="text-xs text-muted">{timeAgo(h.searchedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
