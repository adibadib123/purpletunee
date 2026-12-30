"use client";
import { CloudUpload, Copy, Download, FileUp, ListMusic, ListPlus, Pencil, Play, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { exportItems, ImportDialog, Menu } from "@/components/list-tools";
import { NameDialog } from "@/components/name-dialog";
import { TrackList } from "@/components/track-list";
import { Button, EmptyState, LinkButton, PageTitle, RowSkeletons } from "@/components/ui";
import { copyLinks, queueVideos } from "@/lib/actions";
import type { Track } from "@/lib/types";
import { formatDuration } from "@/lib/youtube";
import { googleClientId, saveToYouTube } from "@/lib/youtube-export";
import { useLibrary } from "@/store/library";
import { playFrom } from "@/store/player";
import { confirmAction, toast } from "@/store/ui";

export function PlaylistView({ id }: { id: string }) {
  const router = useRouter();
  const { hydrated, renamePlaylist, deletePlaylist, setPlaylistItems, addToPlaylist } = useLibrary();
  const playlist = useLibrary((s) => s.playlists.find((p) => p.id === id && !p.deletedAt));
  const [dialog, setDialog] = useState<"rename" | "import" | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  if (!hydrated) return <RowSkeletons />;
  if (!playlist) return <EmptyState icon={ListMusic} title="Playlist tidak ditemukan" body="Playlist ini mungkin sudah dihapus."><LinkButton href="/playlists">Ke My Playlists</LinkButton></EmptyState>;

  const { items, name } = playlist;
  const total = items.reduce((n, t) => n + (t.durationSec ?? 0), 0);
  const remove = (t: Track) => {
    setPlaylistItems(id, items.filter((x) => x.uid !== t.uid));
    toast("info", "Dihapus dari playlist.", { label: "Urungkan", run: () => setPlaylistItems(id, items) });
  };
  const destroy = async () => {
    if (!(await confirmAction({ title: `Hapus "${name}"?`, body: `Playlist dan ${items.length} video di dalamnya akan dihapus.`, confirmLabel: "Hapus playlist" }))) return;
    router.push("/playlists");
    deletePlaylist(id);
    toast("success", `Playlist "${name}" dihapus.`);
  };
  const toYouTube = async () => {
    setSaving(0);
    try {
      const { url, failed } = await saveToYouTube(name, items, setSaving);
      toast(failed ? "info" : "success", failed ? `Tersimpan di YouTube, ${failed} video gagal ditambahkan.` : "Playlist tersimpan di YouTube (privat).", { label: "Buka", run: () => window.open(url, "_blank", "noopener") });
    } catch (e) {
      toast("error", (e as Error).message);
    }
    setSaving(null);
  };

  return (
    <>
      <PageTitle title={name} sub={`${items.length} video${total ? ` · ${formatDuration(total)}` : ""}`}>
        <Button variant="primary" icon={Play} disabled={!items.length} onClick={() => playFrom({ type: "playlist", id })}>Putar playlist</Button>
        <Button icon={ListPlus} disabled={!items.length} onClick={() => queueVideos(items)}>Ke antrean</Button>
        {googleClientId && <Button icon={CloudUpload} busy={saving !== null} disabled={!items.length} onClick={toYouTube}>{saving === null ? "Simpan ke YouTube" : `${saving}/${items.length}`}</Button>}
        {items.length > 0 && <Menu label="Export playlist" text="Export" icon={Download} items={exportItems(name, items)} />}
        <Menu label="Lainnya" items={[
          { label: "Ubah nama", icon: Pencil, run: () => setDialog("rename") },
          { label: "Impor link", icon: FileUp, run: () => setDialog("import") },
          ...(items.length ? [{ label: "Copy All Links", icon: Copy, run: () => void copyLinks(items) }] : []),
          { label: "Hapus playlist", icon: Trash2, run: destroy, danger: true },
        ]} />
      </PageTitle>
      {items.length
        ? <TrackList tracks={items} onPlay={(uid) => playFrom({ type: "playlist", id }, uid)} onRemove={remove} onReorder={(next) => setPlaylistItems(id, next)} />
        : <EmptyState icon={ListMusic} title="Playlist masih kosong" body="Tambahkan video dari hasil pencarian atau impor daftar link YouTube."><LinkButton href="/search" primary>Cari musik</LinkButton><Button icon={FileUp} onClick={() => setDialog("import")}>Impor link</Button></EmptyState>}
      {dialog === "rename" && <NameDialog title="Ubah nama playlist" action="Simpan" initial={name} onClose={() => setDialog(null)} onSave={(n) => renamePlaylist(id, n)} />}
      {dialog === "import" && <ImportDialog askName={false} onClose={() => setDialog(null)} onImport={(videos) => { const { added, skipped } = addToPlaylist(id, videos); toast("success", `${added} video ditambahkan${skipped ? `, ${skipped} sudah ada` : ""}.`); }} />}
    </>
  );
}
