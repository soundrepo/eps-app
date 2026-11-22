// Apply pending migrations to the database in DATA_DIR (default ./data).
// Usage: npm run db:migrate   (the app also migrates automatically on first DB access)
import path from "node:path";
import { openDatabase } from "../src/server/db/client";
import { env } from "../src/server/env";

const { dataDir } = env();
const handle = openDatabase({ dataDir });
const applied = (handle.sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as { n: number }).n;
console.log(`Database ready at ${path.relative(process.cwd(), handle.file)} — ${applied} migration(s) applied.`);
handle.sqlite.close();
