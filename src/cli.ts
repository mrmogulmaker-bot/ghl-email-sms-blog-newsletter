#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { loadBrandConfig, loadEnv } from "./config.js";
import { createAnthropic } from "./ai/claude.js";
import { buildBrandVoice, loadCachedProfile } from "./brand-voice/index.js";
import { runWeekly } from "./pipeline/weekly.js";
import { log } from "./logger.js";

const program = new Command();
program.name("ghl-agent").description("AI marketing automation for GoHighLevel");

program
  .command("learn-brand")
  .description("Crawl configured sources and (re)build the brand voice profile cache")
  .option("--force", "rebuild even if cache exists", false)
  .action(async (opts) => {
    const env = loadEnv();
    const cfg = loadBrandConfig();
    const anthropic = createAnthropic(env.ANTHROPIC_API_KEY);
    await buildBrandVoice(cfg, anthropic, { force: opts.force });
  });

program
  .command("run-weekly")
  .description("Run the weekly content drop: pick topic, write content, publish, send")
  .option("--dry-run", "generate content and write to ./out but skip GHL sends/publishes", false)
  .option("--out <dir>", "output directory for generated artifacts", "out")
  .action(async (opts) => {
    const env = loadEnv();
    const cfg = loadBrandConfig();
    const anthropic = createAnthropic(env.ANTHROPIC_API_KEY);

    let profile = loadCachedProfile();
    if (!profile) {
      log.info("No cached brand voice profile — building one now.");
      profile = await buildBrandVoice(cfg, anthropic, { force: false });
    }

    const stamp = new Date().toISOString().slice(0, 10);
    const outDir = path.resolve(process.cwd(), opts.out, stamp);
    await runWeekly(env, cfg, profile, anthropic, { dryRun: opts.dryRun, outDir });
  });

program
  .command("show-profile")
  .description("Print the cached brand voice profile")
  .action(() => {
    const profile = loadCachedProfile();
    if (!profile) {
      console.log("No cached profile. Run: ghl-agent learn-brand");
      process.exit(1);
    }
    console.log(JSON.stringify(profile, null, 2));
  });

program.parseAsync(process.argv).catch((err: Error) => {
  log.error(err.message);
  process.exit(1);
});
