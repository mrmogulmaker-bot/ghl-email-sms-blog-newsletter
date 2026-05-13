import fs from "node:fs";
import path from "node:path";
import "dotenv/config";
import YAML from "yaml";
import { z } from "zod";

const BrandConfigSchema = z.object({
  brand: z.object({
    name: z.string(),
    audience: z.string(),
    offer: z.string(),
    do_not_say: z.array(z.string()).default([]),
    must_say_phrases: z.array(z.string()).default([]),
    cta_default: z.string().default(""),
  }),
  sources: z.object({
    websites: z.array(z.string().url()).default([]),
    rss: z.array(z.string().url()).default([]),
    profiles: z.array(z.string().url()).default([]),
  }),
  content: z.object({
    newsletter: z.object({
      subject_style: z.string(),
      word_count: z.number().int().positive(),
      sections: z.array(z.string()),
    }),
    blog: z.object({
      word_count: z.number().int().positive(),
      seo_focus: z.boolean().default(true),
    }),
    sms: z.object({
      max_chars: z.number().int().positive(),
      style: z.string(),
    }),
  }),
});

export type BrandConfig = z.infer<typeof BrandConfigSchema>;

const EnvSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1),
  GHL_PIT: z.string().min(1),
  GHL_LOCATION_ID: z.string().min(1),
  GHL_API_VERSION: z.string().default("2021-07-28"),
  GHL_FROM_NAME: z.string().min(1),
  GHL_FROM_EMAIL: z.string().email(),
  GHL_SMART_LIST_ID: z.string().min(1),
  GHL_BLOG_ID: z.string().optional().default(""),
  GHL_BLOG_AUTHOR_ID: z.string().optional().default(""),
  WEEKLY_CHANNELS: z.string().default("email,blog,newsletter"),
  MAX_CONTACTS_PER_RUN: z.coerce.number().int().positive().default(2000),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(): AppEnv {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment:\n${issues}`);
  }
  return parsed.data;
}

export function loadBrandConfig(file = "brand.config.yaml"): BrandConfig {
  const full = path.resolve(process.cwd(), file);
  if (!fs.existsSync(full)) {
    throw new Error(
      `Brand config not found at ${full}. Copy brand.config.example.yaml to brand.config.yaml and edit.`,
    );
  }
  const raw = fs.readFileSync(full, "utf8");
  const parsed = BrandConfigSchema.safeParse(YAML.parse(raw));
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid brand config:\n${issues}`);
  }
  return parsed.data;
}

export function channelsFromEnv(env: AppEnv): Set<"email" | "sms" | "blog" | "newsletter"> {
  const allowed = new Set(["email", "sms", "blog", "newsletter"] as const);
  const set = new Set<"email" | "sms" | "blog" | "newsletter">();
  for (const raw of env.WEEKLY_CHANNELS.split(",").map((s) => s.trim()).filter(Boolean)) {
    if ((allowed as Set<string>).has(raw)) {
      set.add(raw as "email" | "sms" | "blog" | "newsletter");
    }
  }
  return set;
}
