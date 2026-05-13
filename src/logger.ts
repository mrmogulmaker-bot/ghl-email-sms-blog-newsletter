type Level = "debug" | "info" | "warn" | "error";

const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold: Level = (process.env.LOG_LEVEL as Level) || "info";

function emit(level: Level, msg: string, extra?: unknown) {
  if (order[level] < order[threshold]) return;
  const ts = new Date().toISOString();
  const line = `${ts} [${level.toUpperCase()}] ${msg}`;
  if (extra !== undefined) {
    console.log(line, typeof extra === "string" ? extra : JSON.stringify(extra));
  } else {
    console.log(line);
  }
}

export const log = {
  debug: (m: string, e?: unknown) => emit("debug", m, e),
  info: (m: string, e?: unknown) => emit("info", m, e),
  warn: (m: string, e?: unknown) => emit("warn", m, e),
  error: (m: string, e?: unknown) => emit("error", m, e),
};
