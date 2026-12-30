import { describe, expect, it } from "vitest";
import { extractVideoIds, findDuplicates, formatDuration, parseDuration, toCsv, toJson, toTrack } from "@/lib/youtube";
import type { Video } from "@/lib/types";

export const video = (id: string, title = id): Video => ({
  videoId: id, title, channelTitle: "Ch", channelId: "c", thumbnail: "", durationSec: 60, isLive: false, publishedAt: "", viewCount: 1, embeddable: true, fetchedAt: 0,
});

describe("youtube helpers", () => {
  it("parses durations", () => {
    expect(parseDuration("PT4M31S")).toBe(271);
    expect(parseDuration("PT1H2S")).toBe(3602);
    expect(parseDuration("P0D")).toBeNull();
    expect(parseDuration(undefined)).toBeNull();
    expect(formatDuration(271)).toBe("4:31");
    expect(formatDuration(3602)).toBe("1:00:02");
  });
  it("extracts ids from every link form, in order, once", () => {
    const text = `https://www.youtube.com/watch?v=aaaaaaaaaaa
      https://youtu.be/bbbbbbbbbb_?si=x, https://music.youtube.com/watch?list=PL1&v=cccccccccc-&t=3
      https://youtube.com/shorts/ddddddddddd https://www.youtube.com/watch?v=aaaaaaaaaaa https://example.com/watch?v=eeeeeeeeeee`;
    expect(extractVideoIds(text)).toEqual(["aaaaaaaaaaa", "bbbbbbbbbb_", "cccccccccc-", "ddddddddddd"]);
  });
  it("round-trips exports through import and escapes CSV", () => {
    const list = [video("aaaaaaaaaaa", 'A "b", c'), video("bbbbbbbbbbb", "=HYPERLINK(1)")];
    expect(extractVideoIds(toCsv(list))).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb"]);
    expect(extractVideoIds(toJson("x", list))).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb"]);
    expect(toCsv(list)).toContain('"A ""b"", c"');
    expect(toCsv(list)).toContain(`"'=HYPERLINK(1)"`);
  });
  it("finds later copies only", () => {
    const t = [video("a"), video("b"), video("a")].map(toTrack);
    expect(findDuplicates(t)).toEqual([t[2]]);
  });
});
