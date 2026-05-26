import * as cheerio from "cheerio";
import { fetchWithRetry } from "../http.js";

export interface ScrapedPage {
  url: string;
  title: string;
  text: string;
  fetchedAt: string;
}

const UA =
  "Mozilla/5.0 (compatible; ghl-marketing-agent/0.1; +https://github.com/) brand-voice-crawler";

export async function scrapeUrl(url: string): Promise<ScrapedPage | null> {
  const res = await fetchWithRetry(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    retries: 2,
  });
  if (!res.ok) return null;
  const html = await res.text();
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, footer, header, form, iframe").remove();
  const title = $("title").first().text().trim() || $("h1").first().text().trim();
  const text = $("body")
    .text()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20_000);
  return { url, title, text, fetchedAt: new Date().toISOString() };
}
