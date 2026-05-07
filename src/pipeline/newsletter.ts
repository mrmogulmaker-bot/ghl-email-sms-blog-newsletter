import type Anthropic from "@anthropic-ai/sdk";
import type { BrandConfig } from "../config.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";
import { brandSystemPrompt } from "../ai/prompts.js";
import { complete } from "../ai/claude.js";
import type { WeeklyTopic } from "./topic.js";

export interface Newsletter {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export async function generateNewsletter(
  client: Anthropic,
  cfg: BrandConfig,
  profile: BrandVoiceProfile,
  topic: WeeklyTopic,
  blogUrl?: string,
): Promise<Newsletter> {
  const sys = brandSystemPrompt(profile, cfg);
  const sections = cfg.content.newsletter.sections.map((s) => `- ${s}`).join("\n");
  const user = `Write this week's newsletter.

ANGLE: ${topic.angle}
HOOK: ${topic.hook}
CTA: ${topic.cta}
${blogUrl ? `LINK TO FULL POST: ${blogUrl}` : ""}

Constraints:
- Subject line style: ${cfg.content.newsletter.subject_style}
- Target word count: ~${cfg.content.newsletter.word_count}
- Sections to include (in order):
${sections}

Return STRICT JSON. The html field must be inline-styleable (use simple <p>, <h2>, <ul>, <a> — no <html>, <head>, <body>):
{
  "subject": string,
  "preheader": string,
  "html": string,
  "text": string   // plain-text fallback that mirrors the html
}`;

  const text = await complete(client, { system: sys, user, maxTokens: 4096 });
  return parseJson<Newsletter>(text);
}

function parseJson<T>(text: string): T {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fence ? fence[1]! : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("Model did not return JSON");
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  }
}
