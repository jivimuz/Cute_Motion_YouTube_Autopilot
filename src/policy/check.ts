import type { Script } from "../tts/voiceover.js";

export interface ComplianceResult {
  status: "pass" | "needs_revision" | "blocked";
  notes: string[];
}

// Best-effort keyword screen only - this is NOT a substitute for human review
// and does NOT guarantee YouTube policy compliance or monetization eligibility.
const BLOCKED_PATTERNS: RegExp[] = [
  /\b(suicide|self[- ]harm|cutting yourself)\b/i,
  /\b(kill (yourself|him|her|them)|murder)\b/i,
  /\b(sexual|porn|nude|naked)\b/i,
  /\b(drugs?|cocaine|heroin|overdose)\b/i,
  /\b(how to (make|build) a (bomb|weapon|gun))\b/i,
  /\bgive (me|us) your (address|phone number|password)\b/i,
  /\bmeet (me|us) (alone|in person|somewhere)\b/i,
  /\bdon'?t tell your parents\b/i,
  /\btantangan berbahaya|tantangan maut\b/i,
  /\bbunuh diri\b/i,
];

const NEEDS_REVISION_PATTERNS: RegExp[] = [
  /\b(blood|gore|graphic violence)\b/i,
  /\b(scary|terrifying|nightmare)\b.{0,20}\b(extreme|intense)\b/i,
  /\b(gun|knife|weapon)\b/i,
  /\b(hate|racist|slur)\b/i,
  /\bpersonal information\b/i,
];

function allText(script: Script): string {
  return script.scenes
    .flatMap((s) => [s.environment ?? "", ...s.lines.map((l) => l.text)])
    .join(" \n ");
}

/**
 * Automated pre-upload screen (Section 9 of the operating spec). Flags
 * obvious child-safety, copyright-shaped and advertiser-unfriendly language
 * before a human/production pipeline commits to render+upload. A `pass`
 * here is an internal checkpoint, never a guarantee of YouTube approval.
 */
export function runComplianceCheck(script: Script): ComplianceResult {
  const text = allText(script);
  const notes: string[] = [];

  for (const re of BLOCKED_PATTERNS) {
    if (re.test(text)) {
      notes.push(`BLOCKED pattern matched: ${re}`);
    }
  }
  if (notes.length > 0) {
    return { status: "blocked", notes };
  }

  for (const re of NEEDS_REVISION_PATTERNS) {
    if (re.test(text)) {
      notes.push(`Needs human review - matched: ${re}`);
    }
  }
  if (notes.length > 0) {
    return { status: "needs_revision", notes };
  }

  return { status: "pass", notes: ["No blocked or flagged language found by the automated keyword screen."] };
}
