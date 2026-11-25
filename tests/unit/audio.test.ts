import { describe, expect, it } from "vitest";
import { formatDuration, mp3DurationMs, parseTrackNumber, proposeTrackMapping, sniffAudio, wavDurationMs } from "@/domain/media/audio";
import { makeMp3, makeWav, mp3Ms } from "../helpers/make-audio";

describe("audio sniffing and duration", () => {
  it("recognises formats by their bytes, not their names", () => {
    expect(sniffAudio(makeMp3(3))).toBe("mp3");
    expect(sniffAudio(makeMp3(3, { id3: true }))).toBe("mp3");
    expect(sniffAudio(makeWav(100))).toBe("wav");
    expect(sniffAudio(Buffer.from("OggS\0\0\0\0"))).toBe("ogg");
    expect(sniffAudio(Buffer.from("\0\0\0\x18ftypM4A "))).toBe("m4a");
    expect(sniffAudio(Buffer.from("%PDF-1.7 not audio"))).toBeNull();
    expect(sniffAudio(Buffer.from([0xff, 0xfb]))).toBeNull();
  });

  it("measures MP3 duration by walking frames, after an ID3 tag", () => {
    expect(mp3DurationMs(makeMp3(38))).toBe(mp3Ms(38));
    expect(mp3DurationMs(makeMp3(38, { id3: true }))).toBe(mp3Ms(38));
    expect(mp3DurationMs(Buffer.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3]))).toBeNull();
    expect(wavDurationMs(makeWav(1500))).toBe(1500);
    expect(formatDuration(mp3Ms(38))).toBe("0:01");
    expect(formatDuration(125_400)).toBe("2:05");
  });
});

describe("track numbers", () => {
  it("takes the last 1–3 digit group from the base name by default", () => {
    expect(parseTrackNumber("Track 28.mp3")).toBe(28);
    expect(parseTrackNumber("028.mp3")).toBe(28);
    expect(parseTrackNumber("C:\audio\Book1_CD2_028.mp3")).toBe(28);
    expect(parseTrackNumber("intro.mp3")).toBeNull();
    expect(parseTrackNumber("2024.mp3")).toBeNull(); // a year is not a track
  });

  it("uses a configured pattern's first group when given", () => {
    expect(parseTrackNumber("T05-section.mp3", /^T(\d+)/)).toBe(5);
    expect(parseTrackNumber("intro.mp3", /^T(\d+)/)).toBeNull();
  });
});

describe("track mapping proposal", () => {
  it("maps files to the pages that print their number and lists every mismatch", () => {
    const pages = [
      { pageNumber: 53, tracks: [5, 6] },
      { pageNumber: 59, tracks: [7] },
      { pageNumber: 63, tracks: [8] },
    ];
    const files = [
      { assetId: "a5", track: 5 },
      { assetId: "a6", track: 6 },
      { assetId: "a7", track: 7 },
      { assetId: "a7b", track: 7 }, // duplicate
      { assetId: "a99", track: 99 }, // not printed anywhere
      { assetId: "aX", track: null }, // no number
    ];
    expect(proposeTrackMapping(files, pages)).toEqual({
      mapped: [
        { assetId: "a5", track: 5, pages: [53] },
        { assetId: "a6", track: 6, pages: [53] },
      ],
      unmatchedFiles: ["a99"],
      unnumberedFiles: ["aX"],
      missingTracks: [8],
      duplicateTracks: [7],
    });
  });
});
