#!/usr/bin/env node
import { Command } from "commander";
import fs from "node:fs";
import path from "node:path";
import {
  createChannel,
  createCharacter,
  createContent,
  getChannel,
  getContent,
  getDefaultChannel,
  getScheduleForContent,
  listCharacters,
  listChannels,
  listRecentTopics,
  logHistory,
  updateContent,
} from "../db/repo.js";
import { dailyQuotaReport, scheduleContent, zonedTimeToUtcIso } from "../db/scheduler.js";
import { closeDb } from "../db/db.js";
import { buildVoiceover, type Script } from "../tts/voiceover.js";
import { renderSilentVideo, renderThumbnail, renderViralThumbnail } from "../render/render.js";
import { muxFinal } from "../render/mux.js";
import { runComplianceCheck } from "../policy/check.js";
import { runIllustrationCheck } from "../render/illustrationCheck.js";
import { runLocationFlowCheck } from "../render/locationFlowCheck.js";
import { runSceneVarietyCheck } from "../render/sceneVarietyCheck.js";
import { fetchStockPhoto } from "../render/stockPhoto.js";
import { runDurationCheck } from "../render/durationCheck.js";
import { runCreativeDirectorReview } from "../render/creativeDirector.js";
import { runVideoQA } from "../render/videoQA.js";
import { runDeviceAuthFlow, hasStoredToken, getAuthorizedClient } from "../youtube/auth.js";
import { uploadVideo } from "../youtube/upload.js";
import { fetchVideoStats } from "../youtube/analytics.js";
import { setPublicationStatus } from "../db/repo.js";
import type { CharacterVisual } from "../render/remotion/Scene.js";
import type { Expression } from "../render/remotion/characters/Character.js";

const program = new Command();
program.name("cutemotion").description("Cute Motion YouTube Autopilot CLI").version("0.1.0");

function resolveChannel(channelId?: string) {
  const channel = channelId ? getChannel(channelId) : getDefaultChannel();
  if (!channel) {
    console.error("No channel configured yet. Run `cutemotion setup-channel` first.");
    process.exit(1);
  }
  return channel;
}

program
  .command("setup-channel")
  .requiredOption("--name <name>", "channel name")
  .requiredOption("--niche <niche>", "channel niche")
  .requiredOption("--language <language>", "content language, e.g. id or en")
  .requiredOption("--timezone <timezone>", "IANA timezone, e.g. Asia/Jakarta")
  .option("--audience <audience>", "target age range, e.g. 3-7")
  .option("--country <country>", "target country, e.g. ID")
  .option("--brand <brand>", "brand identity summary")
  .option("--visual <visual>", "visual identity / theme summary")
  .option("--storytelling <style>", "storytelling style summary")
  .option("--animation <style>", "animation style summary")
  .option("--voice <voice>", "overall voice identity summary")
  .option("--kids", "mark channel as Made for Kids", false)
  .action((opts) => {
    const channel = createChannel({
      channel_name: opts.name,
      niche: opts.niche,
      target_audience: opts.audience ?? null,
      language: opts.language,
      country: opts.country ?? null,
      timezone: opts.timezone,
      brand_identity: opts.brand ?? null,
      visual_identity: opts.visual ?? null,
      storytelling_style: opts.storytelling ?? null,
      animation_style: opts.animation ?? null,
      voice_identity: opts.voice ?? null,
      is_made_for_kids: opts.kids ? 1 : 0,
    });
    console.log(JSON.stringify(channel, null, 2));
  });

program
  .command("list-channels")
  .action(() => {
    console.log(JSON.stringify(listChannels(), null, 2));
  });

program
  .command("add-character")
  .requiredOption("--name <name>", "unique character name")
  .requiredOption("--shape <shape>", "human|blob|bunny|dino|cloud|fruit")
  .requiredOption("--primary <hex>", "primary color, e.g. #4C8BF5")
  .requiredOption("--secondary <hex>", "secondary color, e.g. #FFD166")
  .requiredOption("--personality <text>", "personality summary")
  .requiredOption("--voice <edgeVoice>", "edge-tts voice id, e.g. id-ID-ArdiNeural")
  .option("--pitch <pitch>", "edge-tts pitch, e.g. +5Hz")
  .option("--rate <rate>", "edge-tts rate, e.g. +0%")
  .option("--habits <text>", "signature quirks / habits")
  .option("--channel <channelId>")
  .action((opts) => {
    const channel = resolveChannel(opts.channel);
    const character = createCharacter({
      channel_id: channel.channel_id,
      character_name: opts.name,
      character_reference: JSON.stringify({ shape: opts.shape }),
      color_palette: JSON.stringify({ primary: opts.primary, secondary: opts.secondary }),
      personality: opts.personality,
      voice_profile: JSON.stringify({ edgeTtsVoice: opts.voice, pitch: opts.pitch ?? "default", rate: opts.rate ?? "default" }),
      habits: opts.habits ?? null,
    });
    console.log(JSON.stringify(character, null, 2));
  });

program
  .command("list-characters")
  .option("--channel <channelId>")
  .action((opts) => {
    const channel = resolveChannel(opts.channel);
    console.log(JSON.stringify(listCharacters(channel.channel_id), null, 2));
  });

program
  .command("recent-topics")
  .option("--channel <channelId>")
  .option("--limit <n>", "", "50")
  .action((opts) => {
    const channel = resolveChannel(opts.channel);
    console.log(JSON.stringify(listRecentTopics(channel.channel_id, Number(opts.limit)), null, 2));
  });

program
  .command("save-script")
  .requiredOption("--type <type>", "landscape|short")
  .requiredOption("--title <title>", "video title")
  .requiredOption("--topic <topic>", "short topic slug, used for duplicate detection")
  .requiredOption("--script-file <path>", "path to script JSON ({ scenes: [...] })")
  .option("--channel <channelId>")
  .action((opts) => {
    if (opts.type !== "landscape" && opts.type !== "short") {
      console.error("--type must be 'landscape' or 'short'");
      process.exit(1);
    }
    const channel = resolveChannel(opts.channel);
    const raw = fs.readFileSync(path.resolve(opts.scriptFile), "utf-8");
    const script: Script = JSON.parse(raw);
    if (!Array.isArray(script.scenes) || script.scenes.length === 0) {
      console.error("script file must contain a non-empty 'scenes' array");
      process.exit(1);
    }

    const knownCharacters = listCharacters(channel.channel_id);
    const speakerNames = new Set(script.scenes.flatMap((s) => s.lines.map((l) => l.speaker)));
    const characterIds = knownCharacters
      .filter((c) => speakerNames.has(c.character_name))
      .map((c) => c.character_id);

    const content = createContent({
      channel_id: channel.channel_id,
      title: opts.title,
      topic: opts.topic,
      content_type: opts.type,
      script: JSON.stringify(script),
      duration_seconds: null,
      character_ids: JSON.stringify(characterIds),
    });
    updateContent(content.content_id, { production_status: "scripted" });
    logHistory({ channel_id: channel.channel_id, content_id: content.content_id, topic: opts.topic, event: "script_saved" });

    const illustrationCheck = runIllustrationCheck(script);
    console.log(`\nIllustration coverage: ${illustrationCheck.status}`);
    illustrationCheck.notes.forEach((n) => console.log(`  ${n}`));

    const locationFlowCheck = runLocationFlowCheck(script);
    console.log(`\nLocation flow check: ${locationFlowCheck.status}`);
    locationFlowCheck.notes.forEach((n) => console.log(`  ${n}`));

    const sceneVarietyCheck = runSceneVarietyCheck(script);
    console.log(`\nScene variety/pacing check: ${sceneVarietyCheck.status}`);
    sceneVarietyCheck.notes.forEach((n) => console.log(`  ${n}`));

    const creativeDirector = runCreativeDirectorReview(script);
    console.log(`\nAI Creative Director review: ${creativeDirector.status}`);
    creativeDirector.notes.forEach((n) => console.log(`  ${n}`));
    for (const f of creativeDirector.findings) {
      console.log(`  [${f.severity}/${f.category}] scene ${f.sceneNumber}: ${f.problem}`);
      console.log(`    -> ${f.correction}`);
    }

    console.log(JSON.stringify(getContent(content.content_id), null, 2));
  });

function loadCharacterVisuals(channelId: string): Record<string, CharacterVisual> {
  const out: Record<string, CharacterVisual> = {};
  for (const c of listCharacters(channelId)) {
    const ref = c.character_reference ? JSON.parse(c.character_reference) : {};
    const palette = c.color_palette ? JSON.parse(c.color_palette) : { primary: "#999999", secondary: "#CCCCCC" };
    out[c.character_name] = {
      primary: palette.primary,
      secondary: palette.secondary,
      shape: ref.shape ?? "blob",
    };
  }
  return out;
}

function scriptDefaultVoice(script: Script, channelId: string): string {
  const narratorLine = script.scenes.flatMap((s) => s.lines).find((l) => l.speaker === "narrator" && l.voice);
  if (narratorLine?.voice) return narratorLine.voice;
  const chars = listCharacters(channelId);
  for (const c of chars) {
    if (c.voice_profile) {
      const vp = JSON.parse(c.voice_profile);
      if (vp.edgeTtsVoice) return vp.edgeTtsVoice;
    }
  }
  return "en-US-AriaNeural";
}

function pickMostFrequentSpeaker(script: Script, characters: Record<string, CharacterVisual>): string | undefined {
  const counts: Record<string, number> = {};
  for (const scene of script.scenes) {
    for (const line of scene.lines) {
      if (line.speaker !== "narrator" && characters[line.speaker]) {
        counts[line.speaker] = (counts[line.speaker] ?? 0) + 1;
      }
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}

interface ProduceOptions {
  music?: string;
  dataDir: string;
  thumbnailText?: string;
  thumbnailCharacter?: string;
  thumbnailExpression: Expression;
}

class ProduceBlockedError extends Error {}

/**
 * The shared core of `produce`: compliance check -> voice-over -> render ->
 * mux -> thumbnail. Used both by the standalone `produce` command and by
 * `publish`'s single-command pipeline. Throws `ProduceBlockedError` if the
 * compliance check blocks the content (never partially produces/uploads
 * blocked content).
 */
async function runProduce(contentId: string, opts: ProduceOptions) {
  const content = getContent(contentId);
  if (!content) throw new Error(`content not found: ${contentId}`);
  const channel = getChannel(content.channel_id)!;
  const script: Script = JSON.parse(content.script!);

  const compliance = runComplianceCheck(script);
  updateContent(content.content_id, {
    compliance_status: compliance.status,
    compliance_notes: compliance.notes.join(" | "),
  });
  console.log(`Compliance check: ${compliance.status}`);
  compliance.notes.forEach((n) => console.log(`  - ${n}`));
  if (compliance.status === "blocked") {
    updateContent(content.content_id, { production_status: "failed" });
    throw new ProduceBlockedError("BLOCKED by compliance check - production halted, nothing will be rendered or uploaded.");
  }

  const illustrationCheck = runIllustrationCheck(script);
  console.log(`Illustration coverage: ${illustrationCheck.status}`);
  illustrationCheck.notes.forEach((n) => console.log(`  ${n}`));

  const locationFlowCheck = runLocationFlowCheck(script);
  console.log(`Location flow check: ${locationFlowCheck.status}`);
  locationFlowCheck.notes.forEach((n) => console.log(`  ${n}`));

  const sceneVarietyCheck = runSceneVarietyCheck(script);
  console.log(`Scene variety/pacing check: ${sceneVarietyCheck.status}`);
  sceneVarietyCheck.notes.forEach((n) => console.log(`  ${n}`));

  // AI Creative Director: a deterministic, scene-specific storytelling/
  // visual/motion/editing review that runs on the real storyboard before
  // anything is rendered (see src/render/creativeDirector.ts for what it
  // actually checks and why it's deterministic rather than a vague
  // "make it better" pass). REJECTED (a critical finding - e.g. the ending
  // literally repeating the opening cutaway) halts production the same
  // way a compliance block does; NEEDS_REVISION only warns and continues,
  // matching how every other check in this pipeline already behaves.
  const creativeDirector = runCreativeDirectorReview(script);
  console.log(`\nAI Creative Director review: ${creativeDirector.status}`);
  creativeDirector.notes.forEach((n) => console.log(`  ${n}`));
  for (const f of creativeDirector.findings) {
    console.log(`  [${f.severity}/${f.category}] scene ${f.sceneNumber}: ${f.problem}`);
    console.log(`    -> ${f.correction}`);
  }
  if (creativeDirector.status === "REJECTED") {
    updateContent(content.content_id, { production_status: "failed" });
    throw new ProduceBlockedError(
      "REJECTED by the AI Creative Director review - a critical storytelling/visual issue (see findings above) must be fixed in the script before producing. Rewrite the flagged scene(s) and re-run."
    );
  }

  const outDir = path.resolve(opts.dataDir, "render", content.content_id);
  fs.mkdirSync(outDir, { recursive: true });

  console.log("STEP 7 - generating voice-over...");
  const defaultVoice = scriptDefaultVoice(script, channel.channel_id);
  const timeline = await buildVoiceover(content.content_id, script, defaultVoice, path.resolve(opts.dataDir, "audio", content.content_id));
  updateContent(content.content_id, { production_status: "voiced", duration_seconds: Math.round(timeline.totalDurationMs / 1000) });
  console.log(`  voice-over ready: ${(timeline.totalDurationMs / 1000).toFixed(1)}s, ${timeline.scenes.length} scenes`);

  const durationCheck = runDurationCheck(timeline.totalDurationMs, content.content_type);
  console.log(`Duration check (${content.content_type}): ${durationCheck.status}`);
  durationCheck.notes.forEach((n) => console.log(`  ${n}`));

  const photoScenes = timeline.scenes.filter((s) => s.shotType === "cutaway" && s.realPhotoQuery);
  if (photoScenes.length > 0) {
    console.log("STEP 6b - fetching real reference photos (free, no-license-required, via Openverse)...");
    const publicDir = path.resolve(process.cwd(), "public");
    for (const scene of photoScenes) {
      const result = await fetchStockPhoto(scene.realPhotoQuery!, publicDir, `${content.content_id}-${scene.sceneNumber}`);
      if (result) {
        scene.stockPhotoFile = result.publicPath;
        console.log(`  scene ${scene.sceneNumber}: real photo for "${scene.realPhotoQuery}" (${result.credit ?? "public domain"})`);
      } else {
        console.log(`  scene ${scene.sceneNumber}: no free/no-license photo found for "${scene.realPhotoQuery}" - using drawn illustration instead`);
      }
    }
  }

  console.log("STEP 5/6 - rendering animation...");
  const characters = loadCharacterVisuals(channel.channel_id);
  const silentVideo = path.join(outDir, "video_silent.mp4");
  await renderSilentVideo(timeline, characters, silentVideo, content.content_type, `${content.topic} ${channel.niche}`);
  updateContent(content.content_id, { production_status: "rendered" });
  console.log(`  silent render done: ${silentVideo}`);

  console.log("STEP 8 - editing (mux voice-over + captions)...");
  const finalVideo = path.join(outDir, "final.mp4");
  await muxFinal(silentVideo, timeline.voiceoverFile, timeline.srtFile, finalVideo, opts.music);
  updateContent(content.content_id, { production_status: "edited" });
  console.log(`  final video: ${finalVideo}`);

  console.log("STEP 9 - thumbnail...");
  const thumbnail = path.join(outDir, "thumbnail.png");
  if (opts.thumbnailText) {
    const charName = opts.thumbnailCharacter ?? pickMostFrequentSpeaker(script, characters);
    const firstScene = script.scenes[0];
    await renderViralThumbnail(
      {
        character: charName && characters[charName] ? characters[charName] : null,
        expression: opts.thumbnailExpression,
        environment: firstScene?.environment,
        background: firstScene?.background,
        lighting: firstScene?.lighting,
        text: opts.thumbnailText,
      },
      thumbnail,
      content.content_type
    );
    console.log(
      charName && characters[charName]
        ? `  viral thumbnail (featuring ${charName}): ${thumbnail}`
        : `  viral thumbnail (illustration-only, no character): ${thumbnail}`
    );
  } else {
    const midpointMs = script.scenes.length > 1 ? timeline.scenes[Math.floor(timeline.scenes.length / 2)].startMs + 200 : 200;
    await renderThumbnail(timeline, characters, midpointMs, thumbnail, content.content_type, `${content.topic} ${channel.niche}`);
    console.log(`  plain mid-scene thumbnail (pass --thumbnail-text for a CTR-oriented one): ${thumbnail}`);
  }

  console.log("STEP 10 - automated video QA...");
  const videoQA = await runVideoQA(finalVideo, timeline.srtFile, content.content_type);
  console.log(`Video QA: ${videoQA.status}`);
  videoQA.checks.forEach((c) => console.log(`  [${c.status}] ${c.name}: ${c.detail}`));
  fs.writeFileSync(path.join(outDir, "qa_report.json"), JSON.stringify({ creativeDirector, videoQA }, null, 2));
  if (videoQA.status === "REJECTED") {
    // A real decode/dimension/empty-output failure - not just a stylistic
    // warning - so this one DOES block, mirroring the compliance check.
    // NEEDS_REVISION, like every other check here, only warns and logs.
    updateContent(content.content_id, { production_status: "failed" });
    throw new ProduceBlockedError(
      "REJECTED by automated video QA - the rendered file itself is broken (failed to decode, wrong dimensions, or empty). See qa_report.json. Nothing will be uploaded."
    );
  }

  updateContent(content.content_id, { production_status: "ready" });
  logHistory({ channel_id: channel.channel_id, content_id: content.content_id, event: "produced", detail: finalVideo });
  console.log("\nProduction complete. production_status=ready, compliance_status=" + compliance.status);

  return {
    finalVideo,
    thumbnail,
    srt: timeline.srtFile,
    durationSeconds: Math.round(timeline.totalDurationMs / 1000),
    complianceStatus: compliance.status,
    illustrationCoverage: illustrationCheck.status,
    sceneVarietyCheck: sceneVarietyCheck.status,
    locationFlowCheck: locationFlowCheck.status,
    durationCheck: durationCheck.status,
    creativeDirectorStatus: creativeDirector.status,
    videoQAStatus: videoQA.status,
  };
}

program
  .command("produce")
  .requiredOption("--content-id <id>", "content_id from save-script")
  .option("--music <file>", "optional licensed background-music file to mix in at low volume")
  .option("--data-dir <dir>", "working directory for audio/render output", "data")
  .option(
    "--thumbnail-text <text>",
    "short bold caption (2-5 words) for a CTR-oriented thumbnail, e.g. 'BUNGA AJAIB!?'. Omit to fall back to a plain mid-scene screenshot."
  )
  .option("--thumbnail-character <name>", "character to feature on the thumbnail; defaults to the most frequent speaker")
  .option("--thumbnail-expression <expr>", "happy|curious|surprised|neutral", "surprised")
  .action(async (opts) => {
    try {
      const result = await runProduce(opts.contentId, opts);
      console.log(JSON.stringify(result, null, 2));
    } catch (err) {
      console.error(String((err as Error).message));
      closeDb();
      process.exit(1);
    }
    closeDb();
  });

program
  .command("render-thumbnail")
  .description("Iterate on a CTR-oriented thumbnail without re-running the whole production")
  .requiredOption("--content-id <id>")
  .requiredOption("--text <text>", "short bold caption (2-5 words), e.g. 'BUNGA AJAIB!?'")
  .option("--character <name>", "character to feature; defaults to the most frequent speaker")
  .option("--expression <expr>", "happy|curious|surprised|neutral", "surprised")
  .option("--data-dir <dir>", "", "data")
  .option("--out <path>", "output png path; defaults to data/render/<id>/thumbnail.png")
  .action(async (opts) => {
    const content = getContent(opts.contentId);
    if (!content) {
      console.error(`content not found: ${opts.contentId}`);
      process.exit(1);
    }
    const channel = getChannel(content.channel_id)!;
    const characters = loadCharacterVisuals(channel.channel_id);
    const script: Script = JSON.parse(content.script!);
    const charName = opts.character ?? pickMostFrequentSpeaker(script, characters);
    const firstScene = script.scenes[0];
    const outFile = opts.out ?? path.join(path.resolve(opts.dataDir, "render", content.content_id), "thumbnail.png");
    fs.mkdirSync(path.dirname(outFile), { recursive: true });

    await renderViralThumbnail(
      {
        character: charName && characters[charName] ? characters[charName] : null,
        expression: opts.expression,
        environment: firstScene?.environment,
        background: firstScene?.background,
        lighting: firstScene?.lighting,
        text: opts.text,
      },
      outFile,
      content.content_type
    );
    console.log(JSON.stringify({ thumbnail: outFile, character: charName }, null, 2));
    closeDb();
  });

program
  .command("schedule")
  .requiredOption("--content-id <id>")
  .action(async (opts) => {
    const content = getContent(opts.contentId);
    if (!content) {
      console.error(`content not found: ${opts.contentId}`);
      process.exit(1);
    }
    try {
      const schedule = await scheduleContent(content);
      console.log(JSON.stringify(schedule, null, 2));
    } catch (err) {
      console.error(String((err as Error).message));
      process.exit(1);
    }
  });

program
  .command("status")
  .option("--channel <channelId>")
  .option("--date <date>", "YYYY-MM-DD, defaults to today in channel timezone")
  .action((opts) => {
    const channel = resolveChannel(opts.channel);
    console.log(JSON.stringify(dailyQuotaReport(channel.channel_id, channel.timezone, opts.date), null, 2));
  });

function buildReport(contentId: string) {
  const content = getContent(contentId);
  if (!content) throw new Error(`content not found: ${contentId}`);
  const channel = getChannel(content.channel_id)!;
  const schedule = getScheduleForContent(content.content_id);
  return {
    CHANNEL: channel.channel_name,
    CONTENT: {
      title: content.title,
      content_type: content.content_type,
      duration_seconds: content.duration_seconds,
      topic: content.topic,
    },
    PRODUCTION: { production_status: content.production_status },
    COMPLIANCE: { compliance_status: content.compliance_status, notes: content.compliance_notes },
    UPLOAD: {
      upload_status: content.youtube_video_id ? "uploaded" : "not uploaded",
      youtube_video_id: content.youtube_video_id,
      youtube_url: content.youtube_url,
    },
    SCHEDULER: schedule
      ? {
          scheduled_date: schedule.scheduled_date,
          scheduled_time: schedule.scheduled_time,
          timezone: schedule.timezone,
          publication_status: schedule.publication_status,
        }
      : "not scheduled",
  };
}

program
  .command("report")
  .requiredOption("--content-id <id>")
  .action((opts) => {
    try {
      console.log(JSON.stringify(buildReport(opts.contentId), null, 2));
    } catch (err) {
      console.error(String((err as Error).message));
      process.exit(1);
    }
  });

program
  .command("youtube-device-auth")
  .description("Authorize this bot against a YouTube channel (device-code flow, no browser needed here)")
  .action(async () => {
    await runDeviceAuthFlow();
  });

interface UploadOptions {
  description?: string;
  tags?: string;
  categoryId: string;
  privacy: "private" | "unlisted" | "public";
  publishAt?: string;
  playlist?: string;
  dataDir: string;
}

/**
 * The shared core of `upload`: used both by the standalone `upload` command
 * and by `publish`. Refuses anything not `ready`/`pass`, and never invents
 * a success result - it only returns what the YouTube API actually gave back.
 */
async function runUpload(contentId: string, opts: UploadOptions) {
  if (!hasStoredToken()) {
    throw new Error("Not authorized yet. Run: cutemotion youtube-device-auth");
  }
  const content = getContent(contentId);
  if (!content) throw new Error(`content not found: ${contentId}`);
  if (content.production_status !== "ready" || content.compliance_status !== "pass") {
    throw new Error(
      `refusing to upload: production_status=${content.production_status}, compliance_status=${content.compliance_status} (must be ready/pass)`
    );
  }
  const channel = getChannel(content.channel_id)!;
  const outDir = path.resolve(opts.dataDir, "render", content.content_id);
  const videoFile = path.join(outDir, "final.mp4");
  const thumbnailFile = path.join(outDir, "thumbnail.png");
  if (!fs.existsSync(videoFile)) {
    throw new Error(`final video not found at ${videoFile} - run \`produce\` first`);
  }

  const result = await uploadVideo(videoFile, fs.existsSync(thumbnailFile) ? thumbnailFile : undefined, {
    title: content.title ?? "Untitled",
    description: opts.description ?? content.topic ?? "",
    tags: opts.tags ? String(opts.tags).split(",").map((t: string) => t.trim()) : [],
    categoryId: opts.categoryId,
    privacyStatus: opts.privacy,
    publishAt: opts.publishAt,
    madeForKids: channel.is_made_for_kids === 1,
    playlistId: opts.playlist,
  });

  updateContent(content.content_id, {
    production_status: "uploaded",
    youtube_video_id: result.videoId,
    youtube_url: result.videoUrl,
  });
  const schedule = getScheduleForContent(content.content_id);
  if (schedule) setPublicationStatus(schedule.schedule_id, "published");
  logHistory({ channel_id: channel.channel_id, content_id: content.content_id, event: "uploaded", detail: result.videoUrl });

  return result;
}

program
  .command("upload")
  .requiredOption("--content-id <id>", "content_id that has already been produced (production_status=ready)")
  .option("--description <text>", "video description; defaults to the topic")
  .option("--tags <csv>", "comma-separated tags")
  .option("--category-id <id>", "YouTube category id", "1")
  .option("--privacy <status>", "private|unlisted|public (ignored if --publish-at is set)", "private")
  .option("--publish-at <iso>", "ISO 8601 UTC timestamp to schedule the publish; omit to use --privacy as-is")
  .option("--playlist <id>", "playlist id to add the video to")
  .option("--data-dir <dir>", "working directory used by `produce`", "data")
  .action(async (opts) => {
    try {
      const result = await runUpload(opts.contentId, opts);
      console.log(JSON.stringify(result, null, 2));
    } catch (err) {
      console.error(String((err as Error).message));
      process.exit(1);
    }
  });

interface PublishOptions {
  type: "landscape" | "short";
  title: string;
  topic: string;
  scriptFile: string;
  channel?: string;
  music?: string;
  dataDir: string;
  thumbnailText?: string;
  thumbnailCharacter?: string;
  thumbnailExpression: Expression;
  description?: string;
  tags?: string;
  categoryId: string;
  privacy: "private" | "unlisted" | "public";
  playlist?: string;
}

program
  .command("publish")
  .description(
    "One command, start to finish: save the script, produce (compliance -> voice-over -> render -> mux -> thumbnail), " +
      "book the next free schedule slot, and upload to YouTube if authorized - all in a single process."
  )
  .requiredOption("--type <type>", "landscape|short")
  .requiredOption("--title <title>", "video title (already the winning candidate from the viral-title step)")
  .requiredOption("--topic <topic>", "short topic slug, used for duplicate detection")
  .requiredOption("--script-file <path>", "path to script JSON ({ scenes: [...] })")
  .requiredOption("--thumbnail-text <text>", "short bold caption (2-5 words) for the CTR-oriented thumbnail")
  .option("--thumbnail-character <name>", "character to feature on the thumbnail; defaults to the most frequent speaker")
  .option("--thumbnail-expression <expr>", "happy|curious|surprised|neutral", "surprised")
  .option("--channel <channelId>")
  .option("--music <file>", "optional licensed background-music file to mix in at low volume")
  .option("--data-dir <dir>", "working directory for audio/render output", "data")
  .option("--description <text>", "YouTube description; defaults to the topic")
  .option("--tags <csv>", "comma-separated YouTube tags")
  .option("--category-id <id>", "YouTube category id", "1")
  .option("--privacy <status>", "private|unlisted|public, used only if upload ends up not time-scheduled", "private")
  .option("--playlist <id>", "playlist id to add the video to")
  .action(async (opts: PublishOptions) => {
    if (opts.type !== "landscape" && opts.type !== "short") {
      console.error("--type must be 'landscape' or 'short'");
      process.exit(1);
    }
    const channel = resolveChannel(opts.channel);

    console.log("=== 1/4 save-script ===");
    const raw = fs.readFileSync(path.resolve(opts.scriptFile), "utf-8");
    const script: Script = JSON.parse(raw);
    if (!Array.isArray(script.scenes) || script.scenes.length === 0) {
      console.error("script file must contain a non-empty 'scenes' array");
      process.exit(1);
    }
    const knownCharacters = listCharacters(channel.channel_id);
    const speakerNames = new Set(script.scenes.flatMap((s) => s.lines.map((l) => l.speaker)));
    const characterIds = knownCharacters.filter((c) => speakerNames.has(c.character_name)).map((c) => c.character_id);
    let content = createContent({
      channel_id: channel.channel_id,
      title: opts.title,
      topic: opts.topic,
      content_type: opts.type,
      script: JSON.stringify(script),
      duration_seconds: null,
      character_ids: JSON.stringify(characterIds),
    });
    updateContent(content.content_id, { production_status: "scripted" });
    logHistory({ channel_id: channel.channel_id, content_id: content.content_id, topic: opts.topic, event: "script_saved" });
    console.log(`content_id: ${content.content_id}`);

    console.log("\n=== 2/4 produce ===");
    let produced;
    try {
      produced = await runProduce(content.content_id, opts);
    } catch (err) {
      if (err instanceof ProduceBlockedError) {
        console.error(err.message);
        console.log("\n" + JSON.stringify(buildReport(content.content_id), null, 2));
        closeDb();
        process.exit(1);
      }
      throw err;
    }
    if (produced.complianceStatus === "needs_revision") {
      console.error(
        "\ncompliance_status=needs_revision - stopping before schedule/upload. Review compliance_notes, " +
          "rewrite the script if needed, and re-run `publish` on a fresh script rather than forcing this one through."
      );
      console.log("\n" + JSON.stringify(buildReport(content.content_id), null, 2));
      closeDb();
      process.exit(1);
    }

    console.log("\n=== 3/4 schedule ===");
    content = getContent(content.content_id)!;
    const schedule = await scheduleContent(content);
    console.log(JSON.stringify(schedule, null, 2));

    console.log("\n=== 4/4 upload ===");
    if (!hasStoredToken()) {
      console.log(
        "YouTube not authorized yet - stopping here. The video is produced and locally scheduled " +
          `(${produced.finalVideo}). Run \`cutemotion youtube-device-auth\` once credentials are set up, ` +
          `then \`cutemotion upload --content-id ${content.content_id} --publish-at ${zonedTimeToUtcIso(
            schedule.scheduled_date,
            schedule.scheduled_time,
            schedule.timezone
          )}\`.`
      );
    } else {
      const publishAt = zonedTimeToUtcIso(schedule.scheduled_date, schedule.scheduled_time, schedule.timezone);
      const result = await runUpload(content.content_id, {
        description: opts.description,
        tags: opts.tags,
        categoryId: opts.categoryId,
        privacy: opts.privacy,
        publishAt,
        playlist: opts.playlist,
        dataDir: opts.dataDir,
      });
      console.log(JSON.stringify(result, null, 2));
    const renderDir = path.resolve(opts.dataDir, "render", content.content_id);
    const audioDir = path.resolve(opts.dataDir, "audio", content.content_id);
    for (const dir of [renderDir, audioDir]) {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
        console.log(`  cleaned up local output: ${dir}`);
      }
    }
    }

    console.log("\n=== final report ===");
    console.log(JSON.stringify(buildReport(content.content_id), null, 2));
    closeDb();
  });

program
  .command("analytics")
  .description(
    "Fetch current views/likes/comments for a published piece of content and log them to production_history " +
      "(Section 12 - foundational only: see src/youtube/analytics.ts for exactly what this does and does not " +
      "cover; true CTR/impressions/retention need a YouTube Analytics API scope not yet authorized)."
  )
  .requiredOption("--content-id <id>")
  .action(async (opts) => {
    const content = getContent(opts.contentId);
    if (!content) {
      console.error(`content not found: ${opts.contentId}`);
      process.exit(1);
    }
    if (!content.youtube_video_id) {
      console.error(`content ${opts.contentId} has no youtube_video_id yet - it hasn't been uploaded.`);
      process.exit(1);
    }
    if (!hasStoredToken()) {
      console.error("No YouTube token found - run `cutemotion youtube-device-auth` first.");
      process.exit(1);
    }
    const auth = getAuthorizedClient();
    const stats = await fetchVideoStats(auth, content.youtube_video_id);
    console.log(JSON.stringify(stats, null, 2));
    logHistory({
      channel_id: content.channel_id,
      content_id: content.content_id,
      event: "analytics_snapshot",
      detail: JSON.stringify(stats),
    });
    closeDb();
  });

program.parseAsync(process.argv).then(() => closeDb());
