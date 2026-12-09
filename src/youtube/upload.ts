import fs from "node:fs";
import { google } from "googleapis";
import { getAuthorizedClient } from "./auth.js";

export interface UploadMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId?: string; // "1" = Film & Animation
  privacyStatus: "private" | "unlisted" | "public";
  publishAt?: string; // ISO 8601 UTC, requires privacyStatus "private"
  madeForKids: boolean;
  playlistId?: string;
}

export interface UploadResult {
  videoId: string;
  videoUrl: string;
}

/**
 * STEP 12 (upload & scheduling): uploads the finished video via the
 * YouTube Data API v3, sets the thumbnail, and — if `publishAt` is given —
 * schedules the publish time (video must stay `privacyStatus: "private"`
 * until Google flips it at that time). Never reports success without this
 * call actually returning a video id.
 */
export async function uploadVideo(
  videoFile: string,
  thumbnailFile: string | undefined,
  metadata: UploadMetadata
): Promise<UploadResult> {
  const auth = getAuthorizedClient();
  const youtube = google.youtube({ version: "v3", auth });

  const insertRes = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: metadata.title,
        description: metadata.description,
        tags: metadata.tags,
        categoryId: metadata.categoryId ?? "1",
      },
      status: {
        privacyStatus: metadata.publishAt ? "private" : metadata.privacyStatus,
        publishAt: metadata.publishAt,
        selfDeclaredMadeForKids: metadata.madeForKids,
      },
    },
    media: {
      body: fs.createReadStream(videoFile),
    },
  });

  const videoId = insertRes.data.id;
  if (!videoId) {
    throw new Error(`YouTube upload did not return a video id: ${JSON.stringify(insertRes.data)}`);
  }

  if (thumbnailFile && fs.existsSync(thumbnailFile)) {
    await youtube.thumbnails.set({
      videoId,
      media: { body: fs.createReadStream(thumbnailFile) },
    });
  }

  if (metadata.playlistId) {
    await youtube.playlistItems.insert({
      part: ["snippet"],
      requestBody: {
        snippet: {
          playlistId: metadata.playlistId,
          resourceId: { kind: "youtube#video", videoId },
        },
      },
    });
  }

  return { videoId, videoUrl: `https://www.youtube.com/watch?v=${videoId}` };
}
