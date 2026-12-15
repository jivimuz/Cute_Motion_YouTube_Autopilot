import type { Script } from "../tts/voiceover.js";

export interface SceneVarietyCheckResult {
  status: "ok" | "warning";
  notes: string[];
}

const MAX_SAME_CAMERA_MOVEMENT_RUN = 3;
const MAX_SAME_LIGHTING_RUN = 5;

/**
 * A deterministic, code-only "pacing is monotonous" detector - the kind of
 * thing a senior editor would flag on a first pass: the same camera
 * movement fired scene after scene, or the whole episode stuck on one
 * lighting mood with no beat change. This is a heuristic screen, same
 * spirit as runComplianceCheck/runDurationCheck - it catches the most
 * obvious repetition, it doesn't judge whether pacing is actually good.
 */
export function runSceneVarietyCheck(script: Script): SceneVarietyCheckResult {
  const notes: string[] = [];
  let warn = false;

  let run = 1;
  let lastMovement: string | undefined;
  for (let i = 0; i < script.scenes.length; i++) {
    const movement = (script.scenes[i].cameraMovement ?? "none").toLowerCase();
    if (movement === lastMovement && movement !== "none") {
      run++;
      if (run === MAX_SAME_CAMERA_MOVEMENT_RUN + 1) {
        warn = true;
        notes.push(
          `Camera movement "${movement}" repeats ${run} scenes in a row ending at scene ${script.scenes[i].sceneNumber} - ` +
            "vary it (or use \"none\") so consecutive scenes don't all push/pan the exact same way."
        );
      }
    } else {
      run = 1;
    }
    lastMovement = movement;
  }

  let lightingRun = 1;
  let lastLighting: string | undefined;
  for (let i = 0; i < script.scenes.length; i++) {
    const lighting = (script.scenes[i].lighting ?? "soft").toLowerCase();
    if (lighting === lastLighting) {
      lightingRun++;
      if (lightingRun === MAX_SAME_LIGHTING_RUN + 1) {
        warn = true;
        notes.push(
          `Lighting "${lighting}" holds unchanged for ${lightingRun} scenes in a row ending at scene ${script.scenes[i].sceneNumber} - ` +
            "a long episode usually has at least one lighting/mood shift (e.g. day->night, calm->stormy) to mark a turn in the story."
        );
      }
    } else {
      lightingRun = 1;
    }
    lastLighting = lighting;
  }

  // "interaction" (point/together/jump) is a physical beat for an on-screen
  // character - meaningless on a character-less, narrator-only "full cerita
  // dan ilustrasi" script (every scene "dialogue", i.e. has a character, is
  // what actually needs this check; a 100%-cutaway script would otherwise
  // always get a false "0 interaction beats" warning it can never fix).
  const hasAnyCharacterScene = script.scenes.some((s) => s.shotType !== "cutaway");
  const interactionCount = script.scenes.filter((s) => s.interaction).length;
  if (hasAnyCharacterScene && script.scenes.length >= 6 && interactionCount === 0) {
    warn = true;
    notes.push(
      "0 scenes use the \"interaction\" field (point/together/jump) across a 6+ scene script - every scene is just " +
        "characters standing and talking with no physical beat. Add 2-4 interaction beats spread across the script."
    );
  }

  if (!warn) notes.push("No obvious pacing repetition found (camera movement, lighting and interaction beats vary reasonably).");

  return { status: warn ? "warning" : "ok", notes };
}
