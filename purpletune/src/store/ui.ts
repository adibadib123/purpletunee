"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Video } from "@/lib/types";

export interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  message: string;
  action?: { label: string; run: () => void };
}

interface ConfirmRequest {
  title: string;
  body: string;
  confirmLabel: string;
  resolve: (ok: boolean) => void;
}

interface UiState {
  toasts: Toast[];
  confirmRequest: ConfirmRequest | null;
  authOpen: boolean;
  /** Videos waiting for the user to pick a playlist. */
  pickPlaylistFor: Video[] | null;
}

export const useUi = create<UiState>(() => ({ toasts: [], confirmRequest: null, authOpen: false, pickPlaylistFor: null }));

let nextId = 1;
export const dismissToast = (id: number) => useUi.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

export function toast(kind: Toast["kind"], message: string, action?: Toast["action"]) {
  const id = nextId++;
  useUi.setState((s) => ({ toasts: [...s.toasts.filter((t) => t.message !== message).slice(-1), { id, kind, message, action }] }));
  setTimeout(() => dismissToast(id), action ? 7000 : 3800);
}

export const confirmAction = (req: Omit<ConfirmRequest, "resolve">) =>
  new Promise<boolean>((resolve) => useUi.setState({ confirmRequest: { ...req, resolve } }));

export function settleConfirm(ok: boolean) {
  useUi.getState().confirmRequest?.resolve(ok);
  useUi.setState({ confirmRequest: null });
}

interface Settings {
  voiceLang: "id-ID" | "en-US";
  ocrLang: "ind+eng" | "eng" | "ind";
  autoplayNext: boolean;
}

export const useSettings = create<Settings>()(
  persist((): Settings => ({ voiceLang: "id-ID", ocrLang: "ind+eng", autoplayNext: true }), { name: "purpletune-settings", skipHydration: true }),
);
