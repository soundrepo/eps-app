import "server-only";
import { randomBytes } from "node:crypto";

let lastMs = -1;
let sequence = 0;

/**
 * UUIDv7 (RFC 9562): 48-bit Unix-ms timestamp + version + counter + random bits.
 * IDs sort by creation time, which keeps SQLite/PostgreSQL B-tree inserts local.
 * A 12-bit counter keeps IDs monotonic within the same millisecond.
 */
export function uuidv7(now: number = Date.now()): string {
  if (now <= lastMs) {
    // Same millisecond, or the system clock moved backwards: keep the last timestamp and count up.
    now = lastMs;
    sequence = (sequence + 1) & 0x0fff;
    if (sequence === 0) now = lastMs + 1; // counter overflow: borrow the next millisecond
  } else {
    sequence = randomBytes(2).readUInt16BE(0) & 0x03ff; // random start, leaves headroom
  }
  lastMs = now;

  const bytes = randomBytes(16);
  const ms = BigInt(lastMs);
  for (let i = 0; i < 6; i++) bytes[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  bytes[6] = 0x70 | ((sequence >> 8) & 0x0f); // version 7 + counter high bits
  bytes[7] = sequence & 0xff; // counter low bits
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant

  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
