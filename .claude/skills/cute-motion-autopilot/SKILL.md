---
name: cute-motion-autopilot
description: Use when the user runs /setup_channel, /generate_video or /generate_short in this repo (yt-niche-auto-bot) - an automated pipeline that writes an original non-human-character story, synthesizes voice-over, renders a 2D animated video, checks it against child-safety/compliance rules, and uploads+schedules it to YouTube.
---

# Cute Motion YouTube Autopilot

This skill drives `src/cli/index.ts` (run as `npx tsx src/cli/index.ts <command> ...` from the
repo root, or `npm run cli -- <command> ...`). All state lives in `data/studio.db` (SQLite) -
never hand-edit it; always go through the CLI so the scheduler's quota logic stays correct.

**Be honest with the user about what this actually produces.** The renderer is a real,
working 2D motion-graphics pipeline (parametric SVG creatures animated with Remotion,
voiced with edge-tts, muxed with ffmpeg) - not a painterly/Pixar-quality AI video generator.
Say so if asked; don't claim a fidelity the pipeline doesn't have. Likewise never say a video
is "uploaded" or "scheduled" unless the corresponding CLI command actually returned success.

## One-time setup: `/setup_channel`

1. If `npx tsx src/cli/index.ts list-channels` already returns a channel, confirm with the user
   before creating another one (this repo is modeled as one channel per repo).
2. Ask only for what you can't reasonably infer: channel name, niche, target age range,
   content language, target country. Infer visual/storytelling/animation style from the niche
   (see the user's full spec for the mapping - e.g. kids-fantasy -> magical environments,
   science -> colorful safe-experiment visualization, etc.) and pass a short free-text summary
   via `--storytelling`, `--animation`, `--brand`, `--visual`, `--voice`.
3. Run `setup-channel` with those flags. Add `--kids` only if the content is genuinely and
   entirely for children - this flag maps straight to YouTube's "Made for Kids" setting.
4. Design 2-5 ORIGINAL NON-HUMAN main characters (ABSOLUTE RULE - never a human protagonist).
   For each: a unique name, a `--shape` from `blob|bunny|dino|cloud|fruit` (the only shapes the
   renderer currently draws - pick the closest fit, e.g. a "cloud creature" -> `cloud`, a
   "baby dragon" -> `dino`), `--primary`/`--secondary` hex colors, a one-line `--personality`,
   an edge-tts `--voice` (pick a real voice id for the channel's language/country, e.g.
   `id-ID-ArdiNeural`, `en-US-AnaNeural`), and a signature `--habits` quirk. Run `add-character`
   for each. Keep a mental/markdown note of each character's exact name, shape and colors -
   every future script must reuse them unchanged (character consistency rule).
5. Show the user the channel profile and character list as confirmation.

## Production: `/generate_video` (landscape) and `/generate_short` (Shorts)

Run `recent-topics --limit 50` first and never repeat a topic already in that list.

1. **Pick a topic and write the story yourself** (STEP 1-3 of the full spec) using only the
   channel's existing characters (add a new one with `add-character` only if the story truly
   needs it). Keep language simple and age-appropriate; avoid repeating the same plot shape
   episode after episode.
2. **Write an explicit hook first, before the rest of the script.** The first line spoken
   (scene 1, first `lines` entry) must grab attention in the first 2-4 seconds - no slow
   "once upon a time" preamble. Use one of these patterns, whichever fits the story:
   - **Mid-action/surprise**: open on the problem already happening ("Tiba-tiba, semua bunga
     BIMO layu dalam semalam!") instead of a calm establishing line.
   - **Direct question to the viewer/character**: "Kenapa bunganya bisa layu secepat ini?"
   - **Bold claim or stakes**: state what's at risk or what's about to happen and why it
     matters, in one short sentence.
   - **Visual payoff teased in dialogue**: hint at something surprising that resolves later
     ("Ada satu cara ajaib buat nyelametin bunga ini...").
   Write this hook line down explicitly before drafting the rest of scene 1, and make sure the
   very first thing rendered (character expression + first line) matches it - e.g. pair it with
   `"expression": "surprised"` or `"curious"`, not `"neutral"`. Never let the hook misrepresent
   what actually happens later in the story (that's a thumbnail/title problem too - see step 7).
3. **Write the script as JSON** matching this shape and save it to `data/scripts/<slug>.json`:
   ```json
   {
     "scenes": [
       {
         "sceneNumber": 1,
         "environment": "short scene-setting label, shown as on-screen text",
         "cameraMovement": "one of: zoom in, zoom out, pan left, pan right, none",
         "lighting": "one of: soft, golden, night, bright, stormy (picks the background gradient)",
         "lines": [
           { "speaker": "narrator", "text": "..." },
           { "speaker": "BIMO", "text": "...", "expression": "happy|curious|surprised|neutral" }
         ]
       }
     ]
   }
   ```
   `speaker` must be `"narrator"` or an exact existing `character_name`. Each line becomes one
   TTS call, so keep lines short and natural. Target length: a **short** needs roughly
   6-12 short lines total (fits under 3 minutes incl. ~0.4s gaps); a **landscape** episode
   (15-25 min) needs a real multi-scene story - budget roughly 90-160 lines across 15-30 scenes.
   Building that many scenes/lines for a landscape episode takes a while to render; say so.
4. **Generate 3-5 candidate viral titles, then a thumbnail caption, before saving anything.**
   This is the "viral generator" step - do it explicitly, don't skip straight to a generic
   title. For each candidate, apply one concrete high-CTR pattern:
   - **Curiosity gap**: name the topic but withhold the outcome ("BIMO Lupa Siram Bunga...
     Sampai LULU Datang!").
   - **Question**: turn the hook into a direct question ("Kenapa Bunga BIMO Layu Semalam?").
   - **Number/outcome**: if the story has a count or a clear result, lead with it ("1 Cara
     Ajaib Bikin Bunga Layu Jadi Mekar Lagi").
   - **Contrast/emotion**: pair an emotional beat with the resolution ("Sedih Jadi Bahagia:
     Kisah BIMO dan LULU").
   Pick the strongest candidate that still **accurately** represents the story - a title or
   thumbnail that promises something the video doesn't deliver is misleading/clickbait and is
   explicitly against the channel's rules, never do that even if it would likely get more
   clicks. From the winning title, derive a short (2-5 word) ALL-CAPS thumbnail caption (e.g.
   "BUNGA AJAIB!?" or "KENAPA LAYU?") - this becomes `--thumbnail-text`. Pick which character
   should be featured (usually whoever has the most emotionally expressive moment) and an
   expression (`happy|curious|surprised`) that matches the hook's tone.
5. `save-script --type short|landscape --title "<winning title>" --topic "<slug>" --script-file data/scripts/<slug>.json`.
   Keep the returned `content_id`.
6. `produce --content-id <id> --thumbnail-text "<caption>" --thumbnail-character <name> --thumbnail-expression <happy|curious|surprised>`.
   This runs compliance check -> voice-over -> render -> mux -> thumbnail, in order, updating
   `production_status` at each step. Passing `--thumbnail-text` makes it render the bold,
   zoomed, CTR-oriented thumbnail (`Thumbnail` composition); omitting it silently falls back to
   a plain mid-scene screenshot, so always pass it.
   - If it prints `Compliance check: blocked`, STOP. Do not retry the same script. Tell the
     user what was flagged and either rewrite the script to remove it or ask them how to
     proceed. Never upload blocked content.
   - If `needs_revision`, use your judgment: revise the script and re-run `save-script` +
     `produce` on a fresh content row, or surface the flagged lines to the user.
   - To try a different caption/character/expression without re-rendering the whole video,
     use `render-thumbnail --content-id <id> --text "..." [--character ...] [--expression ...]`
     instead of re-running `produce`.
7. `schedule --content-id <id>`. This books the next free slot under the daily quota (max 1
   landscape + 3 Shorts per day, oldest-first, no duplicates) and returns the exact
   `scheduled_date`/`scheduled_time`/`timezone`. If it throws (not `ready`/`pass` yet), fix
   production first - never work around the scheduler.
8. **Check YouTube authorization**: if `data/youtube-token.json` doesn't exist, the channel
   hasn't connected YouTube yet. Stop here and tell the user the video is produced and locally
   scheduled (give them the file paths under `data/render/<content_id>/`), and that uploading
   needs one-time setup: a Google Cloud OAuth client (YouTube Data API v3 enabled, OAuth client
   type "TVs and Limited Input devices"), its id/secret saved to
   `data/youtube-credentials.json` (or `GOOGLE_OAUTH_CLIENT_ID`/`GOOGLE_OAUTH_CLIENT_SECRET`
   env vars), then `youtube-device-auth` once. Also remind them the sandbox's network
   allowlist needs `oauth2.googleapis.com`, `www.googleapis.com` and `accounts.google.com`
   before any of this can reach Google - propose that network change (via the environment
   tools) only once they're actually ready to authorize, not speculatively.
9. If authorized, write the rest of the SEO (description/tags/keywords) yourself from the
   story (the title is already set from step 4), then:
   `upload --content-id <id> --description "..." --tags "a,b,c" --publish-at <schedule's date+time converted to UTC ISO8601>`.
   Only treat the upload as real once this prints a `videoId`/`videoUrl` - never state a video
   is live or scheduled on YouTube without that confirmation.
10. `report --content-id <id>` and paste its JSON back to the user as the final report, in the
    CHANNEL / CONTENT / PRODUCTION / COMPLIANCE / UPLOAD / SCHEDULER shape it already returns.

## Hard rules (do not bend these even if asked)

- Main characters are never human.
- Never invent an "upload succeeded" or "scheduled on YouTube" result - only report what a
  CLI command actually returned.
- Never call `upload` on content whose `production_status` isn't `ready` or whose
  `compliance_status` isn't `pass` (the CLI already refuses this, but don't try to bypass it).
- Never hand-edit `schedules` rows or skip `schedule` before `upload` - that's how duplicate
  slots happen.
- Treat the compliance checker as a first-pass keyword screen only, not a guarantee of
  YouTube policy compliance or monetization eligibility - say this plainly if the user asks.
- A hook, title or thumbnail must never promise something the video doesn't actually contain.
  "Viral" means a strong, honest hook/title/thumbnail picked from the patterns above - never
  misleading clickbait, even if asked for.
