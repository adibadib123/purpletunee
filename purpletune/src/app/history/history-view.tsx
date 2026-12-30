"use client";
import { History, RotateCw, Trash2, X } from "lucide-react";
import { METHOD_LABEL, MethodIcon } from "@/components/method-icon";
import { useGoSearch } from "@/components/search-input";
import { Button, Card, EmptyState, IconButton, LinkButton, PageTitle } from "@/components/ui";
import { timeAgo } from "@/lib/youtube";
import { useLibrary } from "@/store/library";
import { confirmAction, toast } from "@/store/ui";

export function HistoryView() {
  const { hydrated, history, removeHistory, clearHistory } = useLibrary();
  const go = useGoSearch();
  const clear = async () => {
    if (!(await confirmAction({ title: "Hapus semua riwayat?", body: `${history.length} pencarian akan dihapus.`, confirmLabel: "Hapus riwayat" }))) return;
    clearHistory();
    toast("success", "Riwayat dihapus.");
  };
  return (
    <>
      <PageTitle title="Search History" sub="Hanya kata kunci yang disimpan, bukan videonya.">
        {history.length > 0 && <Button variant="danger" icon={Trash2} onClick={clear}>Hapus semua</Button>}
      </PageTitle>
      {!hydrated && <div className="skeleton h-72 rounded-2xl" />}
      {hydrated && !history.length && <EmptyState icon={History} title="Belum ada riwayat" body="Pencarian lewat teks, suara, dan foto akan muncul di sini."><LinkButton href="/search" primary>Cari musik</LinkButton></EmptyState>}
      {hydrated && history.length > 0 && (
        <Card className="animate-rise divide-y divide-line">
          {history.map((h) => (
            <div key={h.id} className="flex items-center gap-3 py-2.5 pl-4 pr-2 sm:gap-4 sm:pl-5">
              <MethodIcon method={h.method} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{h.keyword}</p>
                <p className="text-sm text-muted">{METHOD_LABEL[h.method]} · {h.resultCount} hasil · <time dateTime={new Date(h.searchedAt).toISOString()} title={new Date(h.searchedAt).toLocaleString("id-ID")}>{timeAgo(h.searchedAt)}</time></p>
              </div>
              <IconButton label={`Cari ulang ${h.keyword}`} icon={RotateCw} onClick={() => go(h.keyword, h.method)} />
              <IconButton label={`Hapus ${h.keyword}`} icon={X} onClick={() => removeHistory(h.id)} />
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
