import type Anthropic from "@anthropic-ai/sdk";
import type { BrandConfig } from "../config.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";
import { brandSystemPrompt } from "../ai/prompts.js";
import { complete } from "../ai/claude.js";
import type { WeeklyTopic } from "./topic.js";

export interface SmsBlast {
  message: string;
}

export async function generateSms(
  client: Anthropic,
  cfg: BrandConfig,
  profile: BrandVoiceProfile,
  topic: WeeklyTopic,
  blogUrl?: string,
): Promise<SmsBlast> {
  const sys = brandSystemPrompt(profile, cfg);
  const user = `Write this week's SMS blast.

ANGLE: ${topic.angle}
CTA: ${topic.cta}
${blogUrl ? `LINK: ${blogUrl}` : ""}

Constraints:
- Hard cap: ${cfg.content.sms.max_chars} characters total (including link).
- Style: ${cfg.content.sms.style}.
- One idea, one CTA. Plain text. No emoji unless the brand voice uses them.
- End with the standard "Reply STOP to opt out." line.

Return STRICT JSON: { "message": string }`;

  const text = await complete(client, { system: sys, user, maxTokens: 600 });
  const parsed = parseJson<SmsBlast>(text);
  if (parsed.message.length > cfg.content.sms.max_chars) {
    parsed.message = parsed.message.slice(0, cfg.content.sms.max_chars - 1).trimEnd();
  }
  return parsed;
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
