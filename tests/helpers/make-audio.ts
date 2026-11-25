/**
 * Synthetic audio for tests: silent MPEG-1 Layer III frames (128 kbps, 44.1 kHz) with an optional
 * ID3v2 tag, and a silent PCM WAV. No real recordings are used.
 */
const FRAME_SIZE = 417; // floor(144 * 128000 / 44100)

export function makeMp3(frames: number, opts: { id3?: boolean; seed?: number } = {}): Buffer {
  const frame = Buffer.alloc(FRAME_SIZE);
  frame.set([0xff, 0xfb, 0x90, 0x00]);
  const parts: Buffer[] = [];
  if (opts.id3) {
    const body = Buffer.alloc(20, 0);
    parts.push(Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, body.length]), body);
  }
  for (let i = 0; i < frames; i++) {
    const f = Buffer.from(frame);
    // Vary payload bytes so files with the same length still hash differently.
    f[10] = (opts.seed ?? 0) & 0xff;
    parts.push(f);
  }
  return Buffer.concat(parts);
}

/** Expected duration of `makeMp3(frames)` in ms. */
export const mp3Ms = (frames: number) => Math.round(((frames * 1152) / 44100) * 1000);

export function makeWav(ms: number): Buffer {
  const rate = 8000;
  const data = Buffer.alloc(Math.round((rate * ms) / 1000) * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}
