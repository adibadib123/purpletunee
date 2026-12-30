"use client";
import clsx from "clsx";
import { ChevronLeft, Compass, Heart, History, House, ListMusic, ScanText, Search, Settings, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { fetchVideos } from "@/lib/api-client";
import { supabase } from "@/lib/supabase";
import { startAccount, syncNow, useAccount } from "@/store/account";
import { useLibrary } from "@/store/library";
import { usePlayer } from "@/store/player";
import { useSearch } from "@/store/search";
import { useSettings, useUi } from "@/store/ui";
import { LogoMark, Wordmark } from "./logo";
import { Overlays } from "./overlays";
import { PlayerDock } from "./player-dock";
import { SearchField } from "./search-input";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/search", label: "Search Music", icon: Search },
  { href: "/photo", label: "Photo Recognition", icon: ScanText },
  { href: "/queue", label: "My Queue", icon: ListMusic },
  { href: "/playlists", label: "My Playlists", icon: Heart },
  { href: "/history", label: "Search History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];
const TABS = [
  { href: "/", label: "Home", icon: House },
  { href: "/search", label: "Search", icon: Search },
  { href: "/queue", label: "Queue", icon: ListMusic },
  { href: "/playlists", label: "Playlist", icon: Heart },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** YouTube metadata may be kept for at most 30 days, so anything older than a week is read again. */
const STALE = 7 * 86400_000;
async function refreshStale() {
  const { queue, playlists, refreshMetadata } = useLibrary.getState();
  const ids = [...new Set([...queue, ...playlists.flatMap((p) => p.items)].filter((t) => Date.now() - t.fetchedAt > STALE).map((t) => t.videoId))];
  if (!ids.length) return;
  const fresh = new Map((await fetchVideos(ids)).map((v) => [v.videoId, v]));
  refreshMetadata(new Map(ids.map((id) => [id, fresh.get(id) ?? null])));
}

function ProfileButton() {
  const user = useAccount((s) => s.user);
  const className = "grid size-11 shrink-0 place-items-center rounded-full border border-primary/50 bg-card font-semibold text-light transition hover:border-primary hover:text-ink";
  if (supabase && !user) return <button type="button" aria-label="Masuk ke akun" title="Masuk" className={className} onClick={() => useUi.setState({ authOpen: true })}><User className="size-5" /></button>;
  return <Link href="/settings" aria-label="Akun dan pengaturan" title={user?.email ?? "Mode lokal"} className={className}>{user ? user.email[0]?.toUpperCase() : <User className="size-5" />}</Link>;
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const queueCount = useLibrary((s) => s.queue.length);
  const hasPlayer = usePlayer((s) => s.current !== null);
  const lastQuery = useSearch((s) => s.lastQuery);
  const isOn = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  useEffect(() => {
    const stop = startAccount();
    void Promise.all([useLibrary.persist.rehydrate(), useSettings.persist.rehydrate()]).then(() => {
      void syncNow();
      refreshStale().catch(() => {}); // tried again on the next visit
    });
    return stop;
  }, []);

  const badge = queueCount > 0 && <span className="ml-auto rounded-full bg-primary/25 px-2 text-xs font-semibold leading-5 text-light tabular-nums md:max-xl:absolute md:max-xl:right-0 md:max-xl:top-0 md:max-xl:px-1.5">{queueCount}</span>;

  return (
    <div className="min-h-dvh md:pl-[76px] xl:pl-64">
      <a href="#main" className="sr-only z-60 rounded-lg bg-card p-3 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Langsung ke konten</a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col border-r border-line bg-surface md:flex xl:w-64">
        <Link href="/" aria-label="PurpleTune" className="flex h-20 items-center gap-2.5 px-4 xl:px-5">
          <LogoMark className="h-9 w-11 shrink-0" />
          <Wordmark className="hidden text-[22px] xl:block" />
        </Link>
        <nav aria-label="Menu utama" className="flex flex-col gap-1 px-3 pt-2">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href === "/search" && lastQuery ? `/search?q=${encodeURIComponent(lastQuery)}` : href} title={label} aria-current={isOn(href) ? "page" : undefined}
              className={clsx("relative flex h-12 items-center gap-3 rounded-xl px-3.5 font-medium transition max-xl:justify-center", isOn(href) ? "bg-primary/20 text-ink" : "text-muted hover:bg-card hover:text-ink")}>
              <Icon className={clsx("size-5 shrink-0", isOn(href) && "text-secondary")} />
              <span className="max-xl:sr-only">{label}</span>
              {href === "/queue" && badge}
            </Link>
          ))}
        </nav>
      </aside>

      <header className="sticky top-0 z-20 hidden h-20 items-center gap-4 border-b border-line bg-bg/90 px-8 backdrop-blur-md md:flex">
        <div className="max-w-xl flex-1"><SearchField key={path === "/search" ? lastQuery : ""} initial={path === "/search" ? lastQuery : ""} mic /></div>
        <div className="ml-auto"><ProfileButton /></div>
      </header>
      <header className="flex h-16 items-center justify-between px-4 md:hidden">
        {path === "/" ? <span className="flex items-center gap-2"><LogoMark className="h-8 w-10" /><Wordmark className="text-xl" /></span>
          : <Link href={path.startsWith("/playlists/") ? "/playlists" : "/"} aria-label="Kembali" className="-ml-2 grid size-11 place-items-center rounded-full text-light"><ChevronLeft className="size-6" /></Link>}
        <ProfileButton />
      </header>

      <main id="main" className={clsx("mx-auto max-w-[1240px] px-4 pt-2 md:px-8 md:pt-8", hasPlayer ? "pb-56 md:pb-40" : "pb-28 md:pb-14")}>{children}</main>

      <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href === "/search" && lastQuery ? `/search?q=${encodeURIComponent(lastQuery)}` : href} aria-current={isOn(href) ? "page" : undefined} className={clsx("relative flex h-[4.25rem] flex-col items-center justify-center gap-1 text-xs transition", isOn(href) ? "font-semibold text-secondary" : "text-muted")}>
            <Icon className="size-[22px]" />{label}
            {href === "/queue" && queueCount > 0 && <span className="absolute left-1/2 top-2 ml-1.5 rounded-full bg-[#7c3aed] px-1.5 text-[11px] font-semibold leading-4 text-white">{queueCount}</span>}
          </Link>
        ))}
      </nav>
      <PlayerDock />
      <Overlays />
    </div>
  );
}
