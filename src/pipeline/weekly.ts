import fs from "node:fs";
import path from "node:path";
import pLimit from "p-limit";
import type Anthropic from "@anthropic-ai/sdk";
import type { AppEnv, BrandConfig } from "../config.js";
import { channelsFromEnv } from "../config.js";
import { log } from "../logger.js";
import { GhlClient } from "../ghl/client.js";
import { fetchSmartListContacts, type GhlContact } from "../ghl/contacts.js";
import { sendEmail, sendSms } from "../ghl/messages.js";
import { createBlogPost } from "../ghl/blog.js";
import type { BrandVoiceProfile } from "../brand-voice/index.js";
import { pickWeeklyTopic } from "./topic.js";
import { generateBlogPost } from "./blog-post.js";
import { generateNewsletter } from "./newsletter.js";
import { generateSms } from "./sms-blast.js";
import { appendHistory, loadHistory, recentTitles } from "./history.js";

export interface WeeklyRunOpts {
  dryRun: boolean;
  outDir: string;
}

export async function runWeekly(
  env: AppEnv,
  cfg: BrandConfig,
  profile: BrandVoiceProfile,
  anthropic: Anthropic,
  opts: WeeklyRunOpts,
): Promise<void> {
  const channels = channelsFromEnv(env);
  log.info(`Weekly run starting. channels=${[...channels].join(",")} dryRun=${opts.dryRun}`);

  const history = loadHistory();
  const topic = await pickWeeklyTopic(anthropic, cfg, profile, { titles: recentTitles(history) });
  log.info(`Topic: ${topic.angle}`);

  fs.mkdirSync(opts.outDir, { recursive: true });
  fs.writeFileSync(path.join(opts.outDir, "topic.json"), JSON.stringify(topic, null, 2));

  const ghl = new GhlClient(env);

  // 1) Blog post first so newsletter & SMS can link to it.
  let blogUrl: string | undefined;
  let blogTitle: string | undefined;
  if (channels.has("blog")) {
    if (!env.GHL_BLOG_ID || !env.GHL_BLOG_AUTHOR_ID) {
      log.warn("blog channel enabled but GHL_BLOG_ID / GHL_BLOG_AUTHOR_ID missing — skipping");
    } else {
      const post = await generateBlogPost(anthropic, cfg, profile, topic);
      fs.writeFileSync(path.join(opts.outDir, "blog.json"), JSON.stringify(post, null, 2));
      fs.writeFileSync(path.join(opts.outDir, "blog.html"), post.rawHTML);
      blogTitle = post.title;
      if (opts.dryRun) {
        log.info(`[dry-run] would publish blog: ${post.title}`);
      } else {
        const created = await createBlogPost(ghl, {
          locationId: env.GHL_LOCATION_ID,
          blogId: env.GHL_BLOG_ID,
          authorId: env.GHL_BLOG_AUTHOR_ID,
          title: post.title,
          description: post.metaDescription,
          rawHTML: post.rawHTML,
          urlSlug: post.urlSlug,
          tags: post.tags,
          categories: post.categories,
          status: "PUBLISHED",
        });
        blogUrl = `https://${env.GHL_LOCATION_ID}.msgsndr.com/blog/${created.blogPost.urlSlug}`;
        log.info(`Blog published: ${blogTitle}`);
      }
    }
  }

  // 2) Newsletter & SMS draft (both can reference the blog).
  let newsletterSubject: string | undefined;
  const tasks: Array<() => Promise<void>> = [];

  if (channels.has("email") || channels.has("newsletter")) {
    const nl = await generateNewsletter(anthropic, cfg, profile, topic, blogUrl);
    fs.writeFileSync(path.join(opts.outDir, "newsletter.json"), JSON.stringify(nl, null, 2));
    fs.writeFileSync(path.join(opts.outDir, "newsletter.html"), nl.html);
    newsletterSubject = nl.subject;
    log.info(`Newsletter subject: ${nl.subject}`);

    tasks.push(async () => {
      const contacts = await loadContacts(ghl, env);
      const eligible = contacts.filter((c) => c.email && !c.dnd);
      log.info(`email recipients: ${eligible.length}/${contacts.length}`);
      if (opts.dryRun) {
        log.info(`[dry-run] would email ${eligible.length} contacts`);
        return;
      }
      await fanout(eligible, async (c) => {
        await sendEmail(ghl, {
          contactId: c.id,
          subject: nl.subject,
          html: nl.html,
          fromName: env.GHL_FROM_NAME,
          fromEmail: env.GHL_FROM_EMAIL,
        });
      });
    });
  }

  if (channels.has("sms")) {
    const sms = await generateSms(anthropic, cfg, profile, topic, blogUrl);
    fs.writeFileSync(path.join(opts.outDir, "sms.json"), JSON.stringify(sms, null, 2));
    log.info(`SMS (${sms.message.length} chars): ${sms.message}`);

    tasks.push(async () => {
      const contacts = await loadContacts(ghl, env);
      const eligible = contacts.filter((c) => c.phone && !c.dnd);
      log.info(`sms recipients: ${eligible.length}/${contacts.length}`);
      if (opts.dryRun) {
        log.info(`[dry-run] would SMS ${eligible.length} contacts`);
        return;
      }
      await fanout(eligible, async (c) => {
        await sendSms(ghl, { contactId: c.id, message: sms.message });
      });
    });
  }

  for (const t of tasks) await t();

  if (!opts.dryRun) {
    appendHistory({
      date: new Date().toISOString(),
      topic: topic.angle,
      blogTitle,
      blogUrl,
      newsletterSubject,
      channels: [...channels],
    });
  }

  log.info("Weekly run complete.");
}

async function loadContacts(ghl: GhlClient, env: AppEnv): Promise<GhlContact[]> {
  log.info(`Fetching smart list ${env.GHL_SMART_LIST_ID}...`);
  const contacts = await fetchSmartListContacts(ghl, {
    locationId: env.GHL_LOCATION_ID,
    smartListId: env.GHL_SMART_LIST_ID,
    max: env.MAX_CONTACTS_PER_RUN,
  });
  log.info(`Smart list returned ${contacts.length} contacts`);
  return contacts;
}

async function fanout(contacts: GhlContact[], fn: (c: GhlContact) => Promise<void>): Promise<void> {
  const limit = pLimit(5);
  let ok = 0;
  let fail = 0;
  await Promise.all(
    contacts.map((c) =>
      limit(async () => {
        try {
          await fn(c);
          ok++;
        } catch (e) {
          fail++;
          log.warn(`send failed for ${c.id}: ${(e as Error).message}`);
        }
      }),
    ),
  );
  log.info(`fanout complete: ok=${ok} fail=${fail}`);
}
