# Cute Motion YouTube Autopilot

Automated production pipeline for an original-character animated YouTube channel: story/script
authoring (done by whichever AI coding agent is driving this repo, following [`AGENTS.md`](./AGENTS.md)),
voice-over (edge-tts), 2D animation rendering (Remotion), editing/captioning (ffmpeg), a
keyword-based compliance pre-check, a SQLite-backed quota scheduler, and YouTube Data API v3
upload.

**Works with more than one AI agent.** [`AGENTS.md`](./AGENTS.md) at the repo root is the
single, authoritative source of instructions — what to ask the user, how to write the
story/hook/viral title, and which CLI commands to run and in what order. It's agent-agnostic by
design; each agent just needs a pointer to it:

| Agent | Picks it up via |
| --- | --- |
| Claude Code | `/setup_channel`, `/generate_video`, `/generate_short` → `.claude/skills/cute-motion-autopilot/SKILL.md`, which points to `AGENTS.md` |
| Gemini CLI | `GEMINI.md`, which points to `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md`, which points to `AGENTS.md` |
| Any other agent (e.g. Antigravity) | reads `AGENTS.md` directly if it supports that convention, or just point it there yourself |

**Install as a Claude Code plugin.** This repo is also a self-hosted plugin + marketplace
(`.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`) — it is not in Anthropic's
curated plugin directory, but anyone can add it as a marketplace source and install it directly:

```
/plugin marketplace add jivimuz/yt-niche-auto-bot
/plugin install cute-motion-autopilot --marketplace jivimuz/yt-niche-auto-bot
```

When updating the workflow, edit `AGENTS.md` only — the other files are thin pointers kept in
sync on purpose; don't let them drift into their own copies of the instructions.

Or drive the CLI directly yourself:

```bash
npm install

# one-time channel + character setup
npx tsx src/cli/index.ts setup-channel --name "My Channel" --niche kids-fantasy \
  --language id --timezone Asia/Jakarta --audience 3-7 --country ID --kids
npx tsx src/cli/index.ts add-character --name BIMO --shape blob \
  --primary "#4C8BF5" --secondary "#FFD166" --personality "curious, gentle" \
  --voice id-ID-ArdiNeural --habits "hums when thinking"

# YouTube (one-time): create a Google Cloud OAuth client (YouTube Data API v3 enabled,
# client type "TVs and Limited Input devices"), then:
echo '{"client_id":"...","client_secret":"..."}' > data/youtube-credentials.json
npx tsx src/cli/index.ts youtube-device-auth

# one piece of content, start to finish (script -> compliance -> voice-over -> render ->
# mux -> thumbnail -> schedule -> upload, if authorized) in a single command:
npx tsx src/cli/index.ts publish \
  --type short --title "..." --topic "..." --script-file path/to/script.json \
  --thumbnail-text "BUNGA AJAIB!?" --thumbnail-expression surprised \
  --description "..." --tags "a,b,c"

# granular commands still exist for debugging a stuck piece of content, or for iterating on
# just the thumbnail without re-rendering the whole video:
npx tsx src/cli/index.ts save-script --type short --title "..." --topic "..." \
  --script-file path/to/script.json
npx tsx src/cli/index.ts produce --content-id <id> \
  --thumbnail-text "BUNGA AJAIB!?" --thumbnail-expression surprised
npx tsx src/cli/index.ts schedule --content-id <id>
npx tsx src/cli/index.ts upload --content-id <id> --publish-at 2026-01-01T08:00:00Z
npx tsx src/cli/index.ts report --content-id <id>
npx tsx src/cli/index.ts render-thumbnail --content-id <id> --text "KENAPA LAYU?"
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
  component (five body shapes, two-color palette, expressions, posable arms/hands with idle
  sway and a speaking/gesture animation, talk animation) and a "Scene" component (layered
  backgrounds - sky, sun/moon+stars, drifting clouds, ground, scenery picked from the script's
  environment/background text - plus simple camera moves and on-screen dialogue). This is
  real, working 2D motion graphics - not a photorealistic/painterly AI video generator.
- **Viral thumbnail generator** (`src/render/remotion/Thumbnail.tsx`, `render-thumbnail` CLI
  command): a dedicated composition separate from the video - zoomed, exaggerated-expression
  character over a darkened/vignetted version of the scene's background, with bold outlined
  CAPS caption text. The actual title/caption wording (hook patterns, candidate titles) is
  written by whichever AI agent is driving the repo, following `AGENTS.md` - not generated by
  this code.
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
