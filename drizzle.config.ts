import { defineConfig } from "drizzle-kit";

// `npm run db:generate` runs drizzle-kit with the react-server condition so schema.ts can keep
// its `import "server-only"` guard. Generation is offline: no database connection is needed.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  strict: true,
  verbose: true,
});
