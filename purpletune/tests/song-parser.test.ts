import { describe, expect, it } from "vitest";
import { isSameSong, matchScore, parseSongs, type OcrLine } from "@/lib/song-parser";

const evenly = (...texts: string[]): OcrLine[] => texts.map((text, i) => ({ text, confidence: 92, top: i * 60, bottom: i * 60 + 30 }));
const paired = (...texts: string[]): OcrLine[] =>
  texts.map((text, i) => { const top = Math.floor(i / 2) * 120 + (i % 2) * 42; return { text, confidence: 92, top, bottom: top + (i % 2 ? 26 : 34) }; });
const short = (lines: OcrLine[]) => parseSongs(lines).map((s) => (s.artist ? `${s.title} / ${s.artist}` : s.title));

describe("parseSongs", () => {
  it("reads numbered lists and drops heading, numbering and durations", () => {
    expect(short(evenly("Playlist Galau 2024", "1. Sempurna - Andra and The Backbone 4:31", "2) Komang – Raim Laode", "03. Monokrom by Tulus", "4. Hati-Hati di Jalan")))
      .toEqual(["Sempurna / Andra and The Backbone", "Komang / Raim Laode", "Monokrom / Tulus", "Hati-Hati di Jalan"]);
  });
  it("keeps titles that are or start with numbers", () => {
    expect(short(evenly("1. 24K Magic - Bruno Mars", "2. 7 Years - Lukas Graham"))).toEqual(["24K Magic / Bruno Mars", "7 Years / Lukas Graham"]);
  });
  it("strips bare numbers only when they count up", () => {
    expect(short(evenly("1 Sempurna", "2 Komang", "3 Monokrom"))).toEqual(["Sempurna", "Komang", "Monokrom"]);
    expect(short(evenly("7 Years - Lukas Graham", "Hello - Adele"))).toEqual(["7 Years / Lukas Graham", "Hello / Adele"]);
  });
  it("pairs title and artist in streaming-app screenshots", () => {
    expect(short(paired("Sempurna", "Andra and The Backbone", "Komang", "Raim Laode", "Monokrom", "Tulus • Monokrom"))).toEqual(["Sempurna / Andra and The Backbone", "Komang / Raim Laode", "Monokrom / Tulus"]);
  });
  it("treats an evenly spaced list as titles only", () => {
    expect(short(evenly("Laskar Pelangi", "Separuh Aku", "Bertaut", "Rumah ke Rumah"))).toEqual(["Laskar Pelangi", "Separuh Aku", "Bertaut", "Rumah ke Rumah"]);
  });
  it("ignores interface text and noise", () => {
    expect(short(evenly("9:41 all 5G", "Shuffle", "25 songs, 1 hr 32 min", "@ ~ |", "Pupus - Dewa 19", "Kangen - Dewa 19", "Home Search Your Library"))).toEqual(["Pupus / Dewa 19", "Kangen / Dewa 19"]);
  });
  it("returns nothing for no text", () => expect(parseSongs([])).toEqual([]));
});

describe("matching", () => {
  it("merges repeats, misreads and swapped order, but not different songs", () => {
    const s = (title: string, artist = "") => ({ title, artist });
    expect(isSameSong(s("Sempurna", "Andra and The Backbone"), s("sempurna"))).toBe(true);
    expect(isSameSong(s("Laskar Pelangi"), s("Laskar Pelangl"))).toBe(true);
    expect(isSameSong(s("Komang", "Raim Laode"), s("Raim Laode", "Komang"))).toBe(true);
    expect(isSameSong(s("Interlude Part 1"), s("Interlude Part 2"))).toBe(false);
    expect(isSameSong(s("Hello", "Adele"), s("Hello", "Lionel Richie"))).toBe(false);
  });
  it("scores title words", () => {
    expect(matchScore("Hati-Hati di Jalan", "Tulus - Hati-Hati di Jalan (Official Lyric Video)")).toBe(1);
    expect(matchScore("Sempurna", "Komang")).toBe(0);
  });
});
