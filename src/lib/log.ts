// One JSON line per event, so Vercel Runtime Logs can filter by level / action. Never pass secrets, tokens or emails in `fields`.
type Level = "info" | "warn" | "error";

// Drizzle's message is "Failed query: <sql>\nparams: <user input>", so keep only the first line, and drop the stack and cause text
// for those errors (the stack repeats the message).
const firstLine = (v: unknown) => (String(v).split("\n")[0] ?? "");

export function errorFields(err: unknown) {
  if (!(err instanceof Error)) return { error: String(err) };
  const stack = err.stack?.split("\n").filter((l) => !l.startsWith("params:")).join("\n").replace(err.message, () => firstLine(err.message));
  return { error: err.name, message: firstLine(err.message), stack, ...(err.cause ? { cause: firstLine(err.cause) } : {}) };
}

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...fields });
  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);
}
