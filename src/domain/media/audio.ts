/**
 * Pure audio helpers: recognise a file by its bytes (never by its name), read MP3 duration by
 * walking MPEG frames, and parse audio-track numbers from file names. Deterministic and
 * unit-tested; no Node APIs, so it runs anywhere.
 */

export type AudioFormat = "mp3" | "m4a" | "ogg" | "wav";

export const AUDIO_MIME: Record<AudioFormat, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Size of a leading ID3v2 tag (0 if none). */
export function id3v2Size(b: Uint8Array): number {
  if (b.length < 10 || ascii(b, 0, 3) !== "ID3") return 0;
  const size = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
  return 10 + size + (b[5] & 0x10 ? 10 : 0);
}

const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

interface Frame {
  size: number;
  samples: number;
  sampleRate: number;
}

/** Parse an MPEG audio Layer III frame header at `i`, or null. */
export function mp3Frame(b: Uint8Array, i: number): Frame | null {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const version = (b[i + 1] >> 3) & 0x03; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
  const layer = (b[i + 1] >> 1) & 0x03; // 1 = Layer III
  if (version === 1 || layer !== 1) return null;
  const bitrateIndex = (b[i + 2] >> 4) & 0x0f;
  const rateIndex = (b[i + 2] >> 2) & 0x03;
  if (bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null;
  const padding = (b[i + 2] >> 1) & 0x01;
  const bitrate = (version === 3 ? BITRATES_V1_L3 : BITRATES_V2_L3)[bitrateIndex] * 1000;
  const sampleRate = SAMPLE_RATES[version][rateIndex];
  const samples = version === 3 ? 1152 : 576;
  const size = Math.floor(((samples / 8) * bitrate) / sampleRate) + padding;
  return size > 4 ? { size, samples, sampleRate } : null;
}

/** Detect the audio format from the first bytes. */
export function sniffAudio(head: Uint8Array): AudioFormat | null {
  if (head.length >= 12 && ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WAVE") return "wav";
  if (head.length >= 4 && ascii(head, 0, 4) === "OggS") return "ogg";
  if (head.length >= 12 && ascii(head, 4, 8) === "ftyp") return "m4a";
  // An ID3v2 tag is only ever followed by MPEG audio; otherwise look for a frame header.
  if (id3v2Size(head) > 0) return "mp3";
  if (mp3Frame(head, 0)) return "mp3";
  return null;
}

/**
 * MP3 duration in milliseconds by walking every frame (exact for CBR and VBR). Returns null if
 * fewer than two consecutive frames are found — the file is then treated as unreadable.
 */
export function mp3DurationMs(b: Uint8Array): number | null {
  let i = id3v2Size(b);
  // Find the first of two consecutive frames (guards against a stray 0xFF byte).
  while (i < b.length - 4) {
    const f = mp3Frame(b, i);
    if (f && mp3Frame(b, i + f.size)) break;
    i++;
  }
  let samples = 0;
  let rate = 0;
  let frames = 0;
  while (i < b.length) {
    const f = mp3Frame(b, i);
    if (!f) break;
    samples += f.samples;
    rate = f.sampleRate;
    frames++;
    i += f.size;
  }
  if (frames < 2 || !rate) return null;
  return Math.round((samples / rate) * 1000);
}

/** WAV duration from the fmt/data chunks. */
export function wavDurationMs(b: Uint8Array): number | null {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 12;
  let byteRate = 0;
  while (i + 8 <= b.length) {
    const id = ascii(b, i, i + 4);
    const size = view.getUint32(i + 4, true);
    if (id === "fmt " && i + 16 <= b.length) byteRate = view.getUint32(i + 16, true);
    if (id === "data" && byteRate) return Math.round((size / byteRate) * 1000);
    i += 8 + size + (size % 2);
  }
  return null;
}

/**
 * Track number from a file name. By default the LAST group of 1–3 digits in the base name
 * ("Track 28.mp3", "028.mp3", "Book1_CD2_28.mp3" → 28). A custom pattern's first capture group
 * wins when given (the real HRDK file names are only known once the files are supplied).
 */
export function parseTrackNumber(filename: string, pattern?: RegExp): number | null {
  const base = filename.split(/[\\/]/).pop()!.replace(/\.[a-z0-9]+$/i, "");
  if (pattern) {
    const m = pattern.exec(base);
    const n = m?.[1] ? Number(m[1]) : NaN;
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  // Whole digit groups of 1–3 digits only: "2024" (a year) is never read as track 24.
  const last = base.match(/(?<!\d)\d{1,3}(?!\d)/g)?.at(-1);
  const n = last ? Number(last) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

export interface TrackFile {
  assetId: string;
  track: number | null;
}

export interface TrackMapping {
  assetId: string;
  track: number;
  pages: number[];
}

export interface TrackMappingProposal {
  mapped: TrackMapping[];
  /** Files whose track number isn't printed on any page. */
  unmatchedFiles: string[];
  /** Files whose name has no track number. */
  unnumberedFiles: string[];
  /** Track numbers printed on pages with no file. */
  missingTracks: number[];
  /** Track numbers claimed by more than one file (none of them mapped automatically). */
  duplicateTracks: number[];
}

/** Match audio files to the pages where their track number is printed. */
export function proposeTrackMapping(files: readonly TrackFile[], pages: readonly { pageNumber: number; tracks: readonly number[] }[]): TrackMappingProposal {
  const pagesByTrack = new Map<number, number[]>();
  for (const p of pages) for (const t of p.tracks) pagesByTrack.set(t, [...(pagesByTrack.get(t) ?? []), p.pageNumber]);
  const filesByTrack = new Map<number, string[]>();
  const unnumberedFiles: string[] = [];
  for (const f of files) {
    if (f.track === null) unnumberedFiles.push(f.assetId);
    else filesByTrack.set(f.track, [...(filesByTrack.get(f.track) ?? []), f.assetId]);
  }
  const mapped: TrackMapping[] = [];
  const unmatchedFiles: string[] = [];
  const duplicateTracks: number[] = [];
  for (const [track, ids] of [...filesByTrack].sort((a, b) => a[0] - b[0])) {
    if (ids.length > 1) {
      duplicateTracks.push(track);
      continue;
    }
    const onPages = pagesByTrack.get(track);
    if (onPages) mapped.push({ assetId: ids[0], track, pages: [...onPages].sort((a, b) => a - b) });
    else unmatchedFiles.push(ids[0]);
  }
  const missingTracks = [...pagesByTrack.keys()].filter((t) => !filesByTrack.has(t)).sort((a, b) => a - b);
  return { mapped, unmatchedFiles, unnumberedFiles, missingTracks, duplicateTracks };
}

/** "m:ss" for durations shown next to a track. */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
