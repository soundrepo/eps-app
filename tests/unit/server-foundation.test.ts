import path from "node:path";
import { describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { parseEnv } from "@/server/env";
import { UUID_V7_PATTERN, uuidv7 } from "@/server/ids";
import { PathOutsideDataDirError, isInSyncedFolder, resolveInside } from "@/server/storage/paths";

describe("environment", () => {
  it("defaults DATA_DIR to ./data resolved from the project root", () => {
    const e = parseEnv({}, "/project");
    expect(e.dataDirSetting).toBe("./data");
    expect(e.dataDir).toBe(path.resolve("/project", "data"));
    expect(e.logLevel).toBe("info");
  });

  it("accepts a custom DATA_DIR and log level", () => {
    const e = parseEnv({ DATA_DIR: "./data-e2e", LOG_LEVEL: "debug" }, "/project");
    expect(e.dataDir).toBe(path.resolve("/project", "data-e2e"));
    expect(e.logLevel).toBe("debug");
  });

  it("rejects an invalid log level with a readable message", () => {
    expect(() => parseEnv({ LOG_LEVEL: "loud" })).toThrow(/Invalid environment configuration — LOG_LEVEL/);
  });
});

describe("storage path guard", () => {
  const root = path.resolve("/srv/eps-data");

  it("resolves relative keys inside the data directory", () => {
    expect(resolveInside(root, "sources/abc.pdf")).toBe(path.join(root, "sources", "abc.pdf"));
  });

  it.each([
    "../secret.txt",
    "sources/../../etc/passwd",
    "/etc/passwd",
    "C:\\Windows\\system.ini",
    "C:relative",
    "",
    ".",
    "file\0.pdf",
  ])("rejects %j", (key) => {
    expect(() => resolveInside(root, key)).toThrow(PathOutsideDataDirError);
  });

  it("detects cloud-synced folders", () => {
    expect(isInSyncedFolder("C:\\Users\\me\\OneDrive\\eps\\data")).toBe(true);
    expect(isInSyncedFolder("C:\\Users\\me\\OneDrive - Company\\data")).toBe(true);
    expect(isInSyncedFolder("/home/me/Dropbox/data")).toBe(true);
    expect(isInSyncedFolder("C:\\Users\\me\\eps-app\\data")).toBe(false);
  });
});

describe("UUIDv7 ids", () => {
  it("are valid v7 UUIDs", () => {
    expect(uuidv7()).toMatch(UUID_V7_PATTERN);
  });

  it("sort by creation order, including within the same millisecond", () => {
    const t = Date.UTC(2026, 10, 22);
    const ids = [uuidv7(t), uuidv7(t), uuidv7(t), uuidv7(t + 1), uuidv7(t + 50)];
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stay monotonic if the system clock moves backwards", () => {
    const t = Date.UTC(2027, 0, 1);
    const a = uuidv7(t);
    const b = uuidv7(t - 10_000);
    expect(b > a).toBe(true);
  });

  it("encode the timestamp in the first 48 bits", () => {
    const t = Date.UTC(2028, 5, 1, 12, 0, 0);
    const id = uuidv7(t);
    expect(parseInt(id.replace(/-/g, "").slice(0, 12), 16)).toBeGreaterThanOrEqual(t);
  });
});

describe("fixed clock", () => {
  it("only moves when told to", () => {
    const clock = fixedClock(1000);
    expect(clock.now()).toBe(1000);
    clock.advance(500);
    expect(clock.now()).toBe(1500);
    clock.set(42);
    expect(clock.now()).toBe(42);
  });
});
