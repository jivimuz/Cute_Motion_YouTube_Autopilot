import { getDb } from "./db.js";
import { countScheduledOnDate, getChannel, getScheduleForContent, insertSchedule, logHistory } from "./repo.js";
import type { ContentRecord, ScheduleRecord } from "./types.js";

export const DAILY_QUOTA = {
  landscape: 1,
  short: 3,
} as const;

// Slot times are channel-local clock times, spread across the day.
const LANDSCAPE_TIMES = ["15:00"];
const SHORT_TIMES = ["09:00", "13:00", "18:00"];

function todayInTimezone(timezone: string): string {
  // YYYY-MM-DD for "now" rendered in the channel's timezone.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export class SchedulingError extends Error {}

/**
 * Finds the next free slot and books it, in one locked transaction, so two
 * concurrent calls can never double-book the same slot (Rule: prevent
 * duplicate schedules; check the last schedule before creating a new one).
 */
export function scheduleContent(content: ContentRecord): ScheduleRecord {
  if (content.production_status !== "ready") {
    throw new SchedulingError(
      `content ${content.content_id} is not ready to schedule (status: ${content.production_status})`
    );
  }
  if (content.compliance_status !== "pass") {
    throw new SchedulingError(
      `content ${content.content_id} has not passed compliance review (status: ${content.compliance_status}) - BLOCKED from scheduling`
    );
  }

  const existing = getScheduleForContent(content.content_id);
  if (existing) return existing; // never double-schedule the same content

  const channel = getChannel(content.channel_id);
  if (!channel) throw new SchedulingError(`channel not found: ${content.channel_id}`);
  if (!channel.timezone) {
    throw new SchedulingError(`channel ${channel.channel_id} has no timezone set - scheduling halted`);
  }

  const db = getDb();
  const times = content.content_type === "landscape" ? LANDSCAPE_TIMES : SHORT_TIMES;
  const quota = content.content_type === "landscape" ? DAILY_QUOTA.landscape : DAILY_QUOTA.short;

  const run = db.transaction(() => {
    let date = todayInTimezone(channel.timezone);
    let used = countScheduledOnDate(channel.channel_id, date, content.content_type);
    let guard = 0;
    while (used >= quota) {
      date = addDays(date, 1);
      used = countScheduledOnDate(channel.channel_id, date, content.content_type);
      guard += 1;
      if (guard > 3650) {
        throw new SchedulingError("could not find a free slot within 10 years - aborting");
      }
    }
    const time = times[used];
    const schedule = insertSchedule({
      content_id: content.content_id,
      content_type: content.content_type,
      scheduled_date: date,
      scheduled_time: time,
      timezone: channel.timezone,
      publication_status: "scheduled",
    });
    logHistory({
      channel_id: channel.channel_id,
      content_id: content.content_id,
      event: "schedule_booked",
      detail: `${content.content_type} booked for ${date} ${time} ${channel.timezone} (slot ${used + 1}/${quota})`,
    });
    return schedule;
  });

  return run();
}

export function dailyQuotaReport(channel_id: string, timezone: string, date?: string) {
  const d = date ?? todayInTimezone(timezone);
  return {
    date: d,
    landscape: {
      used: countScheduledOnDate(channel_id, d, "landscape"),
      quota: DAILY_QUOTA.landscape,
    },
    short: {
      used: countScheduledOnDate(channel_id, d, "short"),
      quota: DAILY_QUOTA.short,
    },
  };
}
