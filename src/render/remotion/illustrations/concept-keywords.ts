// Pure text -> science/topic-concept matching, with no React/Remotion
// imports, so it can be reused both by the renderer (Concept.tsx) and by a
// plain Node-side illustration-coverage check run from the CLI.

export type ConceptKind =
  | "rainbow"
  | "waterCycle"
  | "magnet"
  | "plantGrowth"
  | "flower"
  | "space"
  | "volcano"
  | "sound"
  | "shadow"
  | "cat"
  | "dog"
  | "bird"
  | "fish"
  | "insect"
  | "none";

export const CONCEPT_KEYWORDS: Record<Exclude<ConceptKind, "none">, string[]> = {
  // Beyond the word "rainbow"/"prism" itself, cover how a story actually
  // narrates the light-splitting explanation (the real educational payload),
  // so that scene gets the diagram too - not just the establishing/finale
  // shots that happen to say "rainbow" outright. Each phrase stays specific
  // to optics (not bare "bends"/"splits" alone) to avoid false-matching an
  // unrelated story.
  rainbow: [
    "rainbow",
    "pelangi",
    "prism",
    "prisma",
    "refract",
    "refracts",
    "refracting",
    "refraction",
    "bends the light",
    "light bends",
    "bend the light",
    "splits into colors",
    "splitting into colors",
    "split into colors",
    "hiding every color",
  ],
  waterCycle: [
    "water cycle",
    "siklus air",
    "evaporate",
    "evaporates",
    "evaporating",
    "evaporation",
    "condensation",
    "kondensasi",
    "uap air",
  ],
  magnet: ["magnet", "magnetic", "magnetik"],
  plantGrowth: ["seed", "seeds", "seedling", "benih", "germinate", "germinating", "tumbuhan", "bud", "budding", "kuncup", "berkecambah"],
  // Distinct from plantGrowth (seed -> seedling) - a flower wilting/reviving
  // is a different visual story (health going down then up), not growth.
  flower: [
    "flower",
    "flowers",
    "bunga",
    "petal",
    "petals",
    "kelopak",
    "wilt",
    "wilts",
    "wilted",
    "wilting",
    "layu",
    "bloom",
    "blooms",
    "blooming",
    "mekar",
    "blossom",
    "blossoms",
  ],
  space: ["planet", "galaxy", "galaksi", "luar angkasa", "orbit", "satellite", "satelit", "comet", "komet"],
  volcano: ["volcano", "gunung berapi", "lava", "erupt", "erupts", "erupting", "erupted", "erupsi"],
  sound: ["sound wave", "gelombang suara", "echo", "gema", "getaran suara"],
  shadow: ["shadow", "bayangan", "silhouette"],
  // Animal/nature topics - a kids science & nature channel talks about real
  // animals constantly, and a video with no matching concept left the
  // episode with zero illustrations at all (e.g. a video about cats).
  cat: ["cat", "cats", "kitten", "kittens", "kucing", "anak kucing", "whiskers", "kumis kucing", "meong", "purr", "purring"],
  dog: ["dog", "dogs", "puppy", "puppies", "anjing", "anak anjing", "bark", "barking", "menggonggong"],
  bird: ["bird", "birds", "burung", "beak", "paruh", "nest", "sarang burung", "chirp", "berkicau"],
  fish: ["fish", "ikan", "gill", "gills", "insang", "fin", "fins", "sirip", "aquarium", "akuarium"],
  insect: [
    "insect",
    "insects",
    "serangga",
    "butterfly",
    "butterflies",
    "kupu-kupu",
    "bee",
    "bees",
    "lebah",
    "ant",
    "ants",
    "semut",
    "antenna",
    "antennae",
    "antena",
  ],
};

function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

export function pickConcept(text: string): ConceptKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(CONCEPT_KEYWORDS) as [ConceptKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "none";
}
