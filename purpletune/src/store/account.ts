"use client";
import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import { mergeLibrary, type Library } from "@/lib/sync";
import type { Playlist } from "@/lib/types";
import { useLibrary } from "./library";
import { toast } from "./ui";

interface AccountState {
  user: { id: string; email: string } | null;
  sync: "idle" | "syncing" | "error";
  lastSyncedAt: number | null;
}
export const useAccount = create<AccountState>(() => ({ user: null, sync: "idle", lastSyncedAt: null }));

const iso = (ms: number) => new Date(ms).toISOString();
const ms = (s: string | null | undefined) => (s ? Date.parse(s) : 0);

async function pull(): Promise<Library> {
  const [lib, lists] = await Promise.all([
    supabase!.from("user_library").select("*").maybeSingle(),
    supabase!.from("playlists").select("*"),
  ]);
  if (lib.error) throw lib.error;
  if (lists.error) throw lists.error;
  return {
    queue: lib.data?.queue ?? [],
    queueUpdatedAt: ms(lib.data?.queue_updated_at),
    history: lib.data?.history ?? [],
    historyUpdatedAt: ms(lib.data?.history_updated_at),
    playlists: lists.data.map((p): Playlist => ({
      id: p.id, name: p.name, items: p.items, createdAt: ms(p.created_at), updatedAt: ms(p.updated_at), deletedAt: p.deleted_at ? ms(p.deleted_at) : null,
    })),
  };
}

/** What the server has, so only real changes are sent. */
let pushed = { queue: 0, history: 0, playlists: new Map<string, number>() };
const remember = (l: Library) => {
  pushed = { queue: l.queueUpdatedAt, history: l.historyUpdatedAt, playlists: new Map(l.playlists.map((p) => [p.id, p.updatedAt])) };
};

async function push(userId: string) {
  const { queue, queueUpdatedAt, history, historyUpdatedAt, playlists } = useLibrary.getState();
  const changed = playlists.filter((p) => pushed.playlists.get(p.id) !== p.updatedAt);
  if (changed.length) {
    const { error } = await supabase!.from("playlists").upsert(
      changed.map((p) => ({
        id: p.id, user_id: userId, name: p.name, items: p.items, created_at: iso(p.createdAt), updated_at: iso(p.updatedAt),
        deleted_at: p.deletedAt ? iso(p.deletedAt) : null,
      })),
    );
    if (error) throw error;
  }
  if (queueUpdatedAt !== pushed.queue || historyUpdatedAt !== pushed.history) {
    const { error } = await supabase!.from("user_library").upsert({
      user_id: userId, queue, queue_updated_at: iso(queueUpdatedAt), history, history_updated_at: iso(historyUpdatedAt),
    });
    if (error) throw error;
  }
  remember({ queue, queueUpdatedAt, history, historyUpdatedAt, playlists });
}

let running: Promise<void> | null = null;

/** Pull, merge, push. Overlapping calls share one run. */
export function syncNow(): Promise<void> {
  const { user } = useAccount.getState();
  if (!supabase || !user || !useLibrary.getState().hydrated) return Promise.resolve();
  return (running ??= (async () => {
    useAccount.setState({ sync: "syncing" });
    try {
      const remote = await pull();
      if (useAccount.getState().user?.id !== user.id) return;
      const local = useLibrary.getState();
      // Another account's leftovers must never be mixed into this one.
      const foreign = local.syncedUserId !== null && local.syncedUserId !== user.id;
      if (foreign) local.reset();
      remember(remote);
      useLibrary.getState().applyLibrary(mergeLibrary(useLibrary.getState(), remote, local.syncedUserId === user.id), user.id);
      await push(user.id);
      useAccount.setState({ sync: "idle", lastSyncedAt: Date.now() });
    } catch (e) {
      console.error(e);
      if (useAccount.getState().sync !== "error") toast("error", "Sinkronisasi gagal. Data tetap aman di browser ini.");
      useAccount.setState({ sync: "error" });
    } finally {
      running = null;
    }
  })());
}

/** Wires auth and background syncing. Returns the cleanup. */
export function startAccount(): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id;
    if (id === useAccount.getState().user?.id) return;
    useAccount.setState({ user: id ? { id, email: session!.user.email ?? "" } : null });
    if (id) setTimeout(syncNow); // Supabase forbids awaiting its client inside this callback
  });

  let timer: ReturnType<typeof setTimeout>;
  const unsubscribe = useLibrary.subscribe((s) => {
    const dirty =
      s.queueUpdatedAt !== pushed.queue || s.historyUpdatedAt !== pushed.history ||
      s.playlists.some((p) => pushed.playlists.get(p.id) !== p.updatedAt);
    if (!useAccount.getState().user || !dirty) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 1200);
  });
  // Picks up changes made on another device.
  const onFocus = () => document.visibilityState === "visible" && Date.now() - (useAccount.getState().lastSyncedAt ?? 0) > 30_000 && void syncNow();
  document.addEventListener("visibilitychange", onFocus);
  return () => {
    data.subscription.unsubscribe();
    unsubscribe();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onFocus);
  };
}

/** Saves what is left, then clears this browser so the next person does not see the account's data. */
export async function signOut(): Promise<boolean> {
  await running;
  await syncNow();
  if (useAccount.getState().sync === "error") return false;
  await supabase?.auth.signOut();
  useAccount.setState({ user: null, sync: "idle", lastSyncedAt: null });
  useLibrary.getState().reset();
  return true;
}
