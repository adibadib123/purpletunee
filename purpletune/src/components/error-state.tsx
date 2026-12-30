"use client";
import { CloudOff, Gauge, KeyRound, RotateCcw } from "lucide-react";
import type { ApiErrorCode } from "@/lib/types";
import { Button, EmptyState } from "./ui";

export function ErrorState({ code, message, onRetry }: { code: ApiErrorCode; message: string; onRetry: () => void }) {
  const key = code === "NO_KEY" || code === "KEY_REJECTED";
  return (
    <EmptyState
      icon={key ? KeyRound : code === "QUOTA" ? Gauge : CloudOff}
      title={key ? "YouTube belum tersambung" : code === "QUOTA" ? "Kuota hari ini habis" : "Pencarian gagal"}
      body={code === "NO_KEY" ? "Isi YOUTUBE_API_KEY di file .env.local pada server, lalu jalankan ulang aplikasi." : message}>
      <Button icon={RotateCcw} onClick={onRetry}>Coba lagi</Button>
    </EmptyState>
  );
}
