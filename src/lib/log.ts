// One JSON line per event, so Vercel Runtime Logs can filter by level / action. Never pass secrets, tokens or emails in `fields`.
type Level = "info" | "warn" | "error";

export function errorFields(err: unknown) {
  if (!(err instanceof Error)) return { error: String(err) };
  return { error: err.name, message: err.message, stack: err.stack, ...(err.cause ? { cause: String(err.cause) } : {}) };
}

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...fields });
  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);
}
