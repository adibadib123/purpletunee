"use client";
import { FileUp, Heart, ListMusic, Play, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImportDialog } from "@/components/list-tools";
import { NameDialog } from "@/components/name-dialog";
import { Button, Card, EmptyState, IconButton, PageTitle } from "@/components/ui";
import { formatDuration } from "@/lib/youtube";
import { activePlaylists, useLibrary } from "@/store/library";
import { playFrom } from "@/store/player";
import { toast } from "@/store/ui";

export function PlaylistsView() {
  const router = useRouter();
  const { hydrated, playlists: all, queue, createPlaylist } = useLibrary();
  const [dialog, setDialog] = useState<"new" | "queue" | "import" | null>(null);
  const playlists = activePlaylists(all);
  const close = () => setDialog(null);
  return (
    <>
      <PageTitle title="My Playlists" sub="Simpan antrean menjadi koleksi yang bisa diputar kapan saja.">
        <Button icon={FileUp} onClick={() => setDialog("import")}>Impor</Button>
        <Button variant="primary" icon={Plus} onClick={() => setDialog("new")}>Playlist baru</Button>
      </PageTitle>
      {!hydrated && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-60 rounded-2xl" />)}</div>}
      {hydrated && !playlists.length && (
        <EmptyState icon={Heart} title="Belum ada playlist" body="Buat playlist baru, simpan antrean Anda, atau impor daftar link YouTube.">
          <Button variant="primary" icon={Plus} onClick={() => setDialog("new")}>Playlist baru</Button>
          {queue.length > 0 && <Button icon={ListMusic} onClick={() => setDialog("queue")}>Simpan antrean ({queue.length})</Button>}
        </EmptyState>
      )}
      {hydrated && playlists.length > 0 && (
        <ul className="grid animate-rise gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((p) => {
            const covers = p.items.filter((t) => t.thumbnail).slice(0, 4);
            const total = p.items.reduce((n, t) => n + (t.durationSec ?? 0), 0);
            return (
              <li key={p.id}>
                <Card className="group relative overflow-hidden transition hover:border-primary/60">
                  <div className={`grid aspect-[2/1] overflow-hidden bg-card ${covers.length >= 4 ? "grid-cols-2 grid-rows-2" : ""}`}>
                    {covers.length ? covers.slice(0, covers.length >= 4 ? 4 : 1).map((t) => <img key={t.uid} src={t.thumbnail} alt="" loading="lazy" className="size-full min-h-0 object-cover" />)
                      : <ListMusic className="m-auto size-10 text-primary/60" />}
                  </div>
                  <div className="flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-semibold"><Link href={`/playlists/${p.id}`} className="after:absolute after:inset-0">{p.name}</Link></h2>
                      <p className="text-sm text-muted">{p.items.length} video{total > 0 && ` · ${formatDuration(total)}`}</p>
                    </div>
                    <IconButton solid label={`Putar ${p.name}`} icon={Play} iconClass="fill-current" disabled={!p.items.length} className="relative z-10" onClick={() => playFrom({ type: "playlist", id: p.id })} />
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {(dialog === "new" || dialog === "queue") && (
        <NameDialog title={dialog === "new" ? "Playlist baru" : "Simpan antrean sebagai playlist"} action="Buat playlist" onClose={close}
          onSave={(name) => router.push(`/playlists/${createPlaylist(name, dialog === "queue" ? queue : [])}`)} />
      )}
      {dialog === "import" && <ImportDialog askName onClose={close} onImport={(videos, name) => { router.push(`/playlists/${createPlaylist(name, videos)}`); toast("success", `${videos.length} video diimpor.`); }} />}
    </>
  );
}
