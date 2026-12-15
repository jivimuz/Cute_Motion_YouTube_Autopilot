import { google } from "googleapis";
import type { OAuth2Client } from "google-auth-library";

export interface VideoStats {
  videoId: string;
  views: number;
  likes: number;
  comments: number;
  fetchedAt: string;
}

/**
 * Section 12 of the operating spec ("Learning from YouTube Analytics") -
 * implemented honestly at the scope this pipeline's existing OAuth grant
 * actually supports, not faked.
 *
 * This pipeline's stored token only has the `youtube` and `youtube.upload`
 * scopes (see auth.ts's SCOPES) - that's enough for the Data API v3's
 * `videos.list?part=statistics`, which returns views/likes/comments, and
 * this function fetches exactly that. It is NOT enough for the separate
 * YouTube ANALYTICS API (impressions, click-through rate, average view
 * duration, audience retention) - that needs the
 * `https://www.googleapis.com/auth/yt-analytics.readonly` scope, which
 * would require re-running the device-auth flow with an updated scope
 * list and is a deliberate, explicit follow-up, not something silently
 * assumed to already work. Do not present `VideoStats` as if it includes
 * CTR/impressions/retention - it does not.
 */
export async function fetchVideoStats(auth: OAuth2Client, videoId: string): Promise<VideoStats> {
  const youtube = google.youtube({ version: "v3", auth });
  const res = await youtube.videos.list({ part: ["statistics"], id: [videoId] });
  const stats = res.data.items?.[0]?.statistics;
  if (!stats) {
    throw new Error(`No statistics returned for video ${videoId} - it may be private, deleted, or not yet processed.`);
  }
  return {
    videoId,
    views: Number(stats.viewCount ?? 0),
    likes: Number(stats.likeCount ?? 0),
    comments: Number(stats.commentCount ?? 0),
    fetchedAt: new Date().toISOString(),
  };
}
