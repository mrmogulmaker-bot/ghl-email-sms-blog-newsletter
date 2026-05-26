import { XMLParser } from "fast-xml-parser";
import { fetchWithRetry } from "../http.js";

export interface FeedItem {
  title: string;
  link: string;
  pubDate?: string;
  summary: string;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

export async function fetchFeed(url: string): Promise<FeedItem[]> {
  const res = await fetchWithRetry(url, {
    headers: { Accept: "application/rss+xml,application/atom+xml,application/xml,text/xml" },
    retries: 2,
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const doc = parser.parse(xml);

  const rssItems = doc?.rss?.channel?.item;
  if (rssItems) return toArray(rssItems).map(rssItemToFeedItem);

  const atomEntries = doc?.feed?.entry;
  if (atomEntries) return toArray(atomEntries).map(atomEntryToFeedItem);

  return [];
}

function toArray<T>(v: T | T[]): T[] {
  return Array.isArray(v) ? v : [v];
}

function strip(s: string | undefined): string {
  if (!s) return "";
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function rssItemToFeedItem(it: Record<string, unknown>): FeedItem {
  return {
    title: strip(it.title as string),
    link: (it.link as string) || "",
    pubDate: it.pubDate as string | undefined,
    summary: strip((it["content:encoded"] as string) || (it.description as string) || "").slice(
      0,
      4_000,
    ),
  };
}

function atomEntryToFeedItem(it: Record<string, unknown>): FeedItem {
  const link = it.link as { "@_href"?: string } | { "@_href"?: string }[] | string | undefined;
  let href = "";
  if (typeof link === "string") href = link;
  else if (Array.isArray(link)) href = link[0]?.["@_href"] ?? "";
  else href = link?.["@_href"] ?? "";
  return {
    title: strip(it.title as string),
    link: href,
    pubDate: it.updated as string | undefined,
    summary: strip(((it.content as { "#text"?: string })?.["#text"] as string) || (it.summary as string) || "").slice(0, 4_000),
  };
}
