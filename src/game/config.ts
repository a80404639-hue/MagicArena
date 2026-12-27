// Magic Arena — core data: language, elements, magic (incl. fusion), modes, maps.

export type Lang = "ar" | "en";
export interface Txt {
  ar: string;
  en: string;
}

let lang: Lang = "ar";
export const setLang = (l: Lang) => {
  lang = l;
};
export const getLang = () => lang;
/** Inline bilingual string. */
export const L = (ar: string, en: string) => (lang === "ar" ? ar : en);
export const tx = (t: Txt) => t[lang];

// ---------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------

export type Elem = "fire" | "ice" | "lightning" | "dark" | "earth" | "wind" | "plant" | "water";
export const ELEMS: Elem[] = ["fire", "ice", "lightning", "dark", "earth", "wind", "plant", "water"];

/** On-hit effects carried by attacks and skills. */
export interface Effects {
  burn?: number; // damage per second for 3 s
  slow?: number; // 0..1 speed reduction for 2.5 s
  stun?: number; // seconds
  chain?: number; // extra targets the hit jumps to
  pierce?: boolean;
  knock?: number; // push distance
  poison?: number; // damage per second for 4 s
  splash?: number; // radius, half damage to others
  leech?: number; // fraction of damage healed
}

export interface Attack {
  dmg: number;
  cd: number;
  cost: number;
  speed: number;
  radius: number;
  fx: Effects;
}

export type SigKind = "volley" | "nova" | "storm" | "drain" | "quake" | "gust" | "heal" | "wave";

export interface ElemInfo {
  name: Txt;
  noun: Txt;
  adj: Txt;
  color: string;
  atk: Attack;
  sig: SigKind;
  sigName: Txt;
  sigDesc: Txt;
  trait: Txt;
}

export const ELEM: Record<Elem, ElemInfo> = {
  fire: {
    name: { ar: "النار", en: "Fire" },
    noun: { ar: "اللهب", en: "Flame" },
    adj: { ar: "الملتهب", en: "Blazing" },
    color: "#ff6432",
    atk: { dmg: 22, cd: 0.38, cost: 5, speed: 12, radius: 0.25, fx: { burn: 5 } },
    sig: "volley",
    sigName: { ar: "وابل اللهب", en: "Flame Volley" },
    sigDesc: { ar: "خمس كرات نار على شكل مروحة", en: "Five fireballs in a fan" },
    trait: { ar: "يحرق الهدف 3 ثوانٍ", en: "Burns for 3 s" },
  },
  ice: {
    name: { ar: "الجليد", en: "Ice" },
    noun: { ar: "الجليد", en: "Ice" },
    adj: { ar: "المتجمد", en: "Frozen" },
    color: "#88e8ff",
    atk: { dmg: 20, cd: 0.4, cost: 5, speed: 11, radius: 0.25, fx: { slow: 0.4 } },
    sig: "nova",
    sigName: { ar: "عاصفة الصقيع", en: "Frost Nova" },
    sigDesc: { ar: "تجمّد كل الأعداء القريبين", en: "Freezes nearby enemies" },
    trait: { ar: "يبطئ الهدف", en: "Slows the target" },
  },
  lightning: {
    name: { ar: "البرق", en: "Lightning" },
    noun: { ar: "البرق", en: "Bolt" },
    adj: { ar: "الصاعق", en: "Shocking" },
    color: "#ffe14d",
    atk: { dmg: 17, cd: 0.28, cost: 4, speed: 18, radius: 0.22, fx: { chain: 1 } },
    sig: "storm",
    sigName: { ar: "ضربة الصاعقة", en: "Thunderstrike" },
    sigDesc: { ar: "صواعق تضرب حتى 4 أعداء", en: "Strikes up to 4 enemies" },
    trait: { ar: "سريع ويقفز لعدو ثانٍ", en: "Fast, jumps to a second enemy" },
  },
  dark: {
    name: { ar: "الظلام", en: "Dark" },
    noun: { ar: "الظلام", en: "Shadow" },
    adj: { ar: "المظلم", en: "Dark" },
    color: "#a35af5",
    atk: { dmg: 21, cd: 0.42, cost: 5, speed: 10, radius: 0.27, fx: { pierce: true, leech: 0.15 } },
    sig: "drain",
    sigName: { ar: "امتصاص الأرواح", en: "Soul Drain" },
    sigDesc: { ar: "يضر القريبين ويشفيك بنصف الضرر", en: "Hurts nearby foes, heals you" },
    trait: { ar: "يخترق الأعداء ويمتص الصحة", en: "Pierces and steals health" },
  },
  earth: {
    name: { ar: "الأرض", en: "Earth" },
    noun: { ar: "الصخر", en: "Stone" },
    adj: { ar: "الصخري", en: "Stony" },
    color: "#ae8051",
    atk: { dmg: 30, cd: 0.55, cost: 6, speed: 9.5, radius: 0.32, fx: { knock: 2.2 } },
    sig: "quake",
    sigName: { ar: "زلزال", en: "Quake" },
    sigDesc: { ar: "يصعق القريبين ويحصّنك", en: "Stuns nearby foes, fortifies you" },
    trait: { ar: "ثقيل ويدفع الهدف", en: "Heavy, knocks back" },
  },
  wind: {
    name: { ar: "الرياح", en: "Wind" },
    noun: { ar: "الإعصار", en: "Gale" },
    adj: { ar: "العاصف", en: "Stormy" },
    color: "#8fffc8",
    atk: { dmg: 16, cd: 0.26, cost: 4, speed: 17, radius: 0.24, fx: { knock: 1.1 } },
    sig: "gust",
    sigName: { ar: "إعصار", en: "Cyclone" },
    sigDesc: { ar: "يدفع الأعداء بعيداً ويسرّعك", en: "Pushes foes away, speeds you up" },
    trait: { ar: "أسرع إطلاق", en: "Fastest fire rate" },
  },
  plant: {
    name: { ar: "النبات", en: "Plant" },
    noun: { ar: "الغاب", en: "Thorn" },
    adj: { ar: "المزهر", en: "Blooming" },
    color: "#52c65c",
    atk: { dmg: 18, cd: 0.36, cost: 5, speed: 11.5, radius: 0.25, fx: { poison: 6 } },
    sig: "heal",
    sigName: { ar: "تجدد الحياة", en: "Renewal" },
    sigDesc: { ar: "يستعيد 35 من الصحة", en: "Restores 35 health" },
    trait: { ar: "يسمّم الهدف 4 ثوانٍ", en: "Poisons for 4 s" },
  },
  water: {
    name: { ar: "الماء", en: "Water" },
    noun: { ar: "الموج", en: "Tide" },
    adj: { ar: "الهادر", en: "Roaring" },
    color: "#398cff",
    atk: { dmg: 20, cd: 0.4, cost: 5, speed: 11, radius: 0.27, fx: { splash: 2.2 } },
    sig: "wave",
    sigName: { ar: "موجة المد", en: "Tidal Wave" },
    sigDesc: { ar: "ثلاث موجات تخترق وتدفع", en: "Three piercing, pushing waves" },
    trait: { ar: "رذاذ يصيب المجاورين", en: "Splashes nearby foes" },
  },
};

// ---------------------------------------------------------------------
// Magic = one element, or a fusion of two or three (order matters:
// the first element decides the character base and the signature skill).
// ---------------------------------------------------------------------

export interface Magic {
  key: string;
  elems: Elem[];
  name: Txt;
  color: string;
  atk: Attack;
  sig: SigKind;
  sigName: Txt;
  sigDesc: Txt;
  fused: boolean;
}

const LEGACY: Record<string, Elem[]> = {
  frost: ["ice", "water"],
  life: ["plant", "water"],
  darkfire: ["dark", "fire"],
};
const SPECIAL: Record<string, { name: Txt; color: string }> = {
  "ice+water": { name: { ar: "الصقيع", en: "Frost" }, color: "#a9dfff" },
  "plant+water": { name: { ar: "الحياة", en: "Life" }, color: "#5affac" },
  "dark+fire": { name: { ar: "اللهب المظلم", en: "Darkfire" }, color: "#d54488" },
};

export function parseMagic(key: string): Elem[] {
  if (LEGACY[key]) return LEGACY[key];
  const out: Elem[] = [];
  for (const part of String(key).split("+")) {
    if ((ELEMS as string[]).includes(part) && !out.includes(part as Elem)) out.push(part as Elem);
  }
  return out.length ? out.slice(0, 3) : ["fire"];
}

export const fusionKey = (elems: Elem[]) => elems.join("+");
/** Canonical key (legacy ids are converted). */
export const magicKey = (key: string) => fusionKey(parseMagic(key));

export function mixHex(colors: string[]): string {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of colors) {
    const n = parseInt(c.slice(1), 16);
    r += (n >> 16) & 255;
    g += (n >> 8) & 255;
    b += n & 255;
  }
  const k = colors.length;
  const h = (v: number) => Math.round(v / k).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

const magicCache = new Map<string, Magic>();

export function magicOf(rawKey: string): Magic {
  const elems = parseMagic(rawKey);
  const key = fusionKey(elems);
  const hit = magicCache.get(key);
  if (hit) return hit;
  const A = ELEM[elems[0]];
  let m: Magic;
  if (elems.length === 1) {
    m = { key, elems, name: A.name, color: A.color, atk: A.atk, sig: A.sig, sigName: A.sigName, sigDesc: A.sigDesc, fused: false };
  } else {
    const n = elems.length;
    const scale = n === 2 ? 0.75 : 0.6;
    const fx: Effects = {};
    let dmg = 0;
    let cd = 0;
    let cost = 0;
    let speed = 0;
    let radius = 0;
    for (const e of elems) {
      const a = ELEM[e].atk;
      dmg += a.dmg;
      cd += a.cd;
      cost += a.cost;
      speed += a.speed;
      radius = Math.max(radius, a.radius);
      const f = a.fx;
      if (f.burn) fx.burn = (fx.burn ?? 0) + f.burn * scale;
      if (f.slow) fx.slow = Math.min(0.6, (fx.slow ?? 0) + f.slow * scale);
      if (f.chain) fx.chain = 1;
      if (f.pierce) fx.pierce = true;
      if (f.knock) fx.knock = (fx.knock ?? 0) + f.knock * scale;
      if (f.poison) fx.poison = (fx.poison ?? 0) + f.poison * scale;
      if (f.splash) fx.splash = Math.max(fx.splash ?? 0, f.splash * (scale + 0.15));
      if (f.leech) fx.leech = (fx.leech ?? 0) + f.leech * scale;
    }
    const sorted = [...elems].sort().join("+");
    const sp = SPECIAL[sorted];
    const B = ELEM[elems[1]];
    const C = n === 3 ? ELEM[elems[2]] : null;
    const name: Txt = sp
      ? sp.name
      : {
          ar: `${A.noun.ar} ${B.adj.ar}${C ? " " + C.adj.ar : ""}`,
          en: `${B.adj.en} ${C ? C.adj.en + " " : ""}${A.noun.en}`,
        };
    m = {
      key,
      elems,
      name,
      color: sp ? sp.color : mixHex(elems.map((e) => ELEM[e].color)),
      atk: {
        dmg: Math.round((dmg / n) * (n === 2 ? 1.12 : 1.22)),
        cd: +(cd / n).toFixed(2),
        cost: Math.round(cost / n) + 1,
        speed: +(speed / n).toFixed(1),
        radius,
        fx,
      },
      sig: A.sig,
      sigName: A.sigName,
      sigDesc: A.sigDesc,
      fused: true,
    };
  }
  magicCache.set(key, m);
  return m;
}

export function effectTags(fx: Effects): string[] {
  const t: string[] = [];
  if (fx.burn) t.push(L("حرق", "Burn"));
  if (fx.slow) t.push(L("إبطاء", "Slow"));
  if (fx.chain) t.push(L("تسلسل", "Chain"));
  if (fx.pierce) t.push(L("اختراق", "Pierce"));
  if (fx.knock) t.push(L("دفع", "Knockback"));
  if (fx.poison) t.push(L("سم", "Poison"));
  if (fx.splash) t.push(L("رذاذ", "Splash"));
  if (fx.leech) t.push(L("امتصاص", "Leech"));
  if (fx.stun) t.push(L("صعق", "Stun"));
  return t;
}

// ---------------------------------------------------------------------
// Rules, modes, maps
// ---------------------------------------------------------------------

export const RULES = {
  countdown: 10,
  arenaX: 27,
  arenaZ: 19,
  moveSpeed: 5,
  manaMax: 100,
  manaRegen: 12,
  shotRange: 24,
  shotHitRadius: 0.85,
  dashTime: 0.18,
  dashSpeed: 16,
  dashCooldown: 3,
  sigCost: 25,
  sigCooldown: 5,
  sigDamage: 35,
  sigHeal: 35,
  impHp: 60,
  impSpeed: 2,
  impReach: 1.1,
  impDamage: 8,
  impCooldown: 0.7,
  respawn: 3,
  xpPerLevel: 200,
  magicPrice: 100,
  healthPrice: 50,
  healthStep: 20,
  fusionLevel: 20,
} as const;

export type ModeId = "ffa" | "team" | "survival" | "zone" | "crystal" | "duel" | "training";

export interface ModeInfo {
  name: Txt;
  players: Txt;
  note: Txt;
  ranked: boolean;
}

export const MODES: Record<ModeId, ModeInfo> = {
  ffa: {
    name: { ar: "قتال فردي", en: "Free-for-All" },
    players: { ar: "8 لاعبين", en: "8 players" },
    note: { ar: "الكل ضد الكل · أول من يبلغ 8 إقصاءات", en: "Everyone for themselves · first to 8" },
    ranked: true,
  },
  team: {
    name: { ar: "قتال الفرق", en: "Team Fight" },
    players: { ar: "3 ضد 3", en: "3 v 3" },
    note: { ar: "أول فريق يبلغ 12 إقصاء", en: "First team to 12 knockouts" },
    ranked: true,
  },
  survival: {
    name: { ar: "البقاء", en: "Survival" },
    players: { ar: "10 لاعبين", en: "10 players" },
    note: { ar: "المنطقة تتقلص · آخر ساحر صامد يفوز", en: "Shrinking zone · last mage standing" },
    ranked: true,
  },
  zone: {
    name: { ar: "السيطرة على المنطقة", en: "Zone Control" },
    players: { ar: "3 ضد 3", en: "3 v 3" },
    note: { ar: "احتلوا الدائرة حتى 100 نقطة", en: "Hold the circle to 100 points" },
    ranked: true,
  },
  crystal: {
    name: { ar: "حماية البلورة", en: "Protect the Crystal" },
    players: { ar: "أنت وحليفان", en: "You + 2 allies" },
    note: { ar: "خمس موجات من العفاريت", en: "Five waves of imps" },
    ranked: false,
  },
  duel: {
    name: { ar: "نزال البطولة", en: "Tournament Duel" },
    players: { ar: "1 ضد 1", en: "1 v 1" },
    note: { ar: "الخاسر يُقصى", en: "Loser is eliminated" },
    ranked: false,
  },
  training: {
    name: { ar: "ساحة التدريب", en: "Training Ground" },
    players: { ar: "أنت فقط", en: "Solo" },
    note: { ar: "3 أهداف ثابتة · بلا مكافآت", en: "3 static targets · no rewards" },
    ranked: false,
  },
};

export const MODE_LIST: ModeId[] = ["ffa", "team", "survival", "zone", "crystal"];

export type MapId = "grove" | "oasis" | "frost" | "volcano";
export const MAP_LIST: MapId[] = ["grove", "oasis", "frost", "volcano"];
export const MAPS: Record<MapId, { name: Txt; note: Txt; color: string }> = {
  grove: {
    name: { ar: "الغابة البلورية", en: "Crystal Grove" },
    note: { ar: "أشجار وشجيرات وبلورات بنفسجية", en: "Trees, bushes and violet crystals" },
    color: "#5fa55a",
  },
  oasis: {
    name: { ar: "واحة الرمال", en: "Sand Oasis" },
    note: { ar: "نخيل وبركة وقوافل", en: "Palms, a pond and caravans" },
    color: "#e2b56a",
  },
  frost: {
    name: { ar: "قمة الصقيع", en: "Frost Peak" },
    note: { ar: "صنوبر مثلج وبلورات جليد", en: "Snowy pines and ice crystals" },
    color: "#bfe6ff",
  },
  volcano: {
    name: { ar: "أطلال البركان", en: "Volcanic Ruins" },
    note: { ar: "حمم وأعمدة محطمة", en: "Lava and broken pillars" },
    color: "#b5483a",
  },
};
