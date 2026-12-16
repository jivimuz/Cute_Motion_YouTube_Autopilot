import { google } from "googleapis";
import { getAuthorizedClient } from "./auth.js";

export interface YoutubeDateCounts {
  [date: string]: { landscape: number; short: number };
}

const SHORT_MAX_SECONDS = 200;

function parseIsoDuration(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return 0;
  const [, h, min, s] = m;
  return (Number(h) || 0) * 3600 + (Number(min) || 0) * 60 + (Number(s) || 0);
}

function dateInTimezone(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/**
 * Cross-checks the local schedule against the channel's actual YouTube
 * uploads (published or privately scheduled). The local `schedules` table is
 * the normal source of truth, but it can drift from reality -- e.g. a
 * duplicate production run that only partially completed locally but still
 * uploaded -- so this is consulted as a safety net, not a replacement.
 */
export async function fetchYoutubeDateCounts(timezone: string): Promise<YoutubeDateCounts> {
  const auth = getAuthorizedClient();
  const youtube = google.youtube({ version: "v3", auth });

  const channelRes = await youtube.channels.list({ part: ["contentDetails"], mine: true });
  const uploadsPlaylistId = channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) return {};

  const items = await youtube.playlistItems.list({
    part: ["contentDetails"],
    playlistId: uploadsPlaylistId,
    maxResults: 50,
  });
  const videoIds = (items.data.items ?? [])
    .map((i) => i.contentDetails?.videoId)
    .filter((id): id is string => !!id);
  if (videoIds.length === 0) return {};

  const videosRes = await youtube.videos.list({
    part: ["status", "snippet", "contentDetails"],
    id: videoIds,
  });

  const counts: YoutubeDateCounts = {};
  for (const v of videosRes.data.items ?? []) {
    const publishAt = v.status?.publishAt || v.snippet?.publishedAt;
    if (!publishAt) continue;
    const date = dateInTimezone(publishAt, timezone);
    const duration = parseIsoDuration(v.contentDetails?.duration ?? "PT0S");
    const type: "landscape" | "short" = duration > 0 && duration <= SHORT_MAX_SECONDS ? "short" : "landscape";
    counts[date] ??= { landscape: 0, short: 0 };
    counts[date][type] += 1;
  }
  return counts;
}
