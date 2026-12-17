// Pure text -> genre-preset matching, no React/Remotion imports, so it can
// be reused by the renderer (Scene.tsx) and by any future Node-side check.
//
// This is the "adaptive creative director" layer: a channel's free-text
// `niche`/`visual_identity` (set once in `setup-channel`) is mapped to one
// fixed genre preset that nudges color grading, vignette/grain intensity,
// camera drift speed, and how much a "cutaway" shot should lean static
// vs. snappy. Everything still renders through the same code-drawn SVG
// system (Background/Character/Cutaway) - this never switches rendering
// technique, only its parameters, so a horror channel and a comedy channel
// visibly feel different without needing per-genre renderer forks.

export type GenreKey = "horrorMystery" | "documentary" | "education" | "comedy" | "drama" | "business" | "default";

export interface GenrePreset {
  key: GenreKey;
  label: string;
  /** CSS filter values applied to the whole frame. */
  contrast: number;
  saturate: number;
  /** 0..1, how dark the edge vignette gets at its strongest. */
  vignetteIntensity: number;
  /** 0..1, film-grain overlay opacity. */
  grainOpacity: number;
  /** Multiplies every camera drift/zoom/pan amount (Scene.tsx's
   * `intensity`) - under 1 reads as slower/more deliberate, over 1 as
   * snappier/more energetic. */
  cameraSpeedMul: number;
  /** Multiplies how long a climactic shot holds near the end of its move
   * (Scene.tsx's holdProgress) - a higher value lingers longer, which
   * reads as "dread/suspense" for horror and "comedic beat" for comedy;
   * documentary/education mostly skip this (lower value, moves on). */
  holdMul: number;
  /** Hex color for a caption's emphasized word (see `ScriptScene.emphasisWord`
   * and `renderCaptionText` in Scene.tsx) - genre-appropriate rather than
   * one fixed color for every show (a warning red for horror/mystery, a
   * bright teal for education, etc.). */
  accentColor: string;
}

const PRESETS: Record<GenreKey, GenrePreset> = {
  horrorMystery: {
    key: "horrorMystery",
    label: "Horror / Mystery / Urban Legend",
    contrast: 1.14,
    saturate: 0.92,
    vignetteIntensity: 0.55,
    grainOpacity: 0.07,
    cameraSpeedMul: 0.85,
    holdMul: 1.3,
    accentColor: "#c0392b",
  },
  documentary: {
    key: "documentary",
    label: "Documentary / True Story",
    contrast: 1.05,
    saturate: 0.96,
    vignetteIntensity: 0.3,
    grainOpacity: 0.05,
    cameraSpeedMul: 0.8,
    holdMul: 1.0,
    accentColor: "#2c6e8a",
  },
  education: {
    key: "education",
    label: "Education / Explainer",
    contrast: 1.0,
    saturate: 1.08,
    vignetteIntensity: 0.12,
    grainOpacity: 0.0,
    cameraSpeedMul: 0.9,
    holdMul: 0.8,
    accentColor: "#1aa08a",
  },
  comedy: {
    key: "comedy",
    label: "Comedy",
    contrast: 1.1,
    saturate: 1.28,
    vignetteIntensity: 0.18,
    grainOpacity: 0.0,
    cameraSpeedMul: 1.35,
    holdMul: 0.6,
    accentColor: "#e67e22",
  },
  drama: {
    key: "drama",
    label: "Drama / Emotional Story",
    contrast: 1.06,
    saturate: 0.98,
    vignetteIntensity: 0.4,
    grainOpacity: 0.04,
    cameraSpeedMul: 0.85,
    holdMul: 1.2,
    accentColor: "#7a4fb5",
  },
  business: {
    key: "business",
    label: "Business / Product",
    contrast: 1.02,
    saturate: 1.02,
    vignetteIntensity: 0.1,
    grainOpacity: 0.0,
    cameraSpeedMul: 1.0,
    holdMul: 0.7,
    accentColor: "#2d6cb5",
  },
  default: {
    key: "default",
    label: "Default",
    contrast: 1.08,
    saturate: 1.14,
    vignetteIntensity: 0.4,
    grainOpacity: 0.045,
    cameraSpeedMul: 1.0,
    holdMul: 1.0,
    accentColor: "#d35400",
  },
};

const GENRE_KEYWORDS: Record<Exclude<GenreKey, "default">, string[]> = {
  horrorMystery: [
    "horor", "horror", "misteri", "mystery", "urban legend", "legenda", "angker", "hantu", "paranormal",
    "fakta atau cerita", "cerita atau fakta", "creepy", "seram", "menyeramkan",
  ],
  documentary: ["dokumenter", "documentary", "true story", "kisah nyata", "investigasi", "investigative"],
  education: ["edukasi", "education", "explainer", "sains", "science", "belajar", "tutorial", "how to", "fakta unik"],
  comedy: ["komedi", "comedy", "lucu", "funny", "humor", "parodi"],
  drama: ["drama", "emosional", "emotional", "kisah sedih", "romance", "percintaan"],
  business: ["bisnis", "business", "produk", "product", "marketing", "startup", "finansial", "finance"],
};

function hasKeyword(lowerText: string, keyword: string): boolean {
  return lowerText.includes(keyword.toLowerCase());
}

export function detectGenre(seed: string | undefined): GenreKey {
  const lower = (seed ?? "").toLowerCase();
  // Earliest keyword match wins, not first-genre-in-object-order -- this lets
  // a per-episode topic (passed first by callers, ahead of the channel's
  // static niche) override the channel's default genre, so videos do not
  // all get the same color grade/pacing just because the channel niche
  // never changes.
  let bestGenre: GenreKey = "default";
  let bestIndex = Infinity;
  for (const [genre, keywords] of Object.entries(GENRE_KEYWORDS) as [Exclude<GenreKey, "default">, string[]][]) {
    for (const k of keywords) {
      const idx = lower.indexOf(k.toLowerCase());
      if (idx !== -1 && idx < bestIndex) {
        bestIndex = idx;
        bestGenre = genre;
      }
    }
  }
  return bestGenre;
}

export function pickGenre(seed: string | undefined): GenrePreset {
  return PRESETS[detectGenre(seed)];
}

export function allGenres(): GenrePreset[] {
  return Object.values(PRESETS);
}
