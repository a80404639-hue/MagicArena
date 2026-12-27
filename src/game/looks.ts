import { mixHex, type Elem } from "./config";
import type { CostumeId } from "./content";

// Chibi character designs: one per magic, plus the enemy imps.

export type HairStyle =
  | "flame"
  | "long"
  | "spiky"
  | "curtain"
  | "braid"
  | "pony"
  | "bob"
  | "leafy";
export type HeadGear =
  | "wizard"
  | "tiara"
  | "goggles"
  | "hood"
  | "straw"
  | "beret"
  | "flowers"
  | "horns";
export type Garb = "cape" | "longcape" | "tatter" | "scarf" | "none";
export type StaffHead =
  | "orb"
  | "crystal"
  | "bolt"
  | "moon"
  | "rock"
  | "fan"
  | "sprout"
  | "drop"
  | "club";
export type SpellKind =
  | "fireball"
  | "shard"
  | "bolt"
  | "orb"
  | "rock"
  | "gust"
  | "leaf"
  | "bubble";

export interface Look {
  key: string;
  skin: string;
  hair: string;
  hairTip: string;
  hairStyle: HairStyle;
  gear: HeadGear;
  gearColor: string;
  robe: string;
  robeDark: string;
  trim: string;
  metal: string;
  garb: Garb;
  garbColor: string;
  garbInner: string;
  legs: string;
  boots: string;
  iris: string;
  staff: StaffHead;
  glow: string;
  angry?: boolean;
  horns?: boolean;
  scale?: number;
}

export interface SpellStyle {
  kind: SpellKind;
  core: string;
  shell: string;
  trail: string;
  spark: string;
}

const SKIN = "#ffdcc2";

export const HERO_LOOKS: Record<string, Look> = {
  // Fire: classic bent wizard hat, flame hair, short cape, ember staff.
  fire: {
    key: "fire",
    skin: SKIN,
    hair: "#ff8a1e",
    hairTip: "#ffd84a",
    hairStyle: "flame",
    gear: "wizard",
    gearColor: "#d2342a",
    robe: "#ee5a2c",
    robeDark: "#b92c22",
    trim: "#ffc93c",
    metal: "#ffd867",
    garb: "cape",
    garbColor: "#a52222",
    garbInner: "#ff9a3c",
    legs: "#4d2b33",
    boots: "#6b3a22",
    iris: "#ff7a1a",
    staff: "orb",
    glow: "#ffb02e",
  },
  // Ice: crystal tiara, knee-length silver hair, fur-trimmed long cape.
  ice: {
    key: "ice",
    skin: "#ffe8dc",
    hair: "#cfeeff",
    hairTip: "#6fc3f5",
    hairStyle: "long",
    gear: "tiara",
    gearColor: "#eaf7ff",
    robe: "#7fc8f5",
    robeDark: "#3f93d6",
    trim: "#ffffff",
    metal: "#dfeaf5",
    garb: "longcape",
    garbColor: "#3a7fcc",
    garbInner: "#dff4ff",
    legs: "#f4fbff",
    boots: "#3a7fcc",
    iris: "#2f9eee",
    staff: "crystal",
    glow: "#4fc4ff",
  },
  // Lightning: spiky hair with a bolt lock, goggles, navy jacket, long scarf.
  lightning: {
    key: "lightning",
    skin: SKIN,
    hair: "#ffe14d",
    hairTip: "#fff8b8",
    hairStyle: "spiky",
    gear: "goggles",
    gearColor: "#3a3550",
    robe: "#3f4788",
    robeDark: "#2c3163",
    trim: "#ffe14d",
    metal: "#c9d2e6",
    garb: "scarf",
    garbColor: "#fff0a0",
    garbInner: "#ffe14d",
    legs: "#2a2d52",
    boots: "#f2c230",
    iris: "#19c8ff",
    staff: "bolt",
    glow: "#fff06a",
  },
  // Dark: eared hood, side-swept hair with a violet streak, tattered cape.
  dark: {
    key: "dark",
    skin: "#f1e0e8",
    hair: "#2f2146",
    hairTip: "#a35af5",
    hairStyle: "curtain",
    gear: "hood",
    gearColor: "#4a3580",
    robe: "#5b4394",
    robeDark: "#2c1f4d",
    trim: "#a35af5",
    metal: "#cdb7ff",
    garb: "tatter",
    garbColor: "#2a1c47",
    garbInner: "#6b3fb0",
    legs: "#231a3a",
    boots: "#1c1530",
    iris: "#c77dff",
    staff: "moon",
    glow: "#c08bff",
  },
  earth: {
    key: "earth",
    skin: "#f6cfae",
    hair: "#6a4426",
    hairTip: "#8a5a33",
    hairStyle: "braid",
    gear: "straw",
    gearColor: "#e2c078",
    robe: "#a0744a",
    robeDark: "#7a5433",
    trim: "#6f9a44",
    metal: "#d9b25a",
    garb: "none",
    garbColor: "#7a5433",
    garbInner: "#a0744a",
    legs: "#5a4630",
    boots: "#4a3320",
    iris: "#7a5a2e",
    staff: "rock",
    glow: "#e0b06a",
  },
  wind: {
    key: "wind",
    skin: SKIN,
    hair: "#b9f7dc",
    hairTip: "#ffffff",
    hairStyle: "pony",
    gear: "beret",
    gearColor: "#4fcf9f",
    robe: "#eafff6",
    robeDark: "#bff0dc",
    trim: "#4fcf9f",
    metal: "#ffffff",
    garb: "scarf",
    garbColor: "#8fffc8",
    garbInner: "#ffffff",
    legs: "#d8f7ea",
    boots: "#3fae86",
    iris: "#22b98a",
    staff: "fan",
    glow: "#c8ffe6",
  },
  plant: {
    key: "plant",
    skin: SKIN,
    hair: "#8ed15a",
    hairTip: "#c9ef7a",
    hairStyle: "leafy",
    gear: "flowers",
    gearColor: "#ff9ec4",
    robe: "#4aa652",
    robeDark: "#357a3d",
    trim: "#cdeb7b",
    metal: "#ffe07a",
    garb: "cape",
    garbColor: "#2f7a3a",
    garbInner: "#9fdc6a",
    legs: "#6b4a2a",
    boots: "#7a5230",
    iris: "#2f9a45",
    staff: "sprout",
    glow: "#b6ff7a",
  },
  water: {
    key: "water",
    skin: SKIN,
    hair: "#4aa8ff",
    hairTip: "#b6e2ff",
    hairStyle: "bob",
    gear: "wizard",
    gearColor: "#2a62c9",
    robe: "#3478e0",
    robeDark: "#2459b5",
    trim: "#bfe6ff",
    metal: "#e8f6ff",
    garb: "cape",
    garbColor: "#1f4fa6",
    garbInner: "#7fc6ff",
    legs: "#dff0ff",
    boots: "#1d3f86",
    iris: "#1f78e6",
    staff: "drop",
    glow: "#7fd0ff",
  },
  frost: {
    key: "frost",
    skin: "#ffe8dc",
    hair: "#f3fbff",
    hairTip: "#bfe4ff",
    hairStyle: "pony",
    gear: "tiara",
    gearColor: "#ffffff",
    robe: "#a9d6ff",
    robeDark: "#6fa8e0",
    trim: "#ffffff",
    metal: "#f0f6ff",
    garb: "longcape",
    garbColor: "#5f96d6",
    garbInner: "#e4f4ff",
    legs: "#ffffff",
    boots: "#4f86c9",
    iris: "#5a8cf0",
    staff: "crystal",
    glow: "#d6f4ff",
  },
  life: {
    key: "life",
    skin: SKIN,
    hair: "#ffe9a6",
    hairTip: "#fff7d6",
    hairStyle: "long",
    gear: "flowers",
    gearColor: "#ff8fb6",
    robe: "#5fe0a6",
    robeDark: "#34b580",
    trim: "#ffffff",
    metal: "#fff0a6",
    garb: "cape",
    garbColor: "#2fa878",
    garbInner: "#d6ffe9",
    legs: "#ffffff",
    boots: "#2f9a70",
    iris: "#1fae7a",
    staff: "sprout",
    glow: "#aaffd6",
  },
  darkfire: {
    key: "darkfire",
    skin: "#f3dfe2",
    hair: "#ff4d8d",
    hairTip: "#ffc2d9",
    hairStyle: "flame",
    gear: "hood",
    gearColor: "#4d1c44",
    robe: "#6a2459",
    robeDark: "#42163a",
    trim: "#ff5aa0",
    metal: "#ffb3d1",
    garb: "tatter",
    garbColor: "#35122f",
    garbInner: "#d54488",
    legs: "#2a1026",
    boots: "#1f0c1c",
    iris: "#ff6aa8",
    staff: "orb",
    glow: "#ff6ab0",
  },
};

const IMP = {
  skin: "#d8cbe2",
  robe: "#e64b69",
  robeDark: "#b8324f",
  trim: "#3b2b3f",
  metal: "#ffd24a",
  legs: "#3b2b3f",
  boots: "#2a1f2e",
  iris: "#ffd84a",
  staff: "club" as StaffHead,
  glow: "#ff8a9e",
  angry: true,
};

/** Enemy imps: crimson robes, grey skin, angry yellow eyes, horns. */
export const ENEMY_LOOKS: Look[] = [
  {
    ...IMP,
    key: "imp-horns",
    hair: "#b02c48",
    hairTip: "#3a2a3f",
    hairStyle: "spiky",
    gear: "horns",
    gearColor: "#efe6d0",
    garb: "tatter",
    garbColor: "#3b2b3f",
    garbInner: "#7a2f45",
  },
  {
    ...IMP,
    key: "imp-hood",
    hair: "#4a2a3a",
    hairTip: "#8a3a55",
    hairStyle: "bob",
    gear: "hood",
    gearColor: "#8f2a45",
    horns: true,
    garb: "cape",
    garbColor: "#6a2238",
    garbInner: "#3b2b3f",
    scale: 0.95,
  },
  {
    ...IMP,
    key: "imp-hat",
    hair: "#2f2433",
    hairTip: "#b8324f",
    hairStyle: "curtain",
    gear: "wizard",
    gearColor: "#a82b46",
    garb: "scarf",
    garbColor: "#3b2b3f",
    garbInner: "#3b2b3f",
    scale: 1.05,
  },
];

export const SPELLS: Record<string, SpellStyle> = {
  fire: { kind: "fireball", core: "#fff2a8", shell: "#ff6a1f", trail: "#ff9a2e", spark: "#ffd84a" },
  ice: { kind: "shard", core: "#ffffff", shell: "#8fe0ff", trail: "#d9f6ff", spark: "#ffffff" },
  lightning: { kind: "bolt", core: "#ffffff", shell: "#ffe14d", trail: "#fff7a0", spark: "#7fe9ff" },
  dark: { kind: "orb", core: "#1b0b2e", shell: "#a35af5", trail: "#3b1a66", spark: "#d2a6ff" },
  earth: { kind: "rock", core: "#8a6a48", shell: "#ae8051", trail: "#c9ad8a", spark: "#6f9a44" },
  wind: { kind: "gust", core: "#ffffff", shell: "#8fffc8", trail: "#e6fff4", spark: "#ffffff" },
  plant: { kind: "leaf", core: "#d9ff9a", shell: "#52c65c", trail: "#8ed15a", spark: "#ff9ec4" },
  water: { kind: "bubble", core: "#dff2ff", shell: "#398cff", trail: "#8cc8ff", spark: "#ffffff" },
  frost: { kind: "shard", core: "#ffffff", shell: "#a9dfff", trail: "#eaf8ff", spark: "#cfe9ff" },
  life: { kind: "leaf", core: "#f0ffd6", shell: "#5affac", trail: "#aaffd6", spark: "#fff0a6" },
  darkfire: { kind: "fireball", core: "#2a0a22", shell: "#d54488", trail: "#8a2a6a", spark: "#ff9ac6" },
};

// ---------------------------------------------------------------------
// Fusions and costumes
// ---------------------------------------------------------------------

const SPECIAL_LOOK: Record<string, string> = {
  "ice+water": "frost",
  "plant+water": "life",
  "dark+fire": "darkfire",
};

/** Costumes only recolour clothes; they never change stats. */
const COSTUME_COLORS: Record<Exclude<CostumeId, "default">, Partial<Look>> = {
  royal: { robe: "#6a3fc0", robeDark: "#4a2a8c", trim: "#ffd24a", gearColor: "#5a34a8", garbColor: "#3d2478", garbInner: "#ffd24a", legs: "#2e1d5c", boots: "#c79a2a", metal: "#ffe07a" },
  shadow: { robe: "#3a3f55", robeDark: "#262a3c", trim: "#8a93b8", gearColor: "#2c3044", garbColor: "#1d2030", garbInner: "#5a6288", legs: "#1d2030", boots: "#14161f", metal: "#aeb6d6" },
  blossom: { robe: "#ff8fb6", robeDark: "#e0608f", trim: "#fff4f8", gearColor: "#ff6f9f", garbColor: "#c9487a", garbInner: "#ffd6e6", legs: "#ffffff", boots: "#c9487a", metal: "#ffe07a" },
  arctic: { robe: "#eaf6ff", robeDark: "#b6d6f2", trim: "#5fb6f0", gearColor: "#d6ecff", garbColor: "#8fc4ee", garbInner: "#ffffff", legs: "#ffffff", boots: "#5fa0d9", metal: "#dfeaf5" },
};

/** The character for a magic: one element, or a blend of two or three. */
export function lookFor(elems: Elem[], costume: CostumeId = "default"): Look {
  const sorted = [...elems].sort().join("+");
  let base: Look;
  if (elems.length === 1) base = HERO_LOOKS[elems[0]];
  else if (SPECIAL_LOOK[sorted]) base = HERO_LOOKS[SPECIAL_LOOK[sorted]];
  else {
    const A = HERO_LOOKS[elems[0]];
    const B = HERO_LOOKS[elems[1]];
    const C = HERO_LOOKS[elems[2] ?? elems[1]];
    base = {
      ...A,
      garb: B.garb,
      garbColor: B.robeDark,
      garbInner: B.trim,
      staff: B.staff,
      trim: B.robe,
      iris: B.iris,
      hairTip: B.hair,
      glow: mixHex([A.glow, B.glow]),
      metal: C.metal,
      legs: C.legs,
      boots: C.boots,
    };
  }
  const tint = costume === "default" ? {} : COSTUME_COLORS[costume];
  return { ...base, ...tint, key: elems.join("+") + "|" + costume };
}

export function spellFor(elems: Elem[]): SpellStyle {
  const sorted = [...elems].sort().join("+");
  if (elems.length === 1) return SPELLS[elems[0]];
  if (SPECIAL_LOOK[sorted]) return SPELLS[SPECIAL_LOOK[sorted]];
  const A = SPELLS[elems[0]];
  const B = SPELLS[elems[1]];
  const C = SPELLS[elems[2] ?? elems[1]];
  return { kind: A.kind, core: A.core, shell: mixHex([A.shell, B.shell]), trail: B.trail, spark: C.spark };
}
