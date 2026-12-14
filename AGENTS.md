# Cute Motion YouTube Autopilot — agent instructions

This file is the canonical instructions for any AI coding agent working in this
repo (`yt-niche-auto-bot`) — Claude Code, Gemini CLI, GitHub Copilot, Antigravity,
or any other agent that reads `AGENTS.md`. Agent-specific files in this repo
(`.claude/skills/cute-motion-autopilot/SKILL.md`, `GEMINI.md`,
`.github/copilot-instructions.md`) are thin pointers back to this file — keep
this one up to date and the others will stay correct.

Follow this document whenever the user asks to set up the channel, or to
generate a landscape video or a YouTube Short for it — however they phrase it
(typing `/setup_channel`, `/generate_video`, `/generate_short`, or just asking
in plain language).

This drives `src/cli/index.ts` (run as `npx tsx src/cli/index.ts <command> ...`
from the repo root, or `npm run cli -- <command> ...`). All state lives in
`data/studio.db` (SQLite) — never hand-edit it; always go through the CLI so
the scheduler's quota logic stays correct.

**Be honest with the user about what this actually produces.** The renderer is
a real, working 2D motion-graphics pipeline (parametric SVG creatures animated
with Remotion, voiced with edge-tts, muxed with ffmpeg) — not a
painterly/Pixar-quality AI video generator. Say so if asked; don't claim a
fidelity the pipeline doesn't have. Likewise never say a video is "uploaded" or
"scheduled" unless the corresponding CLI command actually returned success.

## One-time setup: configuring the channel

1. If `npx tsx src/cli/index.ts list-channels` already returns a channel,
   confirm with the user before creating another one (this repo is modeled as
   one channel per repo).
2. Ask only for what you can't reasonably infer: channel name, niche, target
   age range, content language, target country. Infer visual/storytelling/
   animation style from the niche (e.g. kids-fantasy -> magical environments,
   science -> colorful safe-experiment visualization, etc.) and pass a short
   free-text summary via `--storytelling`, `--animation`, `--brand`,
   `--visual`, `--voice`.
3. Run `setup-channel` with those flags. Add `--kids` only if the content is
   genuinely and entirely for children — this flag maps straight to YouTube's
   "Made for Kids" setting.
4. Design 2-5 ORIGINAL main characters. For each: a unique name, a `--shape`
   from `human|blob|bunny|dino|cloud|fruit` (the only shapes the renderer
   currently draws — `human` is a simple cartoon person standing on legs and
   is the right default for a story/mystery/documentary-style channel like
   this one's; the creature shapes are for a kids/fantasy channel instead —
   pick the closest fit, e.g. a "cloud creature" -> `cloud`, a "baby dragon"
   -> `dino`), `--primary`/`--secondary` hex colors, a one-line
   `--personality`, an edge-tts `--voice` (pick a real voice id for the
   channel's language/country, e.g. `id-ID-ArdiNeural`, `en-US-AnaNeural`), and
   a signature `--habits` quirk. Run `add-character` for each. Keep a
   mental/markdown note of each character's exact name, shape and colors —
   every future script must reuse them unchanged (character consistency
   rule).
5. Show the user the channel profile and character list as confirmation.

## Production: a landscape video or a Short

Run `recent-topics --limit 50` first and never repeat a topic already in that
list.

1. **Pick a topic from whatever is currently high-demand, across any niche
   that fits "Cerita atau Fakta" - not narrowly limited to one subject.**
   This channel's identity is delivering something as a story *or* a
   verified fact, not a fixed single topic area, so the topic pool is
   broad: mystery/urban-legend stories (the channel's original format),
   but equally real, trending curiosities and practical fakta/tips content
   - science, history, psychology, true crime, technology, and yes, topics
   about YouTube/content-creation itself (e.g. "Kenapa akun YouTube bisa
   kena demonetize?", "Cara menghindari demonetize video AI") are all valid
   categories when they're genuinely high search-demand right now. If a web
   search tool is available, spend one search checking what's *currently*
   high-demand/trending across these categories (search something like
   "topik trending youtube shorts indonesia <kategori> <current month/
   year>", or for a creator-economy topic, search the actual current
   demonetization/algorithm news) — picking a topic people are already
   actively searching for is a real, legitimate discoverability lever,
   unlike clickbait. If no search tool is available, or nothing relevant
   turns up, pick a strong evergreen curiosity/fakta topic instead.

   **The structure adapts to what kind of topic it is** (this is the
   "adaptive creative director" idea from `src/render/genre.ts` applied to
   the script itself, not just the color grade):
   - A mystery/urban-legend/true-story topic uses the existing structure:
     hook -> unresolved mystery beats (dialogue + drawn `"cutaway"` evidence
     shots) -> a fact-or-legend reveal near the end.
   - A straightforward informational/tips topic (how something works, a
     practical warning, a "here's what actually happens" explainer) doesn't
     need an invented mystery plot bolted onto it - use a simpler hook ->
     explain the real mechanism/facts, one clear point per scene -> 2-4
     concrete actionable tips or takeaways -> a CTA structure instead. It's
     still delivered through the channel's host character(s) with the same
     comic visual style, hook discipline, and SEO/thumbnail rules - it just
     doesn't force a fictional mystery narrative where there isn't one.
   Never force either structure onto a topic that doesn't fit it - a forced
   "mystery" framing around a plain how-to topic reads as padding, and a
   flat explainer tone on a genuine urban-legend story wastes the hook.

   **Write using the channel's existing characters** as hosts/narrators
   (add a new one with `add-character` only if the content truly needs it).
   Avoid repeating the same plot/explainer shape episode after episode.
   Vary the scene *structure*
   itself, not just the topic: don't write every scene as "character A says a
   line, character B replies" — alternate with a scene that's mostly one
   character reacting physically to something, a scene where characters
   disagree or tease each other before agreeing, a scene with a small
   mistake/surprise/misunderstanding that gets resolved, a quiet
   one-character beat, and a shared celebration near the end. A story that's
   just evenly-paced back-and-forth dialogue reads as flat no matter how
   polished the animation is — the renderer can only dramatize what the
   script actually gives it structural variety to work with.
2. **Plan the location flow before writing any dialogue.** Decide, as a short
   written outline (2-4 lines, not the full script yet), which places the
   story will use, in what order, and *why* the story moves from one to the
   next:
   ```
   Locations:
   1. Pebble's lab (scenes 1-4) - the mystery starts here
   2. Garden (scenes 5-8) - they go outside because the lab experiment needs
      real sunlight to test the theory
   ```
   Default to **one primary location for the whole episode** unless the plot
   itself requires travel (the characters go looking for something, follow a
   clue somewhere else, or the story's resolution only makes sense in a
   different place). Never change location just to "show more variety" or
   because a background renders nicely - picking a new backdrop with no
   story reason is exactly what reads as the episode randomly jumping around,
   which looks worse than staying in one well-furnished place the whole
   time. A location change needs its own line of dialogue or narration that
   states or clearly implies the reason for moving (e.g. "Let's go check the
   pond and see if it's really true!") - never a silent cut.

   Once the locations are decided, reuse the **exact same `environment` text**
   for every scene set in the same place (don't vary the wording scene to
   scene - e.g. always write `"Pebble's laboratory"`, never alternate with
   `"the lab"` or `"inside the workshop"`), so the renderer's scenery-matching
   lands on the same backdrop every time instead of drifting unpredictably.
   Background rendering now covers real indoor settings too, not just
   outdoors - a laboratory, a cave, and a generic cozy room/treehouse/burrow
   interior (see keyword lists in
   `src/render/remotion/scenery-keywords.ts`) - so an indoor-set story gets
   an actual furnished room, not an outdoor sky-and-hills backdrop with a
   different floor color.

   **Location flow check.** Both `save-script` and `produce` print a
   "Location flow check" report right after the illustration coverage
   report, showing the resolved backdrop sequence (`flow: lab (scene 1-2) ->
   cave (scene 3-4) -> ...`) and warning if locations change on almost every
   scene with barely a beat in each. This can only catch the most blatant
   case (constant one-scene jumps) - it cannot judge whether a change is
   narratively justified, so a clean report is not a substitute for actually
   writing the location outline above; read it as a sanity check, not
   approval.
3. **Write an explicit hook first, before the rest of the script.** The first
   line spoken (scene 1, first `lines` entry) must grab attention in the first
   2-4 seconds — no slow "once upon a time" preamble. Use one of these
   patterns, whichever fits the story:
   - **Mid-action/surprise**: open on the problem already happening ("Tiba-tiba,
     semua bunga BIMO layu dalam semalam!") instead of a calm establishing
     line.
   - **Direct question to the viewer/character**: "Kenapa bunganya bisa layu
     secepat ini?"
   - **Bold claim or stakes**: state what's at risk or what's about to happen
     and why it matters, in one short sentence.
   - **Visual payoff teased in dialogue**: hint at something surprising that
     resolves later ("Ada satu cara ajaib buat nyelametin bunga ini...").
   Write this hook line down explicitly before drafting the rest of scene 1,
   and make sure the very first thing rendered (character expression + first
   line) matches it — e.g. pair it with `"expression": "surprised"` or
   `"curious"`, not `"neutral"`. Never let the hook misrepresent what actually
   happens later in the story (that's a thumbnail/title problem too — see
   step 5).

   **Never open with "Tunggu dulu..." (or any fixed phrase) again and
   again.** If you've opened recent scripts this way, that's a crutch, not a
   hook - it reads as the same video every time and stops grabbing anyone's
   attention. Before writing scene 1's first line, check it isn't a repeat of
   a recent opener (same first word, same "Tunggu/Coba bayangkan/Pernah
   gak..." template) and pick a *different* one of the four patterns above
   each time. Concretely vary the opening word/construction itself - some
   openers to rotate through, not to lean on any single one of either:
   - Straight into the event: "Jam ini berhenti sepuluh tahun lalu." (no
     framing device at all, just the fact, present tense)
   - A number/stat/timestamp: "Jam tiga pagi. Lampu ini menyala sendiri."
   - Someone else's line, not the narrator's: open on a character's shocked
     reaction line instead of narration.
   - A flat, ominous statement: "Tidak ada yang percaya cerita ini. Sampai
     malam itu."
   - A direct address that isn't "tunggu": "Kalau kamu dengar ini, itu
     artinya sudah terlambat."
   Treat "tunggu dulu" as reserved for the rare moment it's genuinely the
   strongest fit, not a default.
4. **Write the script as JSON** matching this shape and save it to
   `data/scripts/<slug>.json`:
   ```json
   {
     "scenes": [
       {
         "sceneNumber": 1,
         "environment": "short scene-setting label, shown as on-screen text",
         "cameraMovement": "one of: zoom in, zoom out, pan left, pan right, none",
         "lighting": "one of: soft, golden, night, bright, stormy (picks the background gradient)",
         "interaction": "optional: point|together|jump - a physical beat for this scene, see below",
         "shotType": "optional: dialogue (default) or cutaway - a full-bleed 'evidence' shot, see below",
         "realPhotoQuery": "optional, cutaway scenes only, for stating a verified real fact (not story evidence): English search phrase for a real no-license photo, see below",
         "lines": [
           { "speaker": "narrator", "text": "..." },
           { "speaker": "BIMO", "text": "...", "expression": "happy|curious|surprised|neutral" }
         ]
       }
     ]
   }
   ```
   `speaker` must be `"narrator"` or an exact existing `character_name`. Each
   line becomes one TTS call, so keep lines short and natural.

   **Give scenes real physical interaction, not just talking heads.** A
   character who isn't the current speaker already leans in and reacts while
   the other one talks (no script changes needed for that - it's automatic).
   On top of that, set the scene-level `"interaction"` field whenever the
   moment calls for it:
   - `"point"` - the active speaker gestures at something exciting (works
     well alongside a `"curious"`/`"surprised"` line about something just
     noticed, e.g. the thing the concept illustration is showing).
   - `"together"` - every character on screen throws their arms up in one
     synced cheer; save this for a real shared payoff (the resolution, the
     "we figured it out!" beat), not every happy line, or it stops reading
     as special.
   - `"jump"` - the active speaker bounces with extra energy; good for a
     burst of excitement that doesn't need the whole-group cheer of
     `"together"`.
   Don't set `"interaction"` on every scene - like camera movement, it should
   punctuate specific beats, not run constantly. A script with 2-4
   interaction beats spread across it (not back-to-back) reads far livelier
   than one with none, and far better than one where every single scene has
   one.

   **Use `"shotType": "cutaway"` liberally - this is what fixes "poor
   footage, boring to watch".** Every `"dialogue"` scene (the default) is
   the same composition: two characters standing in front of a backdrop.
   However good the camera work, a video made of nothing but that
   composition reads as a slideshow of talking heads, not rich footage -
   compare any real mystery/documentary-style video (e.g. varied
   photos/maps/objects/locations cut between the narration) to see the gap.
   A `"cutaway"` scene instead renders a full-bleed "evidence" shot - an old
   photo, a newspaper clipping, a handwritten note/diary page, a map, a
   clock, a phone/radio, a crowd of witnesses, an abandoned house, a forest
   path, a mirror, or (if nothing specific fits) a generic atmospheric
   spotlight shot - picked automatically from the scene's environment/
   background/dialogue text (see
   `src/render/remotion/illustrations/cutaway-keywords.ts` for the exact
   keywords each kind matches; phrase the scene's text to hit one when a
   specific kind fits better than the generic fallback). A cutaway scene
   still has `"lines"` (almost always a `"narrator"` line - the voice-over
   talking *over* the shot, not a character inside it) and still shows
   captions; it just has no character in front.
   - **Required ratio**: roughly **1 cutaway scene for every 4-5 scenes**
     (about 20%+ of the whole script), and never more than **3 dialogue
     scenes in a row** without a cutaway breaking them up. `save-script` and
     `produce` print an "Illustration coverage" report (see below) that
     checks exactly this and warns if it's too low or too clumped - read it
     and add/move cutaways before producing if it warns.
   - Reach for a cutaway at the moments a real investigative story would
     actually cut to the evidence: when a line describes something being
     found/seen/discovered, when the narrator references a specific place/
     object/document, or right after a hook/reveal line, to let it land on
     something other than a character's face.
   - Don't overdo it either - a cutaway has no character reacting, so a
     script that's cutaway-heavy loses the characters' presence. The
     dialogue scenes (with their character interaction/expression beats) are
     still the emotional core; cutaways punctuate them, they don't replace
     them.

   **Use `"realPhotoQuery"` ONLY when the line is stating a real, verifiable
   fact - never for the in-story mystery/legend "evidence" beats.** This
   channel's whole format is "cerita atau fakta" (story or fact) - the
   drawn cutaway kinds (old photo/newspaper/handwritten note/map/clock/etc.)
   are what sell the *story's* invented evidence, and they must stay drawn
   so the audience doesn't mistake a fictionalized prop for something real.
   A real photo is for the opposite moment: when the narration states
   something that is actually, literally true and checkable - a real place,
   animal, species, landmark, or recorded historical fact (e.g. "Air Terjun
   Niagara benar-benar membeku sebagian tiap musim dingin" paired with a
   real photo of Niagara Falls in winter) - most often in the closing
   fact-or-legend reveal, or wherever the script explicitly confirms a
   verified detail rather than advancing the invented plot. If a scene is
   still part of the unresolved mystery/legend, leave it as a drawn
   cutaway even if it depicts something concrete (a photo, a note, a
   place) - "real-looking" prop vs. "this is really true" are different
   jobs and must not blur together.
   When it does apply, set `"realPhotoQuery"` to a short **English** search
   phrase (e.g. `"niagara falls winter frozen"`) on a `"cutaway"` scene.
   `produce` then searches Openverse (api.openverse.org - a free, keyless
   search over CC0/Public-Domain-only media, genuinely no license
   restriction, not just attribution-free) and downloads the first usable
   match before rendering (`src/render/stockPhoto.ts`); if nothing suitable
   turns up it silently falls back to the drawn illustration, so this never
   breaks a render. Read `produce`'s "STEP 6b" output to see whether a real
   photo was actually found for each query you set - don't assume it
   always is. Most scripts will use this rarely (one or two facts per
   video at most) - it is not a general substitute for the drawn kinds.

   **Visual direction adapts to the channel's niche automatically - no
   per-script setting needed.** `src/render/genre.ts` maps the channel's
   free-text `niche` (set once in `setup-channel`) to one of a fixed set of
   genre presets (horror/mystery, documentary, education, comedy, drama,
   business, default) that nudge color grading (contrast/saturation),
   vignette/grain strength, and camera pacing (drift speed, how long a
   climactic shot lingers) - a horror/mystery channel reads moodier and
   slower, a comedy channel reads brighter and snappier, purely from these
   parameters. This is still the same code-drawn SVG renderer for every
   genre (no photorealistic/3D/anime rendering - this pipeline draws
   everything itself, see the note at the top of this file); "adapts to
   theme" here means these parameters and the script-writing choices below
   change, not the rendering technique. Add a new genre by editing
   `GENRE_KEYWORDS`/`PRESETS` in `genre.ts` if an upcoming channel's niche
   doesn't fit an existing one well.

   **Self-QA checklist before saving the script.** Before running
   `save-script`, re-read the script you just wrote against this list - it's
   the same kind of pass a senior editor would do, done by you since there's
   no separate review step:
   - Does the opening hook (scene 1) actually grab attention in the first
     2-4 seconds, per the hook patterns above?
   - Is there at least one `"shotType": "cutaway"` roughly every 4-5 scenes,
     and never more than 3 dialogue scenes in a row (see above)?
   - Does `cameraMovement` and `lighting` actually vary across the script,
     rather than the same value repeated scene after scene?
   - Are 2-4 `"interaction"` beats spread across the script (for a 6+ scene
     script), not zero and not on every scene?
   - Does every scene exist because it adds something (a new fact, a turn,
     a reveal) - no filler scenes that just restate the previous one?
   - Does the title/thumbnail caption accurately represent what the video
     actually delivers (never a promise it doesn't pay off)?
   If something's off, fix the script now rather than saving it and relying
   on the automated checks below to catch it - they're a safety net for what
   this pass misses, not a substitute for it. `save-script`/`produce` run
   three such automated checks right after saving (read and act on all
   three, not just the first that appears):
   - **Illustration coverage** - cutaway ratio/spacing and topic-diagram
     coverage (details above).
   - **Location flow check** - whether backdrop changes read as a planned
     flow or random jumping.
   - **Scene variety/pacing check** - repeated camera movement/lighting
     runs and whether any interaction beats exist at all
     (`src/render/sceneVarietyCheck.ts`).
   None of these three guarantee good pacing or storytelling on their own -
   they catch the specific, mechanical repetition each one is named for.
   Treat a clean report as "no obvious mechanical problem found", not as
   "this script is good" - your own self-QA pass above is what actually
   judges that.

   **Orientation and target length.** `--type` fully controls both,
   automatically — nothing else to set:
   - `short` renders **portrait** (1080x1920) for upload as a YouTube Short.
     Target **2-5 minutes**, but because YouTube's own Shorts
     auto-detection cutoff is 3 minutes (as of this pipeline's last check —
     verify current policy, since a portrait video longer than that may
     upload fine but not actually get surfaced as a Short at all), aim for
     the **2-2.5 minute** low end of the range in practice, not the middle
     or top of it. Budget roughly **25-35** short lines across 7-10 scenes to
     land there — a prior real measurement on this pipeline's default voice
     came out to ~4.2 seconds per short line including TTS pacing, so the
     original "10-25 lines" estimate under-shoots the target; use the actual
     number below as the better starting guess and the Duration check (see
     below) as ground truth either way.
   - `landscape` renders **landscape** (1920x1080) for upload as a normal
     YouTube video. Target **7-15 minutes** — budget roughly 45-90 lines
     across 8-16 scenes. Building that many scenes/lines takes a while to
     render; say so.

   Line-count budgets above are a rough predictor only (actual duration
   depends on line length and TTS pacing) — `produce` prints a **Duration
   check** right after voice-over generation, comparing the real measured
   duration against this target window per type, and warns if it's outside
   it. Read that report; if it warns, trim or expand the script and
   re-produce rather than shipping something way outside the channel's own
   format for its type.

   **Illustration coverage check.** Both `save-script` and `produce` (and so
   `publish`) print an "Illustration coverage" report right after the script
   is saved. It now leads with the **footage-variety** signal that matters
   most: the cutaway ratio and whether any run of dialogue scenes is too
   long (see the required ratio above) - a warning here means the episode
   will read as mostly talking heads and needs more/better-spaced
   `"shotType": "cutaway"` scenes before producing. Underneath that, it
   still lists each scene's matched backdrop (`scenery=`) and topic diagram
   (`illustration=`, from
   `src/render/remotion/illustrations/concept-keywords.ts` - a small
   overlay diagram for concrete science/explainer topics, separate from
   cutaway shots and mostly relevant to that kind of episode, not a mystery/
   story one). Read the whole report before producing.
5. **Generate 3-5 candidate viral titles, then a thumbnail caption, before
   saving anything.** This is the "viral generator" step — do it explicitly,
   don't skip straight to a generic title. For each candidate, apply one
   concrete high-CTR pattern:
   - **Curiosity gap**: name the topic but withhold the outcome ("BIMO Lupa
     Siram Bunga... Sampai LULU Datang!").
   - **Question**: turn the hook into a direct question ("Kenapa Bunga BIMO
     Layu Semalam?").
   - **Number/outcome**: if the story has a count or a clear result, lead with
     it ("1 Cara Ajaib Bikin Bunga Layu Jadi Mekar Lagi").
   - **Contrast/emotion**: pair an emotional beat with the resolution ("Sedih
     Jadi Bahagia: Kisah BIMO dan LULU").
   Pick the strongest candidate that still **accurately** represents the
   story — a title or thumbnail that promises something the video doesn't
   deliver is misleading/clickbait and is explicitly against the channel's
   rules, never do that even if it would likely get more clicks. From the
   winning title, derive a short (2-5 word) ALL-CAPS thumbnail caption (e.g.
   "BUNGA AJAIB!?" or "KENAPA LAYU?") — this becomes `--thumbnail-text`. Pick
   which character should be featured (usually whoever has the most
   emotionally expressive moment) and an expression
   (`happy|curious|surprised`) that matches the hook's tone.
6. Write the rest of the SEO yourself from the story: a `--description` and
   comma-separated `--tags`. Include a handful of tags that match how someone
   would actually search for this exact topic (e.g. "how rainbows form",
   "why is the sky blue"), not just generic channel/genre tags. In the
   description, put 3-5 accurate hashtags (the topic + niche + `#Shorts` for
   a Short) on their own line — the first few become clickable above the
   title in the feed. Keep every tag and hashtag genuinely about this
   episode's content: off-topic trending tags get ignored or flagged by
   YouTube, and tags/hashtags only ever support discovery — real watch time
   and retention (the hook, the pacing, the story itself) is what actually
   decides whether a Short gets pushed to more feeds, not metadata.
7. **Run the whole rest of the pipeline in one command:**
   ```
   npx tsx src/cli/index.ts publish \
     --type short|landscape --title "<winning title>" --topic "<slug>" \
     --script-file data/scripts/<slug>.json \
     --thumbnail-text "<caption>" --thumbnail-character <name> --thumbnail-expression <happy|curious|surprised> \
     --description "<SEO description>" --tags "a,b,c"
   ```
   In one process this: saves the script, runs compliance -> voice-over ->
   render -> mux -> thumbnail, books the next free schedule slot under the
   daily quota, and uploads to YouTube with that slot converted to a UTC
   `publishAt` **if** `data/youtube-token.json` already exists — then prints
   the final report. Do not call `save-script`/`produce`/`schedule`/`upload`
   one at a time yourself for a normal run; `publish` already chains them in
   the right order and order matters (e.g. scheduling before uploading,
   refusing to upload anything that isn't `ready`/`pass`). Read its final
   report and relay it to the user:
   - If it stops after step 2/4 with `Compliance check: blocked` or
     `needs_revision`, do not retry the same script. Tell the user what was
     flagged; rewrite the script and run `publish` again on a fresh script, or
     surface it to the user. Never force it through.
   - If it stops after step 4/4 saying YouTube isn't authorized, tell the user
     the video is produced and locally scheduled (give them the
     `data/render/<content_id>/` paths) and that uploading needs one-time
     setup: a Google Cloud OAuth client (YouTube Data API v3 enabled, type
     "TVs and Limited Input devices"), its id/secret saved to
     `data/youtube-credentials.json` (or
     `GOOGLE_OAUTH_CLIENT_ID`/`GOOGLE_OAUTH_CLIENT_SECRET` env vars), then
     `youtube-device-auth` once. Also remind them the network allowlist (if
     this is running in a sandboxed environment) needs `oauth2.googleapis.com`,
     `www.googleapis.com` and `accounts.google.com` before any of this can
     reach Google — propose that network change only once they're actually
     ready to authorize, not speculatively. Once authorized, for a video that
     already has `production_status=ready`, use
     `upload --content-id <id> --publish-at ...` directly instead of
     re-running `publish`, since `publish` always creates a fresh content row.
   - Only ever report the video as "uploaded" or "scheduled on YouTube" once
     `publish` (or `upload`) actually printed a `videoId`/`videoUrl` — never
     state that from assumption.
   - Paste the final report's JSON back to the user as-is (CHANNEL / CONTENT /
     PRODUCTION / COMPLIANCE / UPLOAD / SCHEDULER).

   The granular commands (`save-script`, `produce`, `schedule`, `upload`,
   `report`, `render-thumbnail`) still exist and are useful for debugging a
   stuck piece of content or iterating on just the thumbnail — but a normal
   video/Short generation run should be this one `publish` call, not four
   separate ones.

## Hard rules (do not bend these even if asked)

- Main characters are never human.
- Never invent an "upload succeeded" or "scheduled on YouTube" result — only
  report what a CLI command actually returned.
- Never call `upload` on content whose `production_status` isn't `ready` or
  whose `compliance_status` isn't `pass` (the CLI already refuses this, but
  don't try to bypass it).
- Never hand-edit `schedules` rows or skip `schedule` before `upload` — that's
  how duplicate slots happen.
- Treat the compliance checker as a first-pass keyword screen only, not a
  guarantee of YouTube policy compliance or monetization eligibility — say
  this plainly if the user asks.
- A hook, title or thumbnail must never promise something the video doesn't
  actually contain. "Viral" means a strong, honest hook/title/thumbnail picked
  from the patterns above — never misleading clickbait, even if asked for.
