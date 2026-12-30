"use client";
import { LogIn, LogOut, RefreshCw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Card, inputClass, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { timeAgo } from "@/lib/youtube";
import { signOut, syncNow, useAccount } from "@/store/account";
import { useLibrary } from "@/store/library";
import { closePlayer } from "@/store/player";
import { confirmAction, toast, useSettings, useUi } from "@/store/ui";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card className="p-5 sm:p-6"><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</Card>
);
const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-4 first-of-type:border-0 first-of-type:pt-0 last:pb-0">
    <span><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>{children}
  </label>
);
const link = "text-secondary underline underline-offset-4 hover:text-ink";

export function SettingsView() {
  const settings = useSettings();
  const { user, sync, lastSyncedAt } = useAccount();
  const [leaving, setLeaving] = useState(false);

  const leave = async () => {
    setLeaving(true);
    const ok = await signOut();
    setLeaving(false);
    if (ok) closePlayer();
    toast(ok ? "success" : "error", ok ? "Anda sudah keluar." : "Belum bisa keluar karena perubahan terakhir gagal disimpan. Coba lagi.");
  };
  const wipe = async () => {
    if (!(await confirmAction({ title: "Hapus semua data?", body: "Antrean, playlist, dan riwayat di browser ini akan dihapus permanen.", confirmLabel: "Hapus semua" }))) return;
    closePlayer();
    useLibrary.getState().reset();
    toast("success", "Semua data dihapus.");
  };

  return (
    <div className="max-w-3xl">
      <PageTitle title="Settings" />
      <div className="space-y-5">
        <Section title="Akun">
          {user ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0"><p className="truncate font-medium">{user.email}</p>
                <p className="text-sm text-muted">{sync === "syncing" ? "Menyinkronkan..." : sync === "error" ? "Sinkronisasi terakhir gagal" : lastSyncedAt ? `Tersinkron ${timeAgo(lastSyncedAt)}` : "Belum disinkronkan"}</p></div>
              <div className="flex gap-2"><Button icon={RefreshCw} busy={sync === "syncing"} onClick={() => syncNow()}>Sinkronkan</Button><Button icon={LogOut} busy={leaving} onClick={leave}>Keluar</Button></div>
            </div>
          ) : supabase ? (
            <div className="flex flex-wrap items-center justify-between gap-4"><p className="text-sm text-muted">Masuk untuk memakai antrean dan playlist yang sama di semua perangkat.</p>
              <Button variant="primary" icon={LogIn} onClick={() => useUi.setState({ authOpen: true })}>Masuk</Button></div>
          ) : <p className="text-sm text-muted">Mode lokal: antrean, playlist, dan riwayat tersimpan di browser ini. Login akan muncul setelah Supabase diatur di server.</p>}
        </Section>
        <Section title="Preferensi">
          <Row label="Putar otomatis berikutnya" hint="Lanjut ke video berikutnya saat video selesai.">
            <input type="checkbox" role="switch" checked={settings.autoplayNext} onChange={(e) => useSettings.setState({ autoplayNext: e.target.checked })}
              className="relative h-7 w-12 cursor-pointer appearance-none rounded-full bg-line transition before:absolute before:left-1 before:top-1 before:size-5 before:rounded-full before:bg-ink before:transition checked:bg-[#7c3aed] checked:before:translate-x-5" />
          </Row>
          <Row label="Bahasa suara" hint="Bahasa yang didengarkan saat pencarian suara.">
            <select value={settings.voiceLang} onChange={(e) => useSettings.setState({ voiceLang: e.target.value as typeof settings.voiceLang })} className={`${inputClass} w-52!`}><option value="id-ID">Indonesia</option><option value="en-US">English</option></select>
          </Row>
          <Row label="Bahasa foto" hint="Bahasa judul lagu di foto.">
            <select value={settings.ocrLang} onChange={(e) => useSettings.setState({ ocrLang: e.target.value as typeof settings.ocrLang })} className={`${inputClass} w-52!`}><option value="ind+eng">Indonesia + English</option><option value="ind">Indonesia</option><option value="eng">English</option></select>
          </Row>
        </Section>
        <Section title="Data dan privasi">
          <ul className="space-y-2 text-sm text-muted">
            <li>Foto dibaca di perangkat Anda dan tidak diunggah ke server.</li>
            <li>Pencarian suara diproses oleh layanan suara browser Anda.</li>
            <li>PurpleTune menyimpan ID dan info video, bukan audio atau video. Info video diperbarui berkala dari YouTube.</li>
            <li>PurpleTune memakai YouTube API Services. Dengan memakainya, Anda menyetujui <a className={link} href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">Ketentuan Layanan YouTube</a> dan <a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noopener">Kebijakan Privasi Google</a>.</li>
          </ul>
          {!user && <Button variant="danger" className="mt-5" onClick={wipe}>Hapus semua data di browser ini</Button>}
        </Section>
      </div>
    </div>
  );
}
