import fs from "node:fs";
import path from "node:path";

export interface StockPhotoResult {
  /** Absolute path on disk - only used for existence checks/logging. */
  localPath: string;
  /** publicDir-relative path, e.g. "stock/abc123.jpg" - pass this straight
   * to Remotion's `staticFile()` in Scene.tsx. */
  publicPath: string;
  credit?: string;
}

const TIMEOUT_MS = 12_000;

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Searches Openverse (api.openverse.org - a free, keyless search engine over
 * CC-licensed/public-domain media aggregated from Wikimedia Commons, Flickr,
 * museums, etc.) for a real photo matching `query`, restricted to CC0/Public
 * Domain Mark results only - genuinely "no license restriction", not just
 * attribution-free. Downloads the first usable hit to
 * `<publicDir>/stock/<cacheKey>.jpg` and returns its public/-relative path.
 *
 * Returns null on ANY failure (no results, network error, bad response) -
 * callers must fall back to the drawn illustration rather than fail the
 * whole production over a missing stock photo. Never throws.
 */
export async function fetchStockPhoto(query: string, publicDir: string, cacheKey: string): Promise<StockPhotoResult | null> {
  try {
    const destDir = path.join(publicDir, "stock");
    fs.mkdirSync(destDir, { recursive: true });
    const fileName = `${slugify(cacheKey)}.jpg`;
    const destPath = path.join(destDir, fileName);
    const publicPath = `stock/${fileName}`;
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
      return { localPath: destPath, publicPath };
    }

    const searchUrl =
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
      `&license=cc0,pdm&mature=false&page_size=6&aspect_ratio=wide,square`;
    const searchRes = await fetchWithTimeout(searchUrl, {
      headers: { "User-Agent": "cute-motion-autopilot/0.1 (https://github.com/jivimuz/yt-niche-auto-bot)" },
    });
    if (!searchRes.ok) return null;
    const data = (await searchRes.json()) as { results?: Array<{ url?: string; creator?: string; license?: string; title?: string }> };
    const candidates = (data.results ?? []).filter((r) => typeof r.url === "string" && r.url.length > 0);
    if (candidates.length === 0) return null;

    for (const pick of candidates) {
      try {
        const imgRes = await fetchWithTimeout(pick.url!);
        if (!imgRes.ok) continue;
        const contentType = imgRes.headers.get("content-type") ?? "";
        if (!contentType.startsWith("image/")) continue;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.length < 2048) continue; // too small to be a real photo - likely an error page
        fs.writeFileSync(destPath, buf);
        const credit = pick.creator ? `Photo: ${pick.creator} (${pick.license ?? "public domain"}, via Openverse)` : undefined;
        return { localPath: destPath, publicPath, credit };
      } catch {
        continue; // try the next candidate
      }
    }
    return null;
  } catch {
    return null;
  }
}
