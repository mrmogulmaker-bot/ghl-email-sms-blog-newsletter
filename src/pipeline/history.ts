import fs from "node:fs";
import path from "node:path";

const HISTORY_FILE = path.join(".cache", "history.json");

export interface HistoryEntry {
  date: string;
  topic: string;
  blogTitle?: string;
  blogUrl?: string;
  newsletterSubject?: string;
  channels: string[];
}

interface HistoryFile {
  entries: HistoryEntry[];
}

export function loadHistory(): HistoryFile {
  if (!fs.existsSync(HISTORY_FILE)) return { entries: [] };
  return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8")) as HistoryFile;
}

export function appendHistory(entry: HistoryEntry): void {
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  const h = loadHistory();
  h.entries.unshift(entry);
  h.entries = h.entries.slice(0, 52);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(h, null, 2));
}

export function recentTitles(h: HistoryFile, n = 12): string[] {
  return h.entries.slice(0, n).map((e) => e.topic);
}
