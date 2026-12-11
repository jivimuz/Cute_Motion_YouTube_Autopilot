import type { ContentType } from "../db/types.js";

export interface DurationTarget {
  minMinutes: number;
  maxMinutes: number;
}

// landscape uploads as a normal long-form YouTube video; short uploads as a
// YouTube Short (portrait). These are this channel's own target windows -
// note the honesty caveat in runDurationCheck below about YouTube's own
// Shorts eligibility cutoff, which is narrower than this channel's 5-minute
// upper bound.
export const DURATION_TARGETS: Record<ContentType, DurationTarget> = {
  landscape: { minMinutes: 7, maxMinutes: 15 },
  short: { minMinutes: 2, maxMinutes: 5 },
};

export interface DurationCheckResult {
  status: "ok" | "warning";
  notes: string[];
  durationMinutes: number;
}

/**
 * Checks a produced timeline's actual (TTS-measured) duration against this
 * channel's target window for its content type. Script length is only a
 * rough predictor of final duration (line length, pacing and gaps all
 * affect it), so this runs *after* voice-over generation against the real
 * measured duration, not as a pre-flight estimate.
 */
export function runDurationCheck(totalDurationMs: number, contentType: ContentType): DurationCheckResult {
  const durationMinutes = totalDurationMs / 60000;
  const target = DURATION_TARGETS[contentType];
  const notes: string[] = [
    `Measured duration: ${durationMinutes.toFixed(1)} min. Target for ${contentType}: ${target.minMinutes}-${target.maxMinutes} min.`,
  ];

  let status: "ok" | "warning" = "ok";
  if (durationMinutes < target.minMinutes) {
    status = "warning";
    notes.push(
      `Shorter than the ${contentType} target - consider adding more scenes/lines (or re-check this is really meant to be a ${contentType}).`
    );
  } else if (durationMinutes > target.maxMinutes) {
    status = "warning";
    notes.push(
      `Longer than the ${contentType} target - consider trimming scenes/lines (or re-check this is really meant to be a ${contentType}).`
    );
  }

  if (contentType === "short" && durationMinutes > 3) {
    notes.push(
      "Heads-up: YouTube's own Shorts auto-detection cutoff is 3 minutes (as of this pipeline's last check) - a portrait " +
        "video longer than that may upload fine but not actually be surfaced as a Short. Verify current YouTube policy " +
        "before relying on anything between 3 and 5 minutes being treated as a Short."
    );
  }

  return { status, notes, durationMinutes };
}
