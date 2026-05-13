import { log } from "./logger.js";

export interface FetchOpts extends RequestInit {
  retries?: number;
  retryBaseMs?: number;
  timeoutMs?: number;
}

export async function fetchWithRetry(url: string, opts: FetchOpts = {}): Promise<Response> {
  const { retries = 3, retryBaseMs = 500, timeoutMs = 30_000, ...init } = opts;
  let attempt = 0;
  while (true) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      clearTimeout(t);
      if (res.status === 429 || res.status >= 500) {
        if (attempt >= retries) return res;
        const delay = retryBaseMs * 2 ** attempt;
        log.warn(`HTTP ${res.status} ${url} — retrying in ${delay}ms`);
        await sleep(delay);
        attempt++;
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(t);
      if (attempt >= retries) throw err;
      const delay = retryBaseMs * 2 ** attempt;
      log.warn(`fetch error ${url} (${(err as Error).message}) — retrying in ${delay}ms`);
      await sleep(delay);
      attempt++;
    }
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
