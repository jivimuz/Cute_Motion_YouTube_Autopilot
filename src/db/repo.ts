import { randomUUID } from "node:crypto";
import { getDb } from "./db.js";
import type {
  ChannelProfile,
  CharacterRecord,
  ContentRecord,
  ContentType,
  ScheduleRecord,
} from "./types.js";

// ---------- channels ----------

export function createChannel(input: Omit<ChannelProfile, "channel_id">): ChannelProfile {
  const db = getDb();
  const channel_id = randomUUID();
  db.prepare(
    `INSERT INTO channels
      (channel_id, channel_name, niche, target_audience, language, country, timezone,
       brand_identity, visual_identity, storytelling_style, animation_style, voice_identity, is_made_for_kids)
     VALUES (@channel_id, @channel_name, @niche, @target_audience, @language, @country, @timezone,
       @brand_identity, @visual_identity, @storytelling_style, @animation_style, @voice_identity, @is_made_for_kids)`
  ).run({ channel_id, ...input });
  return getChannel(channel_id)!;
}

export function getChannel(channel_id: string): ChannelProfile | undefined {
  return getDb().prepare(`SELECT * FROM channels WHERE channel_id = ?`).get(channel_id) as
    | ChannelProfile
    | undefined;
}

export function getDefaultChannel(): ChannelProfile | undefined {
  // Single-channel-per-repo convention: most recently created channel.
  return getDb()
    .prepare(`SELECT * FROM channels ORDER BY created_at DESC LIMIT 1`)
    .get() as ChannelProfile | undefined;
}

export function listChannels(): ChannelProfile[] {
  return getDb().prepare(`SELECT * FROM channels ORDER BY created_at DESC`).all() as ChannelProfile[];
}

// ---------- characters ----------

export function createCharacter(input: Omit<CharacterRecord, "character_id">): CharacterRecord {
  const db = getDb();
  const character_id = randomUUID();
  db.prepare(
    `INSERT INTO characters
      (character_id, channel_id, character_name, character_reference, color_palette, personality, voice_profile, habits)
     VALUES (@character_id, @channel_id, @character_name, @character_reference, @color_palette, @personality, @voice_profile, @habits)`
  ).run({ character_id, ...input });
  return getCharacter(character_id)!;
}

export function getCharacter(character_id: string): CharacterRecord | undefined {
  return getDb().prepare(`SELECT * FROM characters WHERE character_id = ?`).get(character_id) as
    | CharacterRecord
    | undefined;
}

export function getCharacterByName(
  channel_id: string,
  character_name: string
): CharacterRecord | undefined {
  return getDb()
    .prepare(`SELECT * FROM characters WHERE channel_id = ? AND character_name = ?`)
    .get(channel_id, character_name) as CharacterRecord | undefined;
}

export function listCharacters(channel_id: string): CharacterRecord[] {
  return getDb()
    .prepare(`SELECT * FROM characters WHERE channel_id = ? ORDER BY created_at ASC`)
    .all(channel_id) as CharacterRecord[];
}

// ---------- content ----------

export function createContent(
  input: Omit<
    ContentRecord,
    "content_id" | "production_status" | "compliance_status" | "compliance_notes" | "youtube_video_id" | "youtube_url"
  >
): ContentRecord {
  const db = getDb();
  const content_id = randomUUID();
  db.prepare(
    `INSERT INTO content
      (content_id, channel_id, title, topic, content_type, script, duration_seconds, character_ids)
     VALUES (@content_id, @channel_id, @title, @topic, @content_type, @script, @duration_seconds, @character_ids)`
  ).run({ content_id, ...input });
  return getContent(content_id)!;
}

export function getContent(content_id: string): ContentRecord | undefined {
  return getDb().prepare(`SELECT * FROM content WHERE content_id = ?`).get(content_id) as
    | ContentRecord
    | undefined;
}

export function updateContent(
  content_id: string,
  patch: Partial<Omit<ContentRecord, "content_id">>
): ContentRecord {
  const db = getDb();
  const existing = getContent(content_id);
  if (!existing) throw new Error(`content not found: ${content_id}`);
  const merged = { ...existing, ...patch };
  db.prepare(
    `UPDATE content SET
      title = @title, topic = @topic, script = @script, duration_seconds = @duration_seconds,
      character_ids = @character_ids, production_status = @production_status,
      compliance_status = @compliance_status, compliance_notes = @compliance_notes,
      youtube_video_id = @youtube_video_id, youtube_url = @youtube_url,
      updated_at = datetime('now')
     WHERE content_id = @content_id`
  ).run(merged);
  return getContent(content_id)!;
}

export function listRecentTopics(channel_id: string, limit = 50): string[] {
  const rows = getDb()
    .prepare(
      `SELECT topic FROM content WHERE channel_id = ? AND topic IS NOT NULL ORDER BY created_at DESC LIMIT ?`
    )
    .all(channel_id, limit) as { topic: string }[];
  return rows.map((r) => r.topic);
}

// ---------- schedules ----------

export function countScheduledOnDate(
  channel_id: string,
  scheduled_date: string,
  content_type: ContentType
): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n
       FROM schedules s
       JOIN content c ON c.content_id = s.content_id
       WHERE c.channel_id = ? AND s.scheduled_date = ? AND s.content_type = ?
         AND s.publication_status IN ('scheduled', 'published')`
    )
    .get(channel_id, scheduled_date, content_type) as { n: number };
  return row.n;
}

export function insertSchedule(input: Omit<ScheduleRecord, "schedule_id">): ScheduleRecord {
  const db = getDb();
  const schedule_id = randomUUID();
  db.prepare(
    `INSERT INTO schedules (schedule_id, content_id, content_type, scheduled_date, scheduled_time, timezone, publication_status)
     VALUES (@schedule_id, @content_id, @content_type, @scheduled_date, @scheduled_time, @timezone, @publication_status)`
  ).run({ schedule_id, ...input });
  return getSchedule(schedule_id)!;
}

export function getSchedule(schedule_id: string): ScheduleRecord | undefined {
  return getDb().prepare(`SELECT * FROM schedules WHERE schedule_id = ?`).get(schedule_id) as
    | ScheduleRecord
    | undefined;
}

export function getScheduleForContent(content_id: string): ScheduleRecord | undefined {
  return getDb().prepare(`SELECT * FROM schedules WHERE content_id = ?`).get(content_id) as
    | ScheduleRecord
    | undefined;
}

export function setPublicationStatus(
  schedule_id: string,
  publication_status: ScheduleRecord["publication_status"]
): void {
  getDb()
    .prepare(`UPDATE schedules SET publication_status = ? WHERE schedule_id = ?`)
    .run(publication_status, schedule_id);
}

// ---------- production history ----------

export function logHistory(entry: {
  channel_id: string;
  content_id?: string;
  topic?: string;
  character_ids?: string[];
  visual_style?: string;
  event: string;
  detail?: string;
}): void {
  getDb()
    .prepare(
      `INSERT INTO production_history (channel_id, content_id, topic, character_ids, visual_style, event, detail)
       VALUES (@channel_id, @content_id, @topic, @character_ids, @visual_style, @event, @detail)`
    )
    .run({
      channel_id: entry.channel_id,
      content_id: entry.content_id ?? null,
      topic: entry.topic ?? null,
      character_ids: entry.character_ids ? JSON.stringify(entry.character_ids) : null,
      visual_style: entry.visual_style ?? null,
      event: entry.event,
      detail: entry.detail ?? null,
    });
}
