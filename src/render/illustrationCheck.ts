import type { Script } from "../tts/voiceover.js";
import { pickScenery, type SceneryKind } from "./remotion/scenery-keywords.js";
import { pickConcept, type ConceptKind } from "./remotion/illustrations/concept-keywords.js";

export interface SceneIllustrationReport {
  sceneNumber: number;
  scenery: SceneryKind;
  concept: ConceptKind;
}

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
  const scenes: SceneIllustrationReport[] = script.scenes.map((scene) => ({
    sceneNumber: scene.sceneNumber,
    scenery: pickScenery(sceneText(scene)),
    concept: pickConcept(sceneText(scene)),
  }));

  const notes: string[] = [];
  const uncovered = scenes.filter((s) => s.concept === "none");
  const coveredCount = scenes.length - uncovered.length;

  if (coveredCount === 0) {
    notes.push(
      "No scene matched any known topic illustration - the whole episode will render with only a generic backdrop " +
        "and character acting, no concept/topic diagram. If the episode's main subject isn't covered yet (check " +
        "the keyword lists in src/render/remotion/illustrations/concept-keywords.ts), either phrase the environment/" +
        "dialogue using a recognized keyword, or add a new illustration for this topic before shipping."
    );
  } else if (uncovered.length > 0) {
    notes.push(
      `${uncovered.length}/${scenes.length} scene(s) have no matching topic illustration: scene(s) ` +
        uncovered.map((s) => s.sceneNumber).join(", ") +
        ". These scenes will show only the backdrop and characters, with no concept/topic diagram overlay."
    );
  } else {
    notes.push("Every scene matched a known topic illustration.");
  }

  for (const s of scenes) {
    notes.push(`  scene ${s.sceneNumber}: scenery=${s.scenery}, illustration=${s.concept}`);
  }

  return { status: uncovered.length > 0 ? "warning" : "ok", notes, scenes };
}
