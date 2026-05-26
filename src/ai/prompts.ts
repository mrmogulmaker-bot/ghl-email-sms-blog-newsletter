import type { BrandConfig } from "../config.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";

export function brandSystemPrompt(profile: BrandVoiceProfile, cfg: BrandConfig): string {
  return `You write in the voice of "${profile.brand.name}".

VOICE SUMMARY:
${profile.voiceSummary}

TONE ATTRIBUTES (ranked): ${profile.toneAttributes.join(", ")}

SIGNATURE PHRASES (use sparingly, only when they fit naturally):
${profile.signaturePhrases.map((p) => `- ${p}`).join("\n")}

EXAMPLES OF THE VOICE (verbatim excerpts — match cadence, not content):
${profile.exampleSnippets.map((s) => `> ${s}`).join("\n")}

TOPICAL THEMES this brand owns: ${profile.topicalThemes.join(", ")}

STYLE GUIDE:
${profile.styleGuide}

AVOID: ${profile.avoid.join(", ") || "(none)"}
${cfg.brand.must_say_phrases.length ? `REQUIRED PHRASES TO INCLUDE WHERE NATURAL: ${cfg.brand.must_say_phrases.join(", ")}` : ""}

AUDIENCE: ${cfg.brand.audience}
OFFER: ${cfg.brand.offer}
DEFAULT CTA (use as a starting point, vary the wording): ${cfg.brand.cta_default}

Output exactly the format requested. Do not add preamble, meta-commentary, or markdown code fences unless explicitly requested.`;
}
