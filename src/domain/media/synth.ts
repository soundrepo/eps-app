/**
 * Generated placeholder audio for DEMO listening items: a short, gentle three-note chime (16 kHz,
 * mono, 16-bit PCM WAV) that differs per seed. It is not speech — it only lets the listening
 * player, play limits and timing be tried before real recordings are imported. Deterministic.
 */

const RATE = 16_000;
const NOTES = [392, 440, 494, 523, 587, 659]; // G4…E5

export function synthToneWav(seed: number, durationMs = 2400): Uint8Array {
  const samples = Math.round((RATE * durationMs) / 1000);
  const data = new Int16Array(samples);
  const notes = [NOTES[seed % NOTES.length], NOTES[(seed * 7 + 2) % NOTES.length], NOTES[(seed * 3 + 4) % NOTES.length]];
  const perNote = Math.floor(samples / notes.length);
  for (let i = 0; i < samples; i++) {
    const n = Math.min(notes.length - 1, Math.floor(i / perNote));
    const t = (i - n * perNote) / RATE;
    const noteLen = perNote / RATE;
    // Soft attack and decay so the chime is gentle at any volume.
    const envelope = Math.min(1, t / 0.02) * Math.max(0, 1 - t / noteLen) ** 1.5;
    data[i] = Math.round(Math.sin(2 * Math.PI * notes[n] * t) * envelope * 0.25 * 32767);
  }
  const bytes = new Uint8Array(44 + data.byteLength);
  const view = new DataView(bytes.buffer);
  const ascii = (offset: number, s: string) => [...s].forEach((c, k) => view.setUint8(offset + k, c.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + data.byteLength, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, data.byteLength, true);
  bytes.set(new Uint8Array(data.buffer), 44);
  return bytes;
}

/** Storage key used for generated demo audio (no file on disk). */
export const demoToneKey = (seed: number) => `demo/tone-${seed}.wav`;

export function parseDemoToneKey(key: string): number | null {
  const m = /^demo\/tone-(\d{1,3})\.wav$/.exec(key);
  return m ? Number(m[1]) : null;
}
