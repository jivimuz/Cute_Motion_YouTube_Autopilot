import { createChannel, createCharacter, createContent, updateContent } from "./repo.js";
import { scheduleContent, dailyQuotaReport } from "./scheduler.js";
import { closeDb } from "./db.js";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const channel = createChannel({
  channel_name: "Test Channel",
  niche: "kids-fantasy",
  target_audience: "3-7",
  language: "id",
  country: "ID",
  timezone: "Asia/Jakarta",
  brand_identity: null,
  visual_identity: null,
  storytelling_style: null,
  animation_style: null,
  voice_identity: null,
  is_made_for_kids: 1,
});

const char = createCharacter({
  channel_id: channel.channel_id,
  character_name: "BIMO",
  character_reference: JSON.stringify({ body: "round blue monster", eyes: "big round" }),
  color_palette: JSON.stringify({ primary: "#4C8BF5", secondary: "#FFD166" }),
  personality: "curious and gentle",
  voice_profile: JSON.stringify({ edgeTtsVoice: "id-ID-ArdiNeural", pitch: "+5Hz" }),
  habits: "hums when thinking",
});

// book 1 landscape + 3 shorts -> day should be full, 2nd landscape spills to next day
function makeReadyContent(type: "landscape" | "short") {
  let c = createContent({
    channel_id: channel.channel_id,
    title: `Sample ${type}`,
    topic: `topic-${type}-${Math.random()}`,
    content_type: type,
    script: JSON.stringify({ scenes: [] }),
    duration_seconds: type === "landscape" ? 1200 : 60,
    character_ids: JSON.stringify([char.character_id]),
  });
  c = updateContent(c.content_id, { production_status: "ready", compliance_status: "pass" });
  return c;
}

const l1 = await scheduleContent(makeReadyContent("landscape"));
const s1 = await scheduleContent(makeReadyContent("short"));
const s2 = await scheduleContent(makeReadyContent("short"));
const s3 = await scheduleContent(makeReadyContent("short"));
const l2 = await scheduleContent(makeReadyContent("landscape")); // should spill to next day
const s4 = await scheduleContent(makeReadyContent("short")); // should spill to next day

assert(l1.scheduled_date === s1.scheduled_date, "landscape/short share first day");
assert(l2.scheduled_date !== l1.scheduled_date, "2nd landscape must spill to a new day");
assert(s4.scheduled_date !== s1.scheduled_date, "4th short must spill to a new day");
assert(new Date(l2.scheduled_date) > new Date(l1.scheduled_date), "spillover day is later");

const report = dailyQuotaReport(channel.channel_id, channel.timezone, l1.scheduled_date);
assert(report.landscape.used === 1 && report.short.used === 3, "day 1 fully booked: 1 landscape + 3 shorts");

console.log("ALL SCHEDULER ASSERTIONS PASSED");
console.log({ l1, s1, s2, s3, l2, s4, report });

closeDb();
