# Cute Motion YouTube Autopilot

Automated production pipeline for an original-character animated YouTube channel: story/script
authoring (done by the Claude Code skill in `.claude/skills/cute-motion-autopilot`), voice-over
(edge-tts), 2D animation rendering (Remotion), editing/captioning (ffmpeg), a keyword-based
compliance pre-check, a SQLite-backed quota scheduler, and YouTube Data API v3 upload.

Use it from Claude Code with `/setup_channel`, `/generate_video`, `/generate_short` (see the
skill file for exactly what each does), or drive the CLI directly:

```bash
npm install

# one-time channel + character setup
npx tsx src/cli/index.ts setup-channel --name "My Channel" --niche kids-fantasy \
  --language id --timezone Asia/Jakarta --audience 3-7 --country ID --kids
npx tsx src/cli/index.ts add-character --name BIMO --shape blob \
  --primary "#4C8BF5" --secondary "#FFD166" --personality "curious, gentle" \
  --voice id-ID-ArdiNeural --habits "hums when thinking"

# one piece of content
npx tsx src/cli/index.ts save-script --type short --title "..." --topic "..." \
  --script-file path/to/script.json
npx tsx src/cli/index.ts produce --content-id <id>
npx tsx src/cli/index.ts schedule --content-id <id>
npx tsx src/cli/index.ts report --content-id <id>

# YouTube (one-time): create a Google Cloud OAuth client (YouTube Data API v3 enabled,
# client type "TVs and Limited Input devices"), then:
echo '{"client_id":"...","client_secret":"..."}' > data/youtube-credentials.json
npx tsx src/cli/index.ts youtube-device-auth
npx tsx src/cli/index.ts upload --content-id <id> --publish-at 2026-01-01T08:00:00Z
```

## What's real here

- **Database & scheduler** (`src/db`): SQLite tables for channels/characters/content/schedules/
  production_history, and a transaction-locked scheduler that enforces 1 landscape + 3 Shorts
  per day, spills overflow to the next day, and never double-books a content item. Has an
  automated self-test: `npx tsx src/db/selftest.ts`.
- **Voice-over** (`src/tts/voiceover.ts`): synthesizes every script line with Microsoft Edge's
  TTS via `node-edge-tts`, concatenates it into one track per video, and derives per-scene/
  per-line timing used to drive both the animation and burned-in captions.
- **Rendering** (`src/render`): a Remotion composition with a parametric non-human "Character"
  component (five body shapes, two-color palette, expressions, talk animation) and a "Scene"
  component (gradient backgrounds, simple camera moves, on-screen dialogue). This is real,
  working 2D motion graphics - not a photorealistic/painterly AI video generator.
- **Compliance** (`src/policy/check.ts`): a best-effort keyword screen for obviously unsafe or
  advertiser-unfriendly language, run before anything is rendered or uploaded. It is not a
  substitute for human review and does not guarantee YouTube approval or monetization.
- **YouTube** (`src/youtube`): OAuth 2.0 device-code authorization (no browser needed in this
  container) and `videos.insert`/`thumbnails.set`/`playlistItems.insert` via the real YouTube
  Data API v3. Nothing here is ever reported as "uploaded" without an actual API response.

## What needs a one-time setup before it can run for real

- A Google Cloud project with the **YouTube Data API v3** enabled and an OAuth client
  (type "TVs and Limited Input devices" works well with the device-code flow in
  `youtube-device-auth`).
- This sandbox's network allowlist needs `oauth2.googleapis.com`, `www.googleapis.com` and
  `accounts.google.com` added before any of the YouTube calls can reach Google.
- `data/youtube-credentials.json` (gitignored) or `GOOGLE_OAUTH_CLIENT_ID`/
  `GOOGLE_OAUTH_CLIENT_SECRET` env vars with that OAuth client's id/secret.

## Known limits, stated plainly

- Visual fidelity is simple parametric 2D motion graphics, not hand-drawn/painterly animation.
- The compliance checker is keyword-based; it will miss things a human reviewer would catch
  and can also false-positive on innocuous lines.
- A 15-25 minute landscape episode means dozens of TTS calls and a real Remotion render - it
  takes real wall-clock time, proportional to scene/line count.
