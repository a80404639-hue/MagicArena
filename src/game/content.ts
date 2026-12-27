import type { Effects, Txt } from "./config";

// Skills (30 offensive + 30 defensive), equipment, costumes, missions,
// achievements and bot names. Everything is data; the engine reads it.

export type Rarity = 0 | 1 | 2 | 3;
export const RARITY: { name: Txt; color: string }[] = [
  { name: { ar: "عادي", en: "Common" }, color: "#c2bbd9" },
  { name: { ar: "نادر", en: "Rare" }, color: "#5cc8ff" },
  { name: { ar: "ملحمي", en: "Epic" }, color: "#c77dff" },
  { name: { ar: "أسطوري", en: "Legendary" }, color: "#ffcf5c" },
];
export const PRICE = [80, 160, 320, 640];

export type School = "physical" | "magic" | "poison";
export const SCHOOL: Record<School, Txt> = {
  physical: { ar: "جسدية", en: "Physical" },
  magic: { ar: "سحرية", en: "Magic" },
  poison: { ar: "سموم", en: "Poison" },
};

export type OffArch = "volley" | "nova" | "lance" | "strike" | "cloud" | "meteor";
export type DefArch = "shield" | "heal" | "fortify" | "haste" | "reflect" | "regen";
export type OffVar = "flame" | "frost" | "steel" | "venom" | "shadow";
export type DefVar = "stone" | "light" | "wind" | "thorn" | "tide";

export interface SkillDef {
  id: string;
  kind: "off" | "def";
  arch: OffArch | DefArch;
  variant: OffVar | DefVar;
  school: School;
  rarity: Rarity;
  name: Txt;
  desc: Txt;
  cd: number;
  cost: number;
  power: number;
  color: string;
  fx: Effects;
}

const OFF_ARCH: Record<OffArch, { name: Txt; desc: Txt; cd: number; power: number }> = {
  volley: { name: { ar: "وابل", en: "Volley" }, desc: { ar: "ثلاث قذائف على شكل مروحة", en: "Three shots in a fan" }, cd: 6, power: 20 },
  nova: { name: { ar: "انفجار", en: "Nova" }, desc: { ar: "انفجار يصيب كل من حولك", en: "Blast around you" }, cd: 8, power: 32 },
  lance: { name: { ar: "رمح", en: "Lance" }, desc: { ar: "قذيفة سريعة تخترق الصف", en: "Fast piercing shot" }, cd: 6, power: 46 },
  strike: { name: { ar: "انقضاض", en: "Strike" }, desc: { ar: "تندفع وتضرب عند الوصول", en: "Dash in and hit" }, cd: 7, power: 40 },
  cloud: { name: { ar: "سحابة", en: "Cloud" }, desc: { ar: "منطقة ضرر تدوم 4 ثوانٍ", en: "Damage zone for 4 s" }, cd: 9, power: 8 },
  meteor: { name: { ar: "نيزك", en: "Meteor" }, desc: { ar: "ضربة كبيرة بعد لحظة", en: "Big delayed hit" }, cd: 10, power: 60 },
};
const OFF_VAR: Record<OffVar, { name: Txt; school: School; color: string; fx: Effects; note: Txt }> = {
  flame: { name: { ar: "اللهب", en: "Flame" }, school: "magic", color: "#ff6a1f", fx: { burn: 6 }, note: { ar: "يحرق", en: "burns" } },
  frost: { name: { ar: "الصقيع", en: "Frost" }, school: "magic", color: "#8fe0ff", fx: { slow: 0.45 }, note: { ar: "يبطئ", en: "slows" } },
  steel: { name: { ar: "الفولاذ", en: "Steel" }, school: "physical", color: "#c9d2e6", fx: { stun: 0.5 }, note: { ar: "يصعق لحظة", en: "briefly stuns" } },
  venom: { name: { ar: "السم", en: "Venom" }, school: "poison", color: "#9be35a", fx: { poison: 8 }, note: { ar: "يسمّم", en: "poisons" } },
  shadow: { name: { ar: "الظل", en: "Shadow" }, school: "magic", color: "#a35af5", fx: { leech: 0.3 }, note: { ar: "يمتص الصحة", en: "steals health" } },
};
const DEF_ARCH: Record<DefArch, { name: Txt; desc: Txt; cd: number; power: number }> = {
  shield: { name: { ar: "درع", en: "Shield" }, desc: { ar: "يمتص الضرر 5 ثوانٍ", en: "Absorbs damage for 5 s" }, cd: 11, power: 50 },
  heal: { name: { ar: "بلسم", en: "Balm" }, desc: { ar: "شفاء فوري", en: "Instant heal" }, cd: 12, power: 40 },
  fortify: { name: { ar: "تحصين", en: "Fortify" }, desc: { ar: "يقلّل الضرر الوارد 4 ثوانٍ", en: "Less damage taken for 4 s" }, cd: 12, power: 4 },
  haste: { name: { ar: "خفة", en: "Haste" }, desc: { ar: "سرعة أعلى 4 ثوانٍ", en: "Move faster for 4 s" }, cd: 10, power: 4 },
  reflect: { name: { ar: "مرآة", en: "Mirror" }, desc: { ar: "تعيد جزءاً من الضرر لمهاجمك", en: "Returns part of the damage" }, cd: 13, power: 4 },
  regen: { name: { ar: "ينبوع", en: "Spring" }, desc: { ar: "شفاء تدريجي ويزيل الآثار", en: "Heals over time, cleanses" }, cd: 13, power: 12 },
};
const DEF_VAR: Record<DefVar, { name: Txt; school: School; color: string; note: Txt }> = {
  stone: { name: { ar: "الحجر", en: "Stone" }, school: "physical", color: "#b79a78", note: { ar: "أقوى بربع", en: "25% stronger" } },
  light: { name: { ar: "النور", en: "Light" }, school: "magic", color: "#fff2a8", note: { ar: "يشفي 12 إضافية", en: "heals 12 extra" } },
  wind: { name: { ar: "الريح", en: "Wind" }, school: "magic", color: "#8fffc8", note: { ar: "يمنح سرعة قصيرة", en: "adds a short haste" } },
  thorn: { name: { ar: "الأشواك", en: "Thorns" }, school: "poison", color: "#9be35a", note: { ar: "يسمّم من يضربك", en: "poisons attackers" } },
  tide: { name: { ar: "المد", en: "Tide" }, school: "magic", color: "#5cc8ff", note: { ar: "يدوم أطول بالنصف", en: "lasts 50% longer" } },
};

function buildSkills(): SkillDef[] {
  const out: SkillDef[] = [];
  (Object.keys(OFF_ARCH) as OffArch[]).forEach((a, ai) => {
    (Object.keys(OFF_VAR) as OffVar[]).forEach((v, vi) => {
      const A = OFF_ARCH[a];
      const Vr = OFF_VAR[v];
      const rarity = Math.min(3, Math.floor((ai + vi) / 2.5)) as Rarity;
      out.push({
        id: `o_${a}_${v}`,
        kind: "off",
        arch: a,
        variant: v,
        school: Vr.school,
        rarity,
        name: { ar: `${A.name.ar} ${Vr.name.ar}`, en: `${Vr.name.en} ${A.name.en}` },
        desc: { ar: `${A.desc.ar}، و${Vr.note.ar}`, en: `${A.desc.en}; ${Vr.note.en}` },
        cd: A.cd,
        cost: 20,
        power: Math.round(A.power * (1 + 0.15 * rarity) * (v === "steel" ? 1.15 : 1)),
        color: Vr.color,
        fx: Vr.fx,
      });
    });
  });
  (Object.keys(DEF_ARCH) as DefArch[]).forEach((a, ai) => {
    (Object.keys(DEF_VAR) as DefVar[]).forEach((v, vi) => {
      const A = DEF_ARCH[a];
      const Vr = DEF_VAR[v];
      const rarity = Math.min(3, Math.floor((ai + vi) / 2.5)) as Rarity;
      out.push({
        id: `d_${a}_${v}`,
        kind: "def",
        arch: a,
        variant: v,
        school: Vr.school,
        rarity,
        name: { ar: `${A.name.ar} ${Vr.name.ar}`, en: `${Vr.name.en} ${A.name.en}` },
        desc: { ar: `${A.desc.ar}، و${Vr.note.ar}`, en: `${A.desc.en}; ${Vr.note.en}` },
        cd: A.cd + (v === "stone" ? 1 : 0),
        cost: 15,
        power: +(A.power * (1 + 0.15 * rarity)).toFixed(1),
        color: Vr.color,
        fx: {},
      });
    });
  });
  return out;
}

export const SKILLS: SkillDef[] = buildSkills();
export const SKILL: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

// ---------------------------------------------------------------------
// Equipment
// ---------------------------------------------------------------------

export type Slot = "staff" | "hat" | "robe" | "boots";
export const SLOTS: Slot[] = ["staff", "hat", "robe", "boots"];
export const SLOT: Record<Slot, { name: Txt; stat: Txt; unit: string }> = {
  staff: { name: { ar: "العصا", en: "Staff" }, stat: { ar: "قوة السحر", en: "Spell power" }, unit: "%" },
  hat: { name: { ar: "القبعة", en: "Hat" }, stat: { ar: "تقليل التبريد", en: "Cooldown cut" }, unit: "%" },
  robe: { name: { ar: "الرداء", en: "Robe" }, stat: { ar: "الصحة", en: "Health" }, unit: "" },
  boots: { name: { ar: "الحذاء", en: "Boots" }, stat: { ar: "السرعة", en: "Speed" }, unit: "%" },
};

export interface GearDef {
  id: string;
  slot: Slot;
  rarity: Rarity;
  name: Txt;
  value: number;
}

const GEAR_NAMES: Record<Slot, Txt[]> = {
  staff: [
    { ar: "عصا المتدرب", en: "Apprentice Staff" },
    { ar: "عصا البلوط", en: "Oak Staff" },
    { ar: "عصا البلور", en: "Crystal Staff" },
    { ar: "عصا النجوم", en: "Star Staff" },
    { ar: "صولجان العنقاء", en: "Phoenix Scepter" },
  ],
  hat: [
    { ar: "قبعة قماش", en: "Cloth Hat" },
    { ar: "قبعة الحكيم", en: "Sage Hat" },
    { ar: "تاج الريش", en: "Feather Crown" },
    { ar: "قلنسوة القمر", en: "Moon Hood" },
    { ar: "تاج الأزمنة", en: "Crown of Ages" },
  ],
  robe: [
    { ar: "رداء صوفي", en: "Wool Robe" },
    { ar: "رداء الرحّالة", en: "Traveler Robe" },
    { ar: "رداء الحراشف", en: "Scale Robe" },
    { ar: "عباءة الفجر", en: "Dawn Cloak" },
    { ar: "رداء التنين", en: "Dragon Robe" },
  ],
  boots: [
    { ar: "حذاء جلدي", en: "Leather Boots" },
    { ar: "حذاء الكشّاف", en: "Scout Boots" },
    { ar: "حذاء الريح", en: "Wind Boots" },
    { ar: "حذاء الظل", en: "Shadow Boots" },
    { ar: "حذاء البرق", en: "Lightning Boots" },
  ],
};
const GEAR_BASE: Record<Slot, number> = { staff: 4, hat: 3, robe: 12, boots: 3 };
const GEAR_RARITY: Rarity[] = [0, 1, 1, 2, 3];

export const GEAR: GearDef[] = SLOTS.flatMap((slot) =>
  GEAR_NAMES[slot].map((name, i) => ({
    id: `g_${slot}_${i}`,
    slot,
    rarity: GEAR_RARITY[i],
    name,
    value: +(GEAR_BASE[slot] * (1 + i * 0.45)).toFixed(1),
  })),
);
export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));

/** Power multiplier from level (1–10) and stars (0–5). */
export const itemMult = (lvl: number, stars: number) => (1 + 0.08 * (lvl - 1)) * (1 + 0.1 * stars);
export const MAX_LEVEL = 10;
export const MAX_STARS = 5;
export const upgradeCost = (rarity: Rarity, lvl: number) => 40 * (rarity + 1) * lvl;
export const mergeCost = (rarity: Rarity) => 60 * (rarity + 1);

// ---------------------------------------------------------------------
// Costumes (cosmetic only)
// ---------------------------------------------------------------------

export type CostumeId = "default" | "royal" | "shadow" | "blossom" | "arctic";
export const COSTUMES: { id: CostumeId; name: Txt; gems: number; color: string }[] = [
  { id: "default", name: { ar: "الأصلي", en: "Original" }, gems: 0, color: "#fff4e6" },
  { id: "royal", name: { ar: "الملكي", en: "Royal" }, gems: 30, color: "#6a3fc0" },
  { id: "shadow", name: { ar: "ظل الليل", en: "Nightshade" }, gems: 30, color: "#3a3f55" },
  { id: "blossom", name: { ar: "الربيع", en: "Blossom" }, gems: 40, color: "#ff8fb6" },
  { id: "arctic", name: { ar: "القطبي", en: "Arctic" }, gems: 40, color: "#bfe6ff" },
];

// ---------------------------------------------------------------------
// Daily missions and achievements
// ---------------------------------------------------------------------

export type Counter =
  | "matches"
  | "wins"
  | "kills"
  | "damage"
  | "skills"
  | "casts"
  | "teamWins"
  | "top3"
  | "crystal"
  | "duels";

export interface Mission {
  id: string;
  name: Txt;
  counter: Counter;
  target: number;
  coins: number;
  xp: number;
}

export const MISSIONS: Mission[] = [
  { id: "m_play3", name: { ar: "العب 3 مباريات", en: "Play 3 matches" }, counter: "matches", target: 3, coins: 60, xp: 60 },
  { id: "m_win2", name: { ar: "اربح مباراتين", en: "Win 2 matches" }, counter: "wins", target: 2, coins: 90, xp: 80 },
  { id: "m_kill10", name: { ar: "أقصِ 10 خصوم", en: "Knock out 10 opponents" }, counter: "kills", target: 10, coins: 80, xp: 70 },
  { id: "m_dmg", name: { ar: "ألحق 1500 ضرر", en: "Deal 1500 damage" }, counter: "damage", target: 1500, coins: 70, xp: 60 },
  { id: "m_skill", name: { ar: "استخدم المهارات 10 مرات", en: "Use skills 10 times" }, counter: "skills", target: 10, coins: 60, xp: 50 },
  { id: "m_cast", name: { ar: "أطلق 120 قذيفة", en: "Cast 120 spells" }, counter: "casts", target: 120, coins: 50, xp: 50 },
  { id: "m_team", name: { ar: "اربح مباراة فرق", en: "Win a team match" }, counter: "teamWins", target: 1, coins: 90, xp: 80 },
  { id: "m_top3", name: { ar: "كن ضمن أفضل 3 في البقاء", en: "Finish top 3 in Survival" }, counter: "top3", target: 1, coins: 90, xp: 80 },
  { id: "m_crystal", name: { ar: "احمِ البلورة حتى النهاية", en: "Defend the crystal" }, counter: "crystal", target: 1, coins: 100, xp: 90 },
  { id: "m_duel", name: { ar: "اربح نزالاً في بطولة", en: "Win a tournament duel" }, counter: "duels", target: 1, coins: 80, xp: 70 },
];
export const MISSION: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export interface Achievement {
  id: string;
  name: Txt;
  stat: "wins" | "kills" | "level" | "owned" | "fusions" | "tourWins" | "crystalWins" | "skillsOwned" | "trophies";
  target: number;
  gems: number;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "a_win1", name: { ar: "أول انتصار", en: "First win" }, stat: "wins", target: 1, gems: 5 },
  { id: "a_win10", name: { ar: "10 انتصارات", en: "10 wins" }, stat: "wins", target: 10, gems: 15 },
  { id: "a_win50", name: { ar: "50 انتصاراً", en: "50 wins" }, stat: "wins", target: 50, gems: 40 },
  { id: "a_kill50", name: { ar: "50 إقصاء", en: "50 knockouts" }, stat: "kills", target: 50, gems: 10 },
  { id: "a_kill300", name: { ar: "300 إقصاء", en: "300 knockouts" }, stat: "kills", target: 300, gems: 30 },
  { id: "a_lvl10", name: { ar: "المستوى 10", en: "Level 10" }, stat: "level", target: 10, gems: 15 },
  { id: "a_lvl20", name: { ar: "المستوى 20", en: "Level 20" }, stat: "level", target: 20, gems: 30 },
  { id: "a_all8", name: { ar: "اجمع السحرة الثمانية", en: "Own all 8 mages" }, stat: "owned", target: 8, gems: 25 },
  { id: "a_fuse", name: { ar: "أول دمج سحري", en: "First fusion" }, stat: "fusions", target: 1, gems: 20 },
  { id: "a_tour", name: { ar: "بطل بطولة", en: "Tournament champion" }, stat: "tourWins", target: 1, gems: 30 },
  { id: "a_crystal", name: { ar: "حارس البلورة", en: "Crystal guardian" }, stat: "crystalWins", target: 1, gems: 15 },
  { id: "a_skills", name: { ar: "اجمع 20 مهارة", en: "Collect 20 skills" }, stat: "skillsOwned", target: 20, gems: 25 },
  { id: "a_troph", name: { ar: "ابلغ 500 كأس", en: "Reach 500 trophies" }, stat: "trophies", target: 500, gems: 30 },
];

export const LEAGUES: { min: number; name: Txt; color: string }[] = [
  { min: 0, name: { ar: "برونزي", en: "Bronze" }, color: "#c98a5a" },
  { min: 200, name: { ar: "فضي", en: "Silver" }, color: "#c9d2e6" },
  { min: 500, name: { ar: "ذهبي", en: "Gold" }, color: "#ffcf5c" },
  { min: 1000, name: { ar: "بلوري", en: "Crystal" }, color: "#8fe0ff" },
  { min: 1800, name: { ar: "أسطوري", en: "Legend" }, color: "#c77dff" },
];
export const leagueOf = (t: number) => [...LEAGUES].reverse().find((l) => t >= l.min) ?? LEAGUES[0];

export const BOT_NAMES = [
  "زيد", "ليان", "مازن", "نور", "رامي", "سلمى", "طارق", "هالة", "ياسر", "دانة",
  "كريم", "جود", "فارس", "ريم", "سيف", "لمى", "أنس", "تالا", "بدر", "ميار",
  "هشام", "غدير", "ماجد", "روان",
];
