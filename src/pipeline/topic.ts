import type Anthropic from "@anthropic-ai/sdk";
import type { BrandConfig } from "../config.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";
import { brandSystemPrompt } from "../ai/prompts.js";
import { complete } from "../ai/claude.js";

export interface WeeklyTopic {
  angle: string;
  audienceWin: string;
  hook: string;
  keyPoints: string[];
  cta: string;
}

export async function pickWeeklyTopic(
  client: Anthropic,
  cfg: BrandConfig,
  profile: BrandVoiceProfile,
  history: { titles: string[] },
): Promise<WeeklyTopic> {
  const sys = brandSystemPrompt(profile, cfg);
  const user = `Pick the single best topic for this week's content drop (newsletter + blog + SMS will all derive from it).

Constraints:
- Must be ownable by this brand (one of the topical themes), not generic.
- Must be useful to the audience this week, not evergreen filler.
- Avoid repeating any of these recently-shipped angles:
${history.titles.map((t) => `  - ${t}`).join("\n") || "  (none)"}

Recently published by this brand (avoid duplicating these specifically):
${profile.recentlyCovered.slice(0, 8).map((p) => `  - ${p.title}`).join("\n") || "  (none)"}

Return STRICT JSON:
{
  "angle": string,         // 8-15 word angle the week revolves around
  "audienceWin": string,   // 1 sentence: what the reader walks away able to do
  "hook": string,          // 1-2 sentence opener in your brand voice
  "keyPoints": string[],   // 3-5 bullet ideas the long-form will explore
  "cta": string            // call to action in your voice
}`;

  const text = await complete(client, { system: sys, user, maxTokens: 1500 });
  return parseJson<WeeklyTopic>(text);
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
