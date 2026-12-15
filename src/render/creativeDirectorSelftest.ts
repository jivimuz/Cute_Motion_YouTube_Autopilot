import { runCreativeDirectorReview } from "./creativeDirector.js";
import type { Script } from "../tts/voiceover.js";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

// A script that reproduces the exact complaint from the reference video:
// opens on a clock cutaway, ends on an identical clock cutaway, with
// nothing escalating in between.
const loopingClockScript: Script = {
  scenes: [
    {
      sceneNumber: 1,
      environment: "old house",
      shotType: "cutaway",
      lines: [{ speaker: "narrator", text: "Jam tua itu berbunyi setiap tengah malam." }],
    },
    {
      sceneNumber: 2,
      environment: "living room",
      lines: [
        { speaker: "narrator", text: "Warga sekitar mulai curiga." },
        { speaker: "ANA", text: "Aku dengar suaranya lagi tadi malam." },
      ],
    },
    {
      sceneNumber: 3,
      environment: "old house",
      shotType: "cutaway",
      lines: [{ speaker: "narrator", text: "Jam itu masih berbunyi setiap tengah malam, sampai sekarang." }],
    },
  ],
};
const loopingReport = runCreativeDirectorReview(loopingClockScript);
assert(loopingReport.status === "REJECTED", `expected REJECTED for looping clock ending, got ${loopingReport.status}`);
assert(
  loopingReport.findings.some((f) => f.category === "storytelling" && f.severity === "critical"),
  "expected a critical storytelling finding for the repeated opening/ending cutaway"
);

// A clean, varied script should pass with no findings.
const cleanScript: Script = {
  scenes: [
    {
      sceneNumber: 1,
      environment: "old house",
      shotType: "cutaway",
      cameraMovement: "zoom in",
      lines: [{ speaker: "narrator", text: "Sebuah foto tua ditemukan tersembunyi di balik dinding." }],
    },
    {
      sceneNumber: 2,
      environment: "living room",
      cameraMovement: "pan left",
      lines: [
        { speaker: "narrator", text: "Warga mulai menyelidiki asal foto itu." },
        { speaker: "ANA", text: "Siapa orang di foto ini?" },
      ],
    },
    {
      sceneNumber: 3,
      environment: "forest",
      shotType: "cutaway",
      cameraMovement: "pan right",
      transition: "flash",
      narrativePurpose: "climax reveal",
      lines: [{ speaker: "narrator", text: "Jejak itu berakhir di sebuah makam tak bertanda." }],
    },
  ],
};
const cleanReport = runCreativeDirectorReview(cleanScript);
assert(cleanReport.status === "APPROVED", `expected APPROVED for clean varied script, got ${cleanReport.status}: ${JSON.stringify(cleanReport.findings)}`);

// A long static dialogue scene with no camera movement should warn (motion).
const staticScript: Script = {
  scenes: [
    {
      sceneNumber: 1,
      environment: "room",
      lines: [
        {
          speaker: "narrator",
          text:
            "Ini adalah sebuah cerita yang sangat panjang tentang sebuah rumah tua di pinggir kota yang sudah lama ditinggalkan oleh pemiliknya karena alasan yang tidak pernah benar-benar dijelaskan kepada warga sekitar.",
        },
      ],
    },
  ],
};
const staticReport = runCreativeDirectorReview(staticScript);
assert(
  staticReport.findings.some((f) => f.category === "motion"),
  "expected a motion finding for a long static scene with no camera movement"
);

console.log("creativeDirector selftest: all assertions passed");
