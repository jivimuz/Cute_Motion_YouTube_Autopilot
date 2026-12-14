import type { Script } from "../tts/voiceover.js";
import { pickScenery, type SceneryKind } from "./remotion/scenery-keywords.js";

export interface SceneLocationReport {
  sceneNumber: number;
  environment: string;
  scenery: SceneryKind;
}

interface LocationRun {
  scenery: SceneryKind;
  sceneNumbers: number[];
}

export interface LocationFlowCheckResult {
  status: "ok" | "warning";
  notes: string[];
  scenes: SceneLocationReport[];
}

function sceneLocationText(scene: Script["scenes"][number]): string {
  return `${scene.background ?? ""} ${scene.environment ?? ""}`;
}

/**
 * Flags a script whose resolved backdrop keeps changing scene to scene with
 * barely a beat in each place - the concrete, checkable half of a "feels
 * like it's jumping around" complaint. This can only see *how often and how
 * briefly* the backdrop changes, not *why* - it cannot tell a deliberate
 * "they travel there for a reason" cut from an arbitrary one, so a clean
 * report here is not a substitute for actually planning the location flow
 * before writing the scene-by-scene script (see AGENTS.md).
 */
export function runLocationFlowCheck(script: Script): LocationFlowCheckResult {
  const scenes: SceneLocationReport[] = script.scenes.map((scene) => ({
    sceneNumber: scene.sceneNumber,
    environment: scene.environment ?? "(none)",
    scenery: pickScenery(sceneLocationText(scene)),
  }));

  const runs: LocationRun[] = [];
  for (const s of scenes) {
    const last = runs[runs.length - 1];
    if (last && last.scenery === s.scenery) {
      last.sceneNumbers.push(s.sceneNumber);
    } else {
      runs.push({ scenery: s.scenery, sceneNumbers: [s.sceneNumber] });
    }
  }

  const notes: string[] = [];
  let status: "ok" | "warning" = "ok";

  const singleSceneRuns = runs.filter((r) => r.sceneNumbers.length === 1);
  const sandwichedSingleRuns = runs.filter(
    (r, i) => r.sceneNumbers.length === 1 && i > 0 && i < runs.length - 1
  );

  if (runs.length > 1 && singleSceneRuns.length / runs.length >= 0.5) {
    status = "warning";
    notes.push(
      `The backdrop changes on almost every scene (${runs.length} locations across ${scenes.length} scenes, ` +
        "most used for only a single scene). Unless each change is a deliberate story beat - the characters " +
        "travel somewhere for a reason the dialogue actually states - this reads as the story jumping around " +
        "rather than a planned flow. Plan a short location outline first (which places the story uses, in what " +
        "order, and why each change happens) before writing the scene-by-scene script."
    );
  } else if (sandwichedSingleRuns.length > 0) {
    status = "warning";
    notes.push(
      "One or more locations appear for only a single scene, sandwiched between other locations " +
        "(e.g. lab, lab, cave, lab). Double check that brief visit is a deliberate story beat stated in the " +
        "dialogue, not an accidental jump."
    );
  } else {
    notes.push("Location flow looks intentional: no location is visited for less than a full beat.");
  }

  notes.push("  flow: " + runs.map((r) => `${r.scenery} (scene ${r.sceneNumbers.join("-")})`).join(" -> "));

  return { status, notes, scenes };
}
