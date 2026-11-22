import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Layering guard: UI components, client-safe helpers, pure domain logic, config and demo fixtures
 * must never reach the database layer. Screens receive typed view models from src/server/views via
 * pages; ORM rows and server modules stay on the server.
 */
const layeringGuard = {
  files: ["src/components/**", "src/lib/**", "src/domain/**", "src/config/**", "src/i18n/**", "src/demo/**"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { group: ["@/server/*", "@/server/**", "**/server/**"], message: "Server modules are server-only. Pass view models from a page instead." },
          { group: ["drizzle-orm", "drizzle-orm/*", "better-sqlite3"], message: "Database access belongs in src/server/repositories." },
          { group: ["node:*", "fs", "path", "crypto"], message: "Node built-ins are server-only." },
        ],
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  layeringGuard,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated test output and local data (never source code).
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    "coverage/**",
    "data/**",
    "data-e2e/**",
    // Copied PDF.js library assets.
    "public/pdfjs/**",
  ]),
]);

export default eslintConfig;
