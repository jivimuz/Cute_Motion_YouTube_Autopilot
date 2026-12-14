// Pure text -> scenery/weather matching, with no React/Remotion imports, so
// it can be reused both by the renderer (Background.tsx) and by a plain
// Node-side illustration-coverage check run from the CLI.

export type SceneryKind =
  | "garden"
  | "forest"
  | "river"
  | "island"
  | "beach"
  | "snow"
  | "pond"
  | "mountain"
  | "space"
  | "lab"
  | "cave"
  | "indoor"
  | "default";

// "lab" and "cave" are semantically indoor already; "indoor" is the
// generic case (a character's home, a treehouse/burrow interior, a
// cozy room) for scripts that are set inside without naming a lab or
// cave specifically.
export const INDOOR_SCENERY_KINDS: ReadonlySet<SceneryKind> = new Set(["lab", "cave", "indoor"]);

export const SCENERY_KEYWORDS: Record<Exclude<SceneryKind, "default">, string[]> = {
  garden: ["kebun", "garden", "bunga", "flower", "taman", "meadow", "padang"],
  forest: ["hutan", "forest", "pohon", "tree", "woods"],
  river: ["sungai", "river", "stream", "air mengalir", "creek"],
  island: ["pulau", "island", "floating", "awan", "cloud valley"],
  beach: ["pantai", "beach", "laut", "ocean", "sea", "pasir", "sand"],
  snow: ["salju", "snow", "bersalju", "winter", "es batu", "ice cap"],
  pond: ["kolam", "pond", "danau", "lake", "pool"],
  mountain: ["gunung", "mountain", "bukit", "hill", "puncak", "peak"],
  space: ["luar angkasa", "angkasa", "space", "galaksi", "galaxy", "planet", "cosmic", "universe", "orbit"],
  lab: ["laboratorium", "laboratory", "workshop", "bengkel", "eksperimen lab"],
  cave: ["gua", "goa", "cave", "cavern"],
  indoor: [
    "rumah", "ruang", "ruangan", "kamar", "dalam rumah", "di dalam",
    "indoor", "inside", "burrow", "den", "treehouse interior",
    "pondok", "gubuk", "living room", "bedroom", "cozy room", "clubhouse",
    "tree house", "nest interior", "sarang",
  ],
};

export function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

export function pickScenery(text: string): SceneryKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(SCENERY_KEYWORDS) as [SceneryKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "default";
}

export type WeatherKind = "rain" | "fireflies" | "bubbles" | "shootingStars" | "none";

export const WEATHER_KEYWORDS: Record<Exclude<WeatherKind, "none">, string[]> = {
  rain: ["hujan", "rain", "rains", "raining", "rained", "rainy", "drizzle", "shower"],
  fireflies: ["kunang", "firefly", "fireflies"],
  bubbles: ["gelembung", "bubble", "underwater", "bawah air"],
  shootingStars: ["bintang jatuh", "shooting star", "meteor", "falling star"],
};

export function pickWeather(text: string): WeatherKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(WEATHER_KEYWORDS) as [WeatherKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "none";
}
