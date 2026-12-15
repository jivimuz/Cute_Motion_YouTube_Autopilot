import type { Script } from "../tts/voiceover.js";
import { pickScenery, type SceneryKind } from "./remotion/scenery-keywords.js";
import { pickConcept, type ConceptKind } from "./remotion/illustrations/concept-keywords.js";
import { pickCutaway, type CutawayKind } from "./remotion/illustrations/cutaway-keywords.js";

export interface SceneIllustrationReport {
  sceneNumber: number;
  scenery: SceneryKind;
  concept: ConceptKind;
  shotType: "dialogue" | "cutaway";
  cutaway?: CutawayKind;
}

// A script that is ALL dialogue scenes (two characters standing in front of
// a backdrop, forever) is the exact "poor footage, nothing but talking"
// complaint this check exists to catch - regardless of whether any concept
// diagram matched. A healthy episode spaces real cutaway ("evidence") shots
// through its runtime instead of front- or back-loading them.
// The character is a supplementary host/narrator now, not the main visual
// carrier - illustration/cutaway shots must be the majority of the runtime,
// with the character dropping in to react, bridge, or land the reveal, not
// carrying long dialogue stretches on its own. Raised from the earlier
// 20%/3-in-a-row minimums for exactly that reason.
const MIN_CUTAWAY_RATIO = 0.5;
const MAX_CONSECUTIVE_DIALOGUE = 2;

export interface IllustrationCheckResult {
  status: "ok" | "warning";
  notes: string[];
  scenes: SceneIllustrationReport[];
}

function sceneText(scene: Script["scenes"][number]): string {
  return `${scene.environment ?? ""} ${scene.background ?? ""} ${scene.lines.map((l) => l.text).join(" ")}`;
}

/**
 * A scene always gets *some* backdrop (pickScenery falls back to a real,
 * furnished "default" meadow, never a blank canvas), but a scene whose text
 * matches no science/topic concept gets no illustrated diagram at all - that
 * was the actual gap behind a "video about cats has no illustration"
 * complaint, since neither "cat" nor "kucing" matched any concept keyword.
 *
 * This is a best-effort, keyword-driven coverage check, not a guarantee the
 * visuals are a good fit - it only tells you whether the renderer currently
 * recognizes the topic at all, the same way runComplianceCheck is a keyword
 * screen, not a guarantee of policy compliance.
 */
export function runIllustrationCheck(script: Script): IllustrationCheckResult {
  const scenes: SceneIllustrationReport[] = script.scenes.map((scene) => {
    const shotType = scene.shotType === "cutaway" ? "cutaway" : "dialogue";
    return {
      sceneNumber: scene.sceneNumber,
      scenery: pickScenery(sceneText(scene)),
      concept: pickConcept(sceneText(scene)),
      shotType,
      cutaway: shotType === "cutaway" ? pickCutaway(sceneText(scene)) : undefined,
    };
  });

  const notes: string[] = [];
  let warn = false;

  const cutawayCount = scenes.filter((s) => s.shotType === "cutaway").length;
  const cutawayRatio = scenes.length > 0 ? cutawayCount / scenes.length : 0;
  if (cutawayCount === 0) {
    warn = true;
    notes.push(
      "0 cutaway scenes - every single scene is the same two-characters-standing-in-front-of-a-backdrop shot for " +
        "the whole runtime. This is exactly the 'poor footage, boring to watch' problem: set \"shotType\": \"cutaway\" " +
        "on roughly 1 in 4-5 scenes (a photo/newspaper/map/clock/etc. full-bleed shot - see AGENTS.md) before shipping."
    );
  } else if (cutawayRatio < MIN_CUTAWAY_RATIO) {
    warn = true;
    notes.push(
      `Only ${cutawayCount}/${scenes.length} scene(s) (${Math.round(cutawayRatio * 100)}%) are cutaway shots - below ` +
        `the recommended ~${Math.round(MIN_CUTAWAY_RATIO * 100)}% minimum. Add a few more "shotType": "cutaway" scenes ` +
        "so the episode doesn't read as mostly talking heads."
    );
  }

  let consecutiveDialogue = 0;
  const longDialogueRuns: number[] = [];
  for (const s of scenes) {
    if (s.shotType === "dialogue") {
      consecutiveDialogue++;
      if (consecutiveDialogue === MAX_CONSECUTIVE_DIALOGUE + 1) longDialogueRuns.push(s.sceneNumber);
    } else {
      consecutiveDialogue = 0;
    }
  }
  if (longDialogueRuns.length > 0) {
    warn = true;
    notes.push(
      `More than ${MAX_CONSECUTIVE_DIALOGUE} dialogue scenes in a row ending at scene(s) ${longDialogueRuns.join(", ")} - ` +
        "break up long dialogue runs with a cutaway shot so the visual pacing doesn't go stale."
    );
  }

  const uncovered = scenes.filter((s) => s.shotType === "dialogue" && s.concept === "none");
  if (uncovered.length > 0 && uncovered.length < scenes.length) {
    notes.push(
      `${uncovered.length} dialogue scene(s) have no matching topic diagram overlay (scene(s) ` +
        uncovered.map((s) => s.sceneNumber).join(", ") +
        ") - usually fine for a story-driven episode; only worth addressing if the topic is a concrete, explainable concept."
    );
  }

  if (!warn) notes.unshift("Footage variety looks healthy: cutaway shots are present and reasonably spaced.");

  for (const s of scenes) {
    notes.push(
      `  scene ${s.sceneNumber}: shotType=${s.shotType}${s.cutaway ? ` (${s.cutaway})` : ""}, scenery=${s.scenery}, illustration=${s.concept}`
    );
  }

  return { status: warn ? "warning" : "ok", notes, scenes };
}
