import { openDatabase, type DbHandle } from "@/server/db/client";
import { makeTempDir } from "./temp-dir";

/** A migrated, empty SQLite database in a temp directory. Call `close()` in afterEach. */
export function makeTestDb(): DbHandle & { dir: string; close: () => void } {
  const tmp = makeTempDir("eps-db-");
  const handle = openDatabase({ dataDir: tmp.dir });
  return {
    ...handle,
    dir: tmp.dir,
    close: () => {
      if (handle.sqlite.open) handle.sqlite.close();
      tmp.cleanup();
    },
  };
}
