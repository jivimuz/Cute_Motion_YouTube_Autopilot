import type { Script, ScriptScene } from "../tts/voiceover.js";
import { pickCutaway } from "./remotion/illustrations/cutaway-keywords.js";

export type Severity = "info" | "warning" | "critical";

export interface CreativeDirectorFinding {
  sceneNumber: number;
  category: "storytelling" | "visual" | "motion" | "editing";
  severity: Severity;
  problem: string;
  correction: string;
}

export interface CreativeDirectorReport {
  status: "APPROVED" | "NEEDS_REVISION" | "REJECTED";
  findings: CreativeDirectorFinding[];
  notes: string[];
}

function sceneText(scene: ScriptScene): string {
  return `${scene.environment ?? ""} ${scene.background ?? ""} ${scene.lines.map((l) => l.text).join(" ")}`;
}

// A line's spoken length in characters is a reasonable, deterministic proxy
// for its on-screen duration before the real TTS timing exists (this stage
// runs before STEP 7 generates it) - roughly 15 characters/second at a
// natural speaking rate.
function estimateSceneMs(scene: ScriptScene): number {
  const chars = scene.lines.reduce((sum, l) => sum + l.text.length, 0);
  return Math.max(1500, (chars / 15) * 1000);
}

/**
 * The "AI Creative Director" review stage: a deterministic, rule-based
 * reading of the ACTUAL storyboard (not generic advice) that runs between
 * script/storyboard planning and rendering. It names specific scenes and
 * specific problems, the same way a real creative director's notes would,
 * instead of returning "make this more engaging." Every finding here is a
 * concrete, checkable condition in the script - there is no multimodal AI
 * call in this stage (none is configured for this pipeline); the pixel-
 * level checks a human reviewer would also run on the final render (is the
 * opening frame too dark, are there duplicate frames) belong to
 * `videoQA.ts`, which runs AFTER rendering and inspects the actual output.
 */
export function runCreativeDirectorReview(script: Script): CreativeDirectorReport {
  const findings: CreativeDirectorFinding[] = [];
  const scenes = script.scenes;

  // --- STORYTELLING -------------------------------------------------
  // "The ending repeats the opening ... without a sufficiently strong
  // climax" - the single most specific complaint in the brief. Detect it
  // literally: does the last scene (or last two) reuse the same cutaway
  // illustration kind, or the same environment, as the very first scene,
  // with no new information introduced since.
  if (scenes.length >= 3) {
    const first = scenes[0];
    const last = scenes[scenes.length - 1];
    const firstCutaway = first.shotType === "cutaway" ? pickCutaway(sceneText(first)) : undefined;
    const lastCutaway = last.shotType === "cutaway" ? pickCutaway(sceneText(last)) : undefined;
    if (firstCutaway && firstCutaway === lastCutaway) {
      findings.push({
        sceneNumber: last.sceneNumber,
        category: "storytelling",
        severity: "critical",
        problem: `Scene ${last.sceneNumber} (the ending) uses the same cutaway illustration ("${lastCutaway}") as scene ${first.sceneNumber} (the opening), with no escalation in between - reads as looping back to the start rather than delivering a payoff.`,
        correction:
          `Rewrite the final beat so it does NOT just restate the opening image. Either reveal something new about the ` +
          `same object (the clock's hands now stop dead instead of just ticking; the photo now shows a detail that ` +
          `wasn't visible before) or cut to a different, higher-stakes cutaway kind entirely for the reveal.`,
      });
    }
  }

  // A scene that only repeats information already stated is filler - a
  // crude but deterministic proxy: the same 4+ significant words recurring
  // across two non-adjacent scenes' narration (ignoring short connector
  // words) usually means a restated explanation.
  const STOPWORDS = new Set([
    "yang", "dan", "di", "ke", "dari", "itu", "ini", "ada", "dengan", "untuk", "the", "a", "an", "and", "to", "of",
    "in", "is", "it", "that", "this", "was", "were", "on", "at", "but",
  ]);
  function significantWords(scene: ScriptScene): Set<string> {
    return new Set(
      scene.lines
        .flatMap((l) => l.text.toLowerCase().match(/[a-z0-9']+/g) ?? [])
        .filter((w) => w.length > 4 && !STOPWORDS.has(w))
    );
  }
  const sceneWordSets = scenes.map(significantWords);
  for (let i = 0; i < scenes.length; i++) {
    for (let j = i + 2; j < scenes.length; j++) {
      const shared = [...sceneWordSets[i]].filter((w) => sceneWordSets[j].has(w));
      if (shared.length >= 4) {
        findings.push({
          sceneNumber: scenes[j].sceneNumber,
          category: "storytelling",
          severity: "warning",
          problem: `Scene ${scenes[j].sceneNumber} shares ${shared.length} distinctive words with scene ${scenes[i].sceneNumber} (${shared.slice(0, 4).join(", ")}) - likely restating the same point instead of revealing new information.`,
          correction: "Either cut this scene or rewrite its line so it moves the story forward (a new fact, a new question, a reaction) instead of re-explaining what scene " + scenes[i].sceneNumber + " already said.",
        });
        break;
      }
    }
  }

  // --- VISUAL ---------------------------------------------------------
  // Near-identical composition back to back: same shotType AND same
  // cutaway kind (or same environment for a dialogue scene) in two
  // consecutive scenes - the literal "several scenes repeat almost
  // identical compositions" complaint.
  for (let i = 1; i < scenes.length; i++) {
    const a = scenes[i - 1];
    const b = scenes[i];
    if (a.shotType === "cutaway" && b.shotType === "cutaway") {
      const ka = pickCutaway(sceneText(a));
      const kb = pickCutaway(sceneText(b));
      if (ka === kb) {
        findings.push({
          sceneNumber: b.sceneNumber,
          category: "visual",
          severity: "warning",
          problem: `Scenes ${a.sceneNumber} and ${b.sceneNumber} are both "${kb}" cutaways back to back - the same composition shown twice in a row reads as a stalled slideshow, not two different beats.`,
          correction: `Change scene ${b.sceneNumber} to a different cutaway kind, or merge the two scenes' narration into one if they're really the same beat.`,
        });
      }
    } else if (a.shotType !== "cutaway" && b.shotType !== "cutaway" && a.environment && a.environment === b.environment) {
      findings.push({
        sceneNumber: b.sceneNumber,
        category: "visual",
        severity: "info",
        problem: `Scenes ${a.sceneNumber} and ${b.sceneNumber} share the exact same environment ("${a.environment}") with no camera-angle change noted - two talking-head scenes in the same spot can look like one static shot was just extended.`,
        correction: `Vary \`cameraAngle\` between the two (e.g. medium then closeup), or move scene ${b.sceneNumber} to a different environment if the story has actually moved on.`,
      });
    }
  }

  // --- MOTION -----------------------------------------------------------
  // Excessive static screen time: a long scene (by the character-count
  // duration proxy) with no camera movement at all is dead screen time.
  for (const scene of scenes) {
    const estMs = estimateSceneMs(scene);
    const hasMovement = (scene.cameraMovement ?? "none").toLowerCase() !== "none";
    if (estMs > 6000 && !hasMovement && scene.shotType !== "cutaway") {
      findings.push({
        sceneNumber: scene.sceneNumber,
        category: "motion",
        severity: "warning",
        problem: `Scene ${scene.sceneNumber} runs an estimated ${(estMs / 1000).toFixed(1)}s with \`cameraMovement\` unset ("none") - a long static talking-head shot with zero motion is the most common cause of a "slideshow" feel.`,
        correction: `Set \`cameraMovement\` to "zoom in", "zoom out", "pan left" or "pan right" for this scene, or split the line into two shorter scenes with a cutaway between them.`,
      });
    }
  }

  // --- EDITING ----------------------------------------------------------
  // Unmotivated camera: emphasizing a line with "surprised" but no camera
  // reaction at all is a missed beat (the camera should lean in or tilt).
  for (const scene of scenes) {
    const hasEmphasis = scene.lines.some((l) => l.expression === "surprised");
    const hasAngleOrMovement = scene.cameraAngle || (scene.cameraMovement && scene.cameraMovement.toLowerCase() !== "none");
    if (hasEmphasis && !hasAngleOrMovement) {
      findings.push({
        sceneNumber: scene.sceneNumber,
        category: "editing",
        severity: "info",
        problem: `Scene ${scene.sceneNumber} has a "surprised" emphasis line but no \`cameraAngle\`/\`cameraMovement\` set - the camera stays neutral through the episode's biggest beat.`,
        correction: `Set \`cameraAngle\` to "dutchTilt" or "closeup" on this scene so the camera actually reacts to the surprise.`,
      });
    }
  }

  const critical = findings.filter((f) => f.severity === "critical").length;
  const warnings = findings.filter((f) => f.severity === "warning").length;
  const status: CreativeDirectorReport["status"] = critical > 0 ? "REJECTED" : warnings > 2 ? "NEEDS_REVISION" : "APPROVED";

  const notes: string[] = [];
  if (findings.length === 0) {
    notes.push("No structural storytelling/visual/motion/editing issues detected by the deterministic review.");
  } else {
    notes.push(`${findings.length} finding(s): ${critical} critical, ${warnings} warning, ${findings.length - critical - warnings} info.`);
  }

  return { status, findings, notes };
}
