"use client";
import clsx from "clsx";
import { CircleAlert, CircleCheck, Info, ListMusic, Plus, X } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { activePlaylists, useLibrary } from "@/store/library";
import { dismissToast, settleConfirm, toast, useUi } from "@/store/ui";
import { Button, inputClass, Modal } from "./ui";

export function Overlays() {
  const { confirmRequest, authOpen, pickPlaylistFor } = useUi();
  return (
    <>
      <Toasts />
      {confirmRequest && (
        <Modal title={confirmRequest.title} onClose={() => settleConfirm(false)}>
          <p className="text-sm text-muted">{confirmRequest.body}</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" autoFocus onClick={() => settleConfirm(false)}>Batal</Button>
            <Button variant="danger" onClick={() => settleConfirm(true)}>{confirmRequest.confirmLabel}</Button>
          </div>
        </Modal>
      )}
      {pickPlaylistFor && <PlaylistPicker />}
      {authOpen && <AuthDialog />}
    </>
  );
}

const TOAST_ICON = { success: CircleCheck, error: CircleAlert, info: Info };
function Toasts() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-3 z-60 flex flex-col items-center gap-2 md:left-auto md:right-5 md:top-20 md:items-end">
      {toasts.map((t) => {
        const Icon = TOAST_ICON[t.kind];
        return (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm animate-rise not-last:max-md:hidden items-center gap-3 rounded-xl border border-line bg-card py-2 pl-4 pr-2 text-sm shadow-[0_12px_40px_-10px_#000]">
            <Icon className={clsx("size-5 shrink-0", t.kind === "error" ? "text-pink" : "text-secondary")} />
            <p className="line-clamp-3 min-w-0 flex-1">{t.message}</p>
            {t.action && <button type="button" onClick={() => { t.action!.run(); dismissToast(t.id); }} className="shrink-0 rounded-lg px-2 py-1.5 font-semibold text-light hover:bg-primary/15">{t.action.label}</button>}
            <button type="button" aria-label="Tutup notifikasi" onClick={() => dismissToast(t.id)} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:text-ink"><X className="size-4" /></button>
          </div>
        );
      })}
    </div>
  );
}

function PlaylistPicker() {
  const videos = useUi((s) => s.pickPlaylistFor)!;
  const all = useLibrary((s) => s.playlists);
  const playlists = activePlaylists(all);
  const { addToPlaylist, createPlaylist } = useLibrary.getState();
  const [name, setName] = useState("");
  const close = () => useUi.setState({ pickPlaylistFor: null });
  return (
    <Modal title={videos.length === 1 ? "Tambah ke playlist" : `Tambah ${videos.length} video ke playlist`} onClose={close}>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        createPlaylist(name.trim(), videos);
        toast("success", `Playlist "${name.trim()}" dibuat dengan ${videos.length} video.`);
        close();
      }}>
        <input autoFocus value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Nama playlist baru" aria-label="Nama playlist baru" className={inputClass} />
        <Button type="submit" variant="primary" icon={Plus} disabled={!name.trim()}>Buat</Button>
      </form>
      {playlists.length > 0 && (
        <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto">
          {playlists.map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-card" onClick={() => {
                const { added, skipped } = addToPlaylist(p.id, videos);
                toast(added ? "success" : "info", added ? `${added} video ditambahkan ke "${p.name}"${skipped ? `, ${skipped} sudah ada` : ""}.` : `Sudah ada di "${p.name}".`);
                close();
              }}>
                <ListMusic className="size-5 text-secondary" />
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="text-sm text-muted">{p.items.length} video</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function AuthDialog() {
  const [signUp, setSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const close = () => useUi.setState({ authOpen: false });

  async function submit(form: FormData) {
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    const { data, error } = signUp
      ? await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
      : await supabase!.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      const known: Record<string, string> = {
        invalid_credentials: "Email atau password salah.",
        email_not_confirmed: "Email belum dikonfirmasi. Buka link di email Anda.",
        user_already_exists: "Email ini sudah terdaftar. Silakan masuk.",
        weak_password: "Password terlalu lemah.",
      };
      return setError(known[error.code ?? ""] ?? error.message);
    }
    if (!data.session) return setSentTo(email);
    toast("success", "Berhasil masuk. Data Anda sedang disinkronkan.");
    close();
  }

  return (
    <Modal title={signUp ? "Buat akun" : "Masuk"} onClose={close}>
      {sentTo ? <p className="text-sm text-muted">Link konfirmasi sudah dikirim ke <strong className="text-ink">{sentTo}</strong>. Buka link itu untuk mengaktifkan akun.</p> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
          <p className="text-sm text-muted">Antrean, playlist, dan riwayat Anda akan tersedia di semua perangkat.</p>
          <label className="block space-y-1.5 text-sm"><span>Email</span><input name="email" type="email" required autoComplete="email" className={inputClass} /></label>
          <label className="block space-y-1.5 text-sm"><span>Password</span><input name="password" type="password" required minLength={8} autoComplete={signUp ? "new-password" : "current-password"} className={inputClass} /></label>
          {error && <p role="alert" className="text-sm text-[#f9a8d4]">{error}</p>}
          <Button type="submit" variant="primary" busy={busy} className="w-full">{signUp ? "Buat akun" : "Masuk"}</Button>
          <Button variant="ghost" className="w-full" onClick={() => { setSignUp(!signUp); setError(""); }}>{signUp ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}</Button>
        </form>
      )}
    </Modal>
  );
}
