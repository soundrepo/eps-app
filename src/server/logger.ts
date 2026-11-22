import "server-only";
import { env } from "./env";

type Level = "debug" | "info" | "warn" | "error";
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export type LogContext = Record<string, unknown>;

function serializeError(err: unknown): LogContext {
  if (err instanceof Error) return { name: err.name, message: err.message, stack: err.stack };
  return { value: String(err) };
}

function write(level: Level, msg: string, ctx?: LogContext): void {
  let threshold: Level = "info";
  try {
    threshold = env().logLevel;
  } catch {
    // Invalid env must not stop us logging the problem.
  }
  if (ORDER[level] < ORDER[threshold]) return;

  const context = ctx && "err" in ctx ? { ...ctx, err: serializeError(ctx.err) } : ctx;
  const line =
    process.env.NODE_ENV === "production"
      ? JSON.stringify({ t: new Date().toISOString(), level, msg, ...context })
      : `[${level}] ${msg}${context ? " " + JSON.stringify(context) : ""}`;

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** Structured server logger. Pass errors as `{ err }` so they are serialised with stack traces. */
export const logger = {
  debug: (msg: string, ctx?: LogContext) => write("debug", msg, ctx),
  info: (msg: string, ctx?: LogContext) => write("info", msg, ctx),
  warn: (msg: string, ctx?: LogContext) => write("warn", msg, ctx),
  error: (msg: string, ctx?: LogContext) => write("error", msg, ctx),
};
