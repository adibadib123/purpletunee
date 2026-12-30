import { describe, expect, it } from "vitest";
import { mergeLibrary, type Library } from "@/lib/sync";
import { toTrack } from "@/lib/youtube";
import { video } from "./youtube.test";

const lib = (p: Partial<Library>): Library => ({ queue: [], queueUpdatedAt: 0, history: [], historyUpdatedAt: 0, playlists: [], ...p });
const list = (id: string, updatedAt: number, name = id, deletedAt: number | null = null) => ({ id, name, items: [], createdAt: 0, updatedAt, deletedAt });
const [a, b] = [video("a"), video("b")].map(toTrack);

describe("mergeLibrary", () => {
  it("adds guest data to the account on first sign-in", () => {
    const m = mergeLibrary(lib({ queue: [a, b], queueUpdatedAt: 9 }), lib({ queue: [a], queueUpdatedAt: 5 }), false, 100);
    expect(m.queue).toEqual([a, b]);
    expect(m.queueUpdatedAt).toBe(100);
  });
  it("lets the newest edit win for the same account, so removals stick", () => {
    expect(mergeLibrary(lib({ queueUpdatedAt: 9 }), lib({ queue: [a], queueUpdatedAt: 5 }), true).queue).toEqual([]);
    expect(mergeLibrary(lib({ queue: [a], queueUpdatedAt: 5 }), lib({ queue: [b], queueUpdatedAt: 9 }), true).queue).toEqual([b]);
  });
  it("merges playlists one by one and honours deletions", () => {
    const m = mergeLibrary(lib({ playlists: [list("x", 5), list("y", 9, "new")] }), lib({ playlists: [list("x", 8, "x", 8), list("y", 2, "old"), list("z", 1)] }), true);
    expect(m.playlists.find((p) => p.id === "x")!.deletedAt).toBe(8);
    expect(m.playlists.find((p) => p.id === "y")!.name).toBe("new");
    expect(m.playlists).toHaveLength(3);
  });
});
