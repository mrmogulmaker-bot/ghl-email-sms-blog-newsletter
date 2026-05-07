import type Anthropic from "@anthropic-ai/sdk";
import type { BrandConfig } from "../config.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";
import { brandSystemPrompt } from "../ai/prompts.js";
import { complete } from "../ai/claude.js";
import type { WeeklyTopic } from "./topic.js";

export interface BlogPost {
  title: string;
  metaDescription: string;
  urlSlug: string;
  rawHTML: string;
  tags: string[];
  categories: string[];
}

export async function generateBlogPost(
  client: Anthropic,
  cfg: BrandConfig,
  profile: BrandVoiceProfile,
  topic: WeeklyTopic,
): Promise<BlogPost> {
  const sys = brandSystemPrompt(profile, cfg);
  const user = `Write this week's long-form blog post.

ANGLE: ${topic.angle}
AUDIENCE WIN: ${topic.audienceWin}
KEY POINTS:
${topic.keyPoints.map((p) => `- ${p}`).join("\n")}
CTA: ${topic.cta}

Constraints:
- Target word count: ~${cfg.content.blog.word_count}
- ${cfg.content.blog.seo_focus ? "Optimize for search: keyword-aware H2s, scannable, internal questions answered." : "Prioritize voice over SEO."}
- urlSlug: lowercase, hyphenated, max 6 words, no stopwords-only.
- metaDescription: <=155 chars, value-forward, no clickbait.
- rawHTML: clean semantic HTML using <h1>, <h2>, <p>, <ul>, <ol>, <blockquote>, <a>. No <html>/<body>/<head> wrappers, no inline styles.

Return STRICT JSON:
{
  "title": string,
  "metaDescription": string,
  "urlSlug": string,
  "rawHTML": string,
  "tags": string[],          // 3-6 relevant tags
  "categories": string[]     // 1-2 categories
}`;

  const text = await complete(client, { system: sys, user, maxTokens: 8192 });
  return parseJson<BlogPost>(text);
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
