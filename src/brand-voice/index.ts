import fs from "node:fs";
import path from "node:path";
import pLimit from "p-limit";
import Anthropic from "@anthropic-ai/sdk";
import type { BrandConfig } from "../config.js";
import { log } from "../logger.js";
import { scrapeUrl, type ScrapedPage } from "./scrape.js";
import { fetchFeed, type FeedItem } from "./rss.js";

export interface BrandVoiceProfile {
  generatedAt: string;
  brand: BrandConfig["brand"];
  voiceSummary: string;
  toneAttributes: string[];
  signaturePhrases: string[];
  exampleSnippets: string[];
  topicalThemes: string[];
  recentlyCovered: { title: string; link: string }[];
  avoid: string[];
  styleGuide: string;
  sources: { url: string; title: string }[];
}

const CACHE_DIR = ".cache";
const PROFILE_FILE = path.join(CACHE_DIR, "brand-voice.json");
const RAW_FILE = path.join(CACHE_DIR, "brand-voice-raw.json");

const MODEL = "claude-opus-4-7";

export async function buildBrandVoice(
  cfg: BrandConfig,
  anthropic: Anthropic,
  opts: { force?: boolean } = {},
): Promise<BrandVoiceProfile> {
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  if (!opts.force && fs.existsSync(PROFILE_FILE)) {
    const cached = JSON.parse(fs.readFileSync(PROFILE_FILE, "utf8")) as BrandVoiceProfile;
    log.info(`Using cached brand voice profile (${cached.generatedAt}). Use --force to rebuild.`);
    return cached;
  }

  log.info("Crawling brand sources...");
  const limit = pLimit(4);
  const urls = [...cfg.sources.websites, ...cfg.sources.profiles];
  const scraped = (
    await Promise.all(
      urls.map((u) =>
        limit(async () => {
          try {
            return await scrapeUrl(u);
          } catch (e) {
            log.warn(`scrape failed: ${u} ${(e as Error).message}`);
            return null;
          }
        }),
      ),
    )
  ).filter((x): x is ScrapedPage => x !== null);

  log.info(`Scraped ${scraped.length}/${urls.length} pages`);

  const feeds: FeedItem[] = [];
  for (const f of cfg.sources.rss) {
    try {
      const items = await fetchFeed(f);
      feeds.push(...items.slice(0, 20));
    } catch (e) {
      log.warn(`feed failed: ${f} ${(e as Error).message}`);
    }
  }
  log.info(`Pulled ${feeds.length} feed items`);

  fs.writeFileSync(RAW_FILE, JSON.stringify({ scraped, feeds }, null, 2));

  const profile = await synthesizeProfile(cfg, scraped, feeds, anthropic);
  fs.writeFileSync(PROFILE_FILE, JSON.stringify(profile, null, 2));
  log.info(`Brand voice profile written to ${PROFILE_FILE}`);
  return profile;
}

async function synthesizeProfile(
  cfg: BrandConfig,
  pages: ScrapedPage[],
  feeds: FeedItem[],
  anthropic: Anthropic,
): Promise<BrandVoiceProfile> {
  const corpus = buildCorpusForLLM(pages, feeds);

  const sys = `You are a brand voice analyst. Read the user's public writing and produce a precise, usable voice profile in strict JSON. Do not invent details that are not supported by the corpus.`;

  const user = `BRAND CONTEXT (from user-provided config):
- Name: ${cfg.brand.name}
- Audience: ${cfg.brand.audience}
- Offer: ${cfg.brand.offer}
- Avoid words/phrases: ${cfg.brand.do_not_say.join(", ") || "(none)"}
- Required phrases: ${cfg.brand.must_say_phrases.join(", ") || "(none)"}

CORPUS (truncated samples from the brand's website, profiles, and feed):
${corpus}

Return STRICT JSON matching this TypeScript type — no prose, no code fences:
{
  "voiceSummary": string,           // 2-4 sentence summary of how this brand sounds
  "toneAttributes": string[],       // 4-8 short adjectives ranked by salience
  "signaturePhrases": string[],     // up to 12 actual phrases the brand uses repeatedly
  "exampleSnippets": string[],      // 3-6 short representative excerpts (verbatim, <=200 chars)
  "topicalThemes": string[],        // 5-10 themes the brand keeps coming back to
  "recentlyCovered": { "title": string, "link": string }[],  // last 10 from feed, dedupe
  "avoid": string[],                // include the user's "do_not_say" plus anti-patterns you observe
  "styleGuide": string              // a 5-10 bullet point markdown style guide for writers
}`;

  const res = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: sys,
    messages: [{ role: "user", content: user }],
  });

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");

  const json = extractJson(text);

  return {
    generatedAt: new Date().toISOString(),
    brand: cfg.brand,
    voiceSummary: json.voiceSummary,
    toneAttributes: json.toneAttributes,
    signaturePhrases: json.signaturePhrases,
    exampleSnippets: json.exampleSnippets,
    topicalThemes: json.topicalThemes,
    recentlyCovered: json.recentlyCovered,
    avoid: json.avoid,
    styleGuide: json.styleGuide,
    sources: pages.map((p) => ({ url: p.url, title: p.title })),
  };
}

function buildCorpusForLLM(pages: ScrapedPage[], feeds: FeedItem[]): string {
  const blocks: string[] = [];
  for (const p of pages) {
    blocks.push(`### PAGE: ${p.title}\nURL: ${p.url}\n${p.text.slice(0, 4_000)}`);
  }
  for (const f of feeds.slice(0, 25)) {
    blocks.push(`### POST: ${f.title}\nURL: ${f.link}\n${f.summary.slice(0, 1_500)}`);
  }
  // Cap total corpus to keep prompt size sane.
  let out = "";
  for (const b of blocks) {
    if (out.length + b.length > 60_000) break;
    out += b + "\n\n";
  }
  return out;
}

function extractJson(text: string): {
  voiceSummary: string;
  toneAttributes: string[];
  signaturePhrases: string[];
  exampleSnippets: string[];
  topicalThemes: string[];
  recentlyCovered: { title: string; link: string }[];
  avoid: string[];
  styleGuide: string;
} {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fence ? fence[1]! : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("Model did not return JSON");
    return JSON.parse(candidate.slice(start, end + 1));
  }
}

export function loadCachedProfile(): BrandVoiceProfile | null {
  if (!fs.existsSync(PROFILE_FILE)) return null;
  return JSON.parse(fs.readFileSync(PROFILE_FILE, "utf8")) as BrandVoiceProfile;
}
