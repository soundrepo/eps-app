import "server-only";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Database schema. Phase 1 contains only the health/metadata table; the full content, exam and
 * learner schema arrives in Phase 3 (see docs/DEVELOPMENT_PLAN.md §3).
 *
 * Portability conventions (SQLite now, PostgreSQL later):
 * - text primary keys holding UUIDv7, integer epoch-ms timestamps (UTC),
 * - enums as text + CHECK constraints mirrored by Zod, JSON as text parsed by Zod,
 * - marks as integer hundredths.
 *
 * After editing this file run `npm run db:generate`; migrations apply automatically on first DB access.
 */

/** Key/value application metadata (schema info, last health check, flags). */
export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
