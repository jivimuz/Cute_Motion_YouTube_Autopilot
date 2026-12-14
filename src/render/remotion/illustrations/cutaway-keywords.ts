// Pure text -> cutaway-illustration matching, no React/Remotion imports, so
// it can be reused both by the renderer (Cutaway.tsx) and by the Node-side
// illustration-coverage check run from the CLI (illustrationCheck.ts).
//
// Unlike concept-keywords.ts (small science diagrams for the old "Wonder
// Pals" explainer niche), this picks a FULL-BLEED documentary-style shot for
// the "Cerita atau Fakta" mystery/urban-legend/true-story niche - the piece
// of "evidence" a cutaway scene shows while the narrator talks over it.
// Never returns "none": every cutaway scene must render *something*, so an
// unmatched scene falls back to "generic" (a plain atmospheric spotlight
// shot) rather than a blank frame.

export type CutawayKind =
  | "oldPhoto"
  | "newspaper"
  | "handwrittenNote"
  | "map"
  | "clock"
  | "phoneRadio"
  | "crowd"
  | "abandonedHouse"
  | "forestPath"
  | "mirror"
  | "generic";

export const CUTAWAY_KEYWORDS: Record<Exclude<CutawayKind, "generic">, string[]> = {
  oldPhoto: ["foto", "photo", "potret", "gambar lama", "album", "polaroid"],
  newspaper: ["koran", "newspaper", "berita", "artikel", "headline", "surat kabar"],
  handwrittenNote: [
    "surat", "letter", "catatan", "note", "diary", "buku harian", "tulisan tangan", "handwriting", "pesan tertulis",
  ],
  map: ["peta", "map", "lokasi", "koordinat", "titik lokasi", "denah"],
  clock: ["jam", "clock", "tengah malam", "midnight", "waktu", "detik", "lonceng", "menara jam"],
  phoneRadio: ["telepon", "phone", "radio", "panggilan", "call", "sinyal", "rekaman suara", "voicemail"],
  crowd: ["warga", "orang-orang", "kerumunan", "crowd", "penduduk", "saksi", "witness"],
  abandonedHouse: [
    "rumah tua", "rumah kosong", "abandoned", "rumah angker", "bangunan tua", "reruntuhan", "gedung tua", "haunted house",
  ],
  forestPath: ["hutan", "forest", "jalan setapak", "path", "trail", "semak", "pepohonan"],
  mirror: ["cermin", "mirror", "pantulan", "reflection", "kaca"],
};

function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

export function pickCutaway(text: string): CutawayKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(CUTAWAY_KEYWORDS) as [Exclude<CutawayKind, "generic">, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "generic";
}
