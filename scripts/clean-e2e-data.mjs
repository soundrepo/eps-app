// Remove the isolated e2e data directory so every `npm run test:e2e` starts from a fresh database.
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.cwd(), "data-e2e");
fs.rmSync(dir, { recursive: true, force: true });
console.log(`e2e: cleared ${path.relative(process.cwd(), dir)}/`);
