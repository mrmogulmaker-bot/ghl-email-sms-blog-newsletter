import { fetchWithRetry } from "../http.js";
import type { AppEnv } from "../config.js";

const BASE = "https://services.leadconnectorhq.com";

export class GhlClient {
  constructor(private readonly env: AppEnv) {}

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.env.GHL_PIT}`,
      Version: this.env.GHL_API_VERSION,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  async get<T>(pathname: string, query?: Record<string, string | number | undefined>): Promise<T> {
    const url = new URL(BASE + pathname);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
      }
    }
    const res = await fetchWithRetry(url.toString(), { method: "GET", headers: this.headers() });
    if (!res.ok) throw await this.toError(res, "GET", pathname);
    return (await res.json()) as T;
  }

  async post<T>(pathname: string, body: unknown): Promise<T> {
    const res = await fetchWithRetry(BASE + pathname, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw await this.toError(res, "POST", pathname);
    return (await res.json()) as T;
  }

  private async toError(res: Response, method: string, pathname: string): Promise<Error> {
    const text = await res.text().catch(() => "");
    return new Error(`GHL ${method} ${pathname} ${res.status}: ${text.slice(0, 500)}`);
  }
}
