import { ELEMS, MODES, RULES, fusionKey, magicKey, magicOf, parseMagic, type Elem, type Lang, L } from "./config";
import {
  ACHIEVEMENTS,
  BOT_NAMES,
  COSTUMES,
  GEAR_BY_ID,
  MAX_LEVEL,
  MAX_STARS,
  MISSION,
  MISSIONS,
  PRICE,
  SKILL,
  itemMult,
  mergeCost,
  upgradeCost,
  type Achievement,
  type CostumeId,
  type Counter,
  type Slot,
} from "./content";
import type { MatchResult, PlayerBuild, SkillSpec } from "./Game";

// Player account: everything here is saved to localStorage.

export interface Inst {
  lvl: number;
  stars: number;
  copies: number;
}
export interface Friend {
  id: string;
  name: string;
  magic: string;
  level: number;
  online: boolean;
}
export interface ChatMsg {
  me: boolean;
  text: string;
  t: number;
}
export interface TourRound {
  opp: string;
  magic: string;
  won: boolean | null;
}
export interface Tour {
  size: 8 | 16;
  round: number;
  rounds: TourRound[];
  done: boolean;
  champion: boolean;
}
export interface Settings {
  lang: Lang;
  volume: number;
  quality: 0 | 1 | 2;
  aimAssist: boolean;
  swap: boolean;
}
export interface Stats {
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  damage: number;
  casts: number;
  skills: number;
  tourWins: number;
  crystalWins: number;
  bestWave: number;
  modes: Record<string, { p: number; w: number }>;
}
export interface Daily {
  day: string;
  ids: string[];
  prog: Record<string, number>;
  claimed: string[];
  login: boolean;
  streak: number;
}
export interface Progress {
  v: 2;
  name: string;
  coins: number;
  gems: number;
  level: number;
  xp: number;
  trophies: number;
  owned: string[];
  selected: string;
  costumes: CostumeId[];
  costume: CostumeId;
  maxHp: number;
  power: number;
  fusions: number;
  skills: Record<string, Inst>;
  gear: Record<string, Inst>;
  loadout: { off: string; def: string; gear: Record<Slot, string> };
  stats: Stats;
  daily: Daily;
  achClaimed: string[];
  friends: Friend[];
  party: string[];
  chats: Record<string, ChatMsg[]>;
  tour: Tour | null;
  settings: Settings;
}

const SAVE_KEY = "magic_arena.save";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function newDaily(prev?: Daily): Daily {
  const day = today();
  const order = MISSIONS.map((m, i) => ({ id: m.id, k: hash(day + m.id + i) })).sort((a, b) => a.k - b.k);
  return {
    day,
    ids: order.slice(0, 4).map((o) => o.id),
    prog: {},
    claimed: [],
    login: false,
    streak: prev ? prev.streak : 0,
  };
}

const defaultFriends = (): Friend[] =>
  BOT_NAMES.slice(0, 6).map((name, i) => ({
    id: "f" + i,
    name,
    magic: ELEMS[(i * 3 + 1) % ELEMS.length],
    level: 3 + ((i * 7) % 15),
    online: i % 3 !== 2,
  }));

export function defaultProgress(): Progress {
  return {
    v: 2,
    name: L("ساحر جديد", "New Mage"),
    coins: 100,
    gems: 10,
    level: 1,
    xp: 0,
    trophies: 0,
    owned: ["fire"],
    selected: "fire",
    costumes: ["default"],
    costume: "default",
    maxHp: 100,
    power: 0,
    fusions: 0,
    skills: { o_volley_flame: { lvl: 1, stars: 0, copies: 0 }, d_shield_stone: { lvl: 1, stars: 0, copies: 0 } },
    gear: { g_staff_0: { lvl: 1, stars: 0, copies: 0 } },
    loadout: { off: "o_volley_flame", def: "d_shield_stone", gear: { staff: "g_staff_0", hat: "", robe: "", boots: "" } },
    stats: { matches: 0, wins: 0, kills: 0, deaths: 0, damage: 0, casts: 0, skills: 0, tourWins: 0, crystalWins: 0, bestWave: 0, modes: {} },
    daily: newDaily(),
    achClaimed: [],
    friends: defaultFriends(),
    party: [],
    chats: {},
    tour: null,
    settings: { lang: "ar", volume: 0.6, quality: 1, aimAssist: true, swap: false },
  };
}

const num = (v: unknown, fb: number, min = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : fb;
};

function sanitize(data: Record<string, unknown>): Progress {
  const d = defaultProgress();
  if (data.v !== 2) {
    // Version 1 save (the original game): keep coins, level, magics, health.
    const owned = (Array.isArray(data.owned) ? data.owned : ["fire"]).map((m) => magicKey(String(m)));
    const sel = magicKey(String(data.selected ?? "fire"));
    return {
      ...d,
      coins: num(data.coins, 100),
      level: num(data.level, 1, 1),
      xp: num(data.xp, 0),
      maxHp: num(data.max_hp, 100, 100),
      owned: Array.from(new Set(owned.length ? owned : ["fire"])),
      selected: owned.includes(sel) ? sel : owned[0] ?? "fire",
      stats: { ...d.stats, wins: num(data.wins, 0), matches: num(data.wins, 0) },
      fusions: owned.filter((o) => o.includes("+")).length,
    };
  }
  const p = { ...d, ...(data as Partial<Progress>) } as Progress;
  p.owned = Array.from(new Set((Array.isArray(p.owned) ? p.owned : ["fire"]).map((m) => magicKey(String(m)))));
  if (!p.owned.length) p.owned = ["fire"];
  p.selected = p.owned.includes(magicKey(p.selected)) ? magicKey(p.selected) : p.owned[0];
  p.stats = { ...d.stats, ...p.stats, modes: { ...(p.stats?.modes ?? {}) } };
  p.settings = { ...d.settings, ...p.settings };
  p.loadout = { ...d.loadout, ...p.loadout, gear: { ...d.loadout.gear, ...(p.loadout?.gear ?? {}) } };
  p.daily = p.daily?.ids ? p.daily : newDaily();
  p.coins = num(p.coins, 0);
  p.gems = num(p.gems, 0);
  p.level = num(p.level, 1, 1);
  p.maxHp = num(p.maxHp, 100, 100);
  return p;
}

export function ensureDaily(p: Progress): Progress {
  return p.daily.day === today() ? p : { ...p, daily: newDaily(p.daily) };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultProgress();
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return defaultProgress();
    return ensureDaily(sanitize(data));
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(p));
  } catch {
    // storage unavailable: the game still plays
  }
}

export const exportSave = (p: Progress) => btoa(encodeURIComponent(JSON.stringify(p)));
export function importSave(code: string): Progress | null {
  try {
    const data = JSON.parse(decodeURIComponent(atob(code.trim())));
    return data && typeof data === "object" ? ensureDaily(sanitize(data)) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Actions (pure: they return the next state or an error message)
// ---------------------------------------------------------------------

export type Res = { ok: true; next: Progress; msg?: string } | { ok: false; msg: string };
const fail = (msg: string): Res => ({ ok: false, msg });
const poor = () => fail(L("العملات غير كافية", "Not enough coins"));
const poorGems = () => fail(L("الجواهر غير كافية", "Not enough gems"));

export function buyOrSelect(p: Progress, key: string): Res {
  if (p.owned.includes(key)) return { ok: true, next: { ...p, selected: key } };
  if (p.coins < RULES.magicPrice) return poor();
  return { ok: true, next: { ...p, coins: p.coins - RULES.magicPrice, owned: [...p.owned, key], selected: key } };
}

export function fuse(p: Progress, elems: Elem[]): Res {
  if (p.level < RULES.fusionLevel) return fail(L(`يفتح عند المستوى ${RULES.fusionLevel}`, `Unlocks at level ${RULES.fusionLevel}`));
  if (elems.length < 2 || elems.length > 3) return fail(L("اختر سحرين أو ثلاثة", "Pick two or three magics"));
  if (elems.some((e) => !p.owned.includes(e))) return fail(L("تحتاج امتلاك كل سحر تدمجه", "You must own every magic you fuse"));
  const key = fusionKey(elems);
  const owned = p.owned.includes(key) ? p.owned : [...p.owned, key];
  const name = magicOf(key).name;
  return {
    ok: true,
    next: { ...p, owned, selected: key, fusions: p.fusions + (p.owned.includes(key) ? 0 : 1) },
    msg: L(`تم الدمج: ${name.ar}`, `Fused: ${name.en}`),
  };
}

export function upgradeHealth(p: Progress): Res {
  if (p.coins < RULES.healthPrice) return poor();
  return { ok: true, next: { ...p, coins: p.coins - RULES.healthPrice, maxHp: p.maxHp + RULES.healthStep } };
}

export const powerCost = (p: Progress) => 80 + p.power * 60;
export function upgradePower(p: Progress): Res {
  if (p.power >= 10) return fail(L("بلغت الحد الأقصى", "Already at max"));
  const cost = powerCost(p);
  if (p.coins < cost) return poor();
  return { ok: true, next: { ...p, coins: p.coins - cost, power: p.power + 1 } };
}

type Bag = "skills" | "gear";
const defOf = (bag: Bag, id: string) => (bag === "skills" ? SKILL[id] : GEAR_BY_ID[id]);

export function buyItem(p: Progress, bag: Bag, id: string): Res {
  const def = defOf(bag, id);
  if (!def) return fail("?");
  const price = PRICE[def.rarity];
  if (p.coins < price) return poor();
  const cur = p[bag][id];
  const inst: Inst = cur ? { ...cur, copies: cur.copies + 1 } : { lvl: 1, stars: 0, copies: 0 };
  return {
    ok: true,
    next: { ...p, coins: p.coins - price, [bag]: { ...p[bag], [id]: inst } },
    msg: cur ? L("أضيفت نسخة للدمج", "Copy added for merging") : L("تمت الإضافة إلى المخزون", "Added to inventory"),
  };
}

export function upgradeItem(p: Progress, bag: Bag, id: string): Res {
  const def = defOf(bag, id);
  const cur = p[bag][id];
  if (!def || !cur) return fail("?");
  if (cur.lvl >= MAX_LEVEL) return fail(L("بلغت المستوى الأقصى", "Max level reached"));
  const cost = upgradeCost(def.rarity, cur.lvl);
  if (p.coins < cost) return poor();
  return { ok: true, next: { ...p, coins: p.coins - cost, [bag]: { ...p[bag], [id]: { ...cur, lvl: cur.lvl + 1 } } } };
}

/** Merging consumes one spare copy and adds a star. */
export function mergeItem(p: Progress, bag: Bag, id: string): Res {
  const def = defOf(bag, id);
  const cur = p[bag][id];
  if (!def || !cur) return fail("?");
  if (cur.stars >= MAX_STARS) return fail(L("بلغت أقصى النجوم", "Max stars reached"));
  if (cur.copies < 1) return fail(L("تحتاج نسخة إضافية للدمج", "You need a spare copy to merge"));
  const cost = mergeCost(def.rarity);
  if (p.coins < cost) return poor();
  return {
    ok: true,
    next: { ...p, coins: p.coins - cost, [bag]: { ...p[bag], [id]: { ...cur, stars: cur.stars + 1, copies: cur.copies - 1 } } },
    msg: L("تم الدمج: نجمة جديدة", "Merged: new star"),
  };
}

export function equipSkill(p: Progress, id: string): Res {
  const def = SKILL[id];
  if (!def || !p.skills[id]) return fail("?");
  const cur = p.loadout[def.kind];
  return { ok: true, next: { ...p, loadout: { ...p.loadout, [def.kind]: cur === id ? "" : id } } };
}

export function equipGear(p: Progress, id: string): Res {
  const def = GEAR_BY_ID[id];
  if (!def || !p.gear[id]) return fail("?");
  const cur = p.loadout.gear[def.slot];
  return { ok: true, next: { ...p, loadout: { ...p.loadout, gear: { ...p.loadout.gear, [def.slot]: cur === id ? "" : id } } } };
}

export function costumeAction(p: Progress, id: CostumeId): Res {
  if (p.costumes.includes(id)) return { ok: true, next: { ...p, costume: id } };
  const c = COSTUMES.find((x) => x.id === id);
  if (!c) return fail("?");
  if (p.gems < c.gems) return poorGems();
  return { ok: true, next: { ...p, gems: p.gems - c.gems, costumes: [...p.costumes, id], costume: id } };
}

// ---- missions, login, achievements ----

export function claimLogin(p: Progress): Res {
  if (p.daily.login) return fail(L("استلمت مكافأة اليوم", "Already claimed today"));
  const streak = Math.min(7, p.daily.streak + 1);
  const coins = 40 + streak * 10;
  return {
    ok: true,
    next: { ...p, coins: p.coins + coins, gems: p.gems + 2, daily: { ...p.daily, login: true, streak } },
    msg: L(`+${coins} عملة و+2 جوهرة`, `+${coins} coins, +2 gems`),
  };
}

export function claimMission(p: Progress, id: string): Res {
  const m = MISSION[id];
  if (!m || !p.daily.ids.includes(id) || p.daily.claimed.includes(id)) return fail("?");
  if ((p.daily.prog[m.counter] ?? 0) < m.target) return fail(L("لم تكتمل المهمة بعد", "Mission not finished"));
  const next = addXp({ ...p, coins: p.coins + m.coins, daily: { ...p.daily, claimed: [...p.daily.claimed, id] } }, m.xp).next;
  return { ok: true, next, msg: L(`+${m.coins} عملة و+${m.xp} خبرة`, `+${m.coins} coins, +${m.xp} XP`) };
}

export function achValue(p: Progress, a: Achievement): number {
  switch (a.stat) {
    case "wins":
      return p.stats.wins;
    case "kills":
      return p.stats.kills;
    case "level":
      return p.level;
    case "owned":
      return p.owned.filter((o) => !o.includes("+")).length;
    case "fusions":
      return p.fusions;
    case "tourWins":
      return p.stats.tourWins;
    case "crystalWins":
      return p.stats.crystalWins;
    case "skillsOwned":
      return Object.keys(p.skills).length;
    case "trophies":
      return p.trophies;
  }
}

export function claimAchievement(p: Progress, id: string): Res {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || p.achClaimed.includes(id)) return fail("?");
  if (achValue(p, a) < a.target) return fail(L("لم يكتمل الإنجاز بعد", "Not completed yet"));
  return { ok: true, next: { ...p, gems: p.gems + a.gems, achClaimed: [...p.achClaimed, id] }, msg: L(`+${a.gems} جوهرة`, `+${a.gems} gems`) };
}

export function addXp(p: Progress, xp: number): { next: Progress; leveled: number | null } {
  let x = p.xp + xp;
  let level = p.level;
  let gems = p.gems;
  while (x >= RULES.xpPerLevel) {
    x -= RULES.xpPerLevel;
    level += 1;
    gems += 1;
  }
  return { next: { ...p, xp: x, level, gems }, leveled: level > p.level ? level : null };
}

// ---- friends, party, chat ----

export function addFriend(p: Progress, name: string): Res {
  const n = name.trim().slice(0, 16);
  if (!n) return fail(L("اكتب اسم الصديق", "Type a friend's name"));
  if (p.friends.some((f) => f.name === n)) return fail(L("موجود في القائمة", "Already in your list"));
  const h = hash(n);
  const f: Friend = { id: "f" + Date.now().toString(36), name: n, magic: ELEMS[h % ELEMS.length], level: 1 + (h % 20), online: true };
  return { ok: true, next: { ...p, friends: [...p.friends, f] } };
}

export function removeFriend(p: Progress, id: string): Res {
  return { ok: true, next: { ...p, friends: p.friends.filter((f) => f.id !== id), party: p.party.filter((x) => x !== id) } };
}

export function toggleParty(p: Progress, id: string): Res {
  if (p.party.includes(id)) return { ok: true, next: { ...p, party: p.party.filter((x) => x !== id) } };
  if (p.party.length >= 2) return fail(L("الفريق يتسع لصديقين", "The party holds two friends"));
  return { ok: true, next: { ...p, party: [...p.party, id] } };
}

const REPLIES_AR = ["جاهز للمباراة!", "لنلعب قتال الفرق", "أحسنت في المباراة الأخيرة", "جرّب دمج النار والبرق", "أنا في ساحة التدريب الآن", "هيا إلى البطولة!"];
const REPLIES_EN = ["Ready when you are!", "Let's play Team Fight", "Nice last match", "Try fusing fire and lightning", "I'm in training right now", "Tournament time!"];

export function sendChat(p: Progress, id: string, text: string): Res {
  const t = text.trim().slice(0, 120);
  if (!t) return fail("");
  const list = p.chats[id] ?? [];
  const pool = p.settings.lang === "ar" ? REPLIES_AR : REPLIES_EN;
  const reply = pool[hash(t + list.length) % pool.length];
  const now = Date.now();
  return {
    ok: true,
    next: { ...p, chats: { ...p.chats, [id]: [...list, { me: true, text: t, t: now }, { me: false, text: reply, t: now + 1 }].slice(-40) } },
  };
}

// ---- ranking ----

export function leaderboard(p: Progress): { name: string; trophies: number; me: boolean }[] {
  const rows = BOT_NAMES.map((name, i) => ({ name, trophies: 2150 - i * 88 + ((i * 37) % 50), me: false }));
  rows.push({ name: p.name, trophies: p.trophies, me: true });
  return rows.sort((a, b) => b.trophies - a.trophies);
}

// ---- tournaments ----

export const tourFee = (size: 8 | 16) => (size === 8 ? 40 : 80);

export function startTour(p: Progress, size: 8 | 16): Res {
  const fee = tourFee(size);
  if (p.coins < fee) return poor();
  const n = size === 8 ? 3 : 4;
  const seed = hash(today() + p.stats.matches + size);
  const rounds: TourRound[] = [];
  for (let i = 0; i < n; i++) {
    rounds.push({ opp: BOT_NAMES[(seed + i * 5) % BOT_NAMES.length], magic: ELEMS[(seed + i * 3) % ELEMS.length], won: null });
  }
  return { ok: true, next: { ...p, coins: p.coins - fee, tour: { size, round: 0, rounds, done: false, champion: false } } };
}

// ---- match results ----

export interface Reward {
  coins: number;
  xp: number;
  trophies: number;
  gems: number;
  leveled: number | null;
  champion: boolean;
}

export function applyMatch(p0: Progress, r: MatchResult): { next: Progress; reward: Reward } {
  const reward: Reward = { coins: 0, xp: 0, trophies: 0, gems: 0, leveled: null, champion: false };
  if (r.mode === "training") return { next: p0, reward };
  let p = ensureDaily(p0);
  let coins = (r.won ? 50 : 15) + Math.min(30, r.kills * 3);
  let xp = r.won ? 100 : 30;
  if (r.mode === "crystal") {
    coins = r.won ? 70 : 10 + r.wave * 8;
    xp = r.won ? 120 : 20 + r.wave * 12;
  } else if (r.mode === "duel") {
    coins = r.won ? 30 : 10;
    xp = r.won ? 50 : 20;
  }
  if (r.priv) {
    coins = Math.round(coins * 0.4);
    xp = Math.round(xp * 0.4);
  } else if (MODES[r.mode].ranked) {
    reward.trophies = r.mode === "survival" ? (r.place === 1 ? 30 : r.place <= 3 ? 12 : -8) : r.won ? 24 : -12;
  }

  let tour = p.tour;
  if (r.mode === "duel" && tour && !tour.done) {
    const rounds = tour.rounds.map((x, i) => (i === tour!.round ? { ...x, won: r.won } : x));
    const last = tour.round >= rounds.length - 1;
    tour = { ...tour, rounds, round: tour.round + (r.won ? 1 : 0), done: !r.won || last, champion: r.won && last };
    if (tour.champion) {
      reward.champion = true;
      coins += tour.size === 8 ? 300 : 600;
      reward.gems += tour.size === 8 ? 10 : 25;
      reward.trophies += tour.size === 8 ? 50 : 100;
    }
  }

  const s = p.stats;
  const m = s.modes[r.mode] ?? { p: 0, w: 0 };
  const stats: Stats = {
    ...s,
    matches: s.matches + 1,
    wins: s.wins + (r.won ? 1 : 0),
    kills: s.kills + r.kills,
    deaths: s.deaths + r.deaths,
    damage: s.damage + Math.round(r.damage),
    casts: s.casts + r.casts,
    skills: s.skills + r.skills,
    tourWins: s.tourWins + (reward.champion ? 1 : 0),
    crystalWins: s.crystalWins + (r.mode === "crystal" && r.won ? 1 : 0),
    bestWave: Math.max(s.bestWave, r.wave),
    modes: { ...s.modes, [r.mode]: { p: m.p + 1, w: m.w + (r.won ? 1 : 0) } },
  };
  const prog = { ...p.daily.prog };
  const bump = (c: Counter, v: number) => {
    if (v > 0) prog[c] = (prog[c] ?? 0) + v;
  };
  bump("matches", 1);
  bump("wins", r.won ? 1 : 0);
  bump("kills", r.kills);
  bump("damage", Math.round(r.damage));
  bump("skills", r.skills);
  bump("casts", r.casts);
  bump("teamWins", r.won && (r.mode === "team" || r.mode === "zone") ? 1 : 0);
  bump("top3", r.mode === "survival" && r.place <= 3 ? 1 : 0);
  bump("crystal", r.mode === "crystal" && r.won ? 1 : 0);
  bump("duels", r.mode === "duel" && r.won ? 1 : 0);

  reward.coins = coins;
  reward.xp = xp;
  p = {
    ...p,
    coins: p.coins + coins,
    gems: p.gems + reward.gems,
    trophies: Math.max(0, p.trophies + reward.trophies),
    stats,
    daily: { ...p.daily, prog },
    tour,
  };
  const lv = addXp(p, xp);
  reward.leveled = lv.leveled;
  return { next: lv.next, reward };
}

// ---- what the engine needs to know about the player ----

function skillSpec(p: Progress, id: string): SkillSpec | null {
  const inst = p.skills[id];
  return id && inst && SKILL[id] ? { id, mult: itemMult(inst.lvl, inst.stars) } : null;
}

export function gearStat(p: Progress, slot: Slot): number {
  const id = p.loadout.gear[slot];
  const def = GEAR_BY_ID[id];
  const inst = p.gear[id];
  return def && inst ? +(def.value * itemMult(inst.lvl, inst.stars)).toFixed(1) : 0;
}

export function playerBuild(p: Progress): PlayerBuild {
  return {
    name: p.name,
    magic: p.selected,
    costume: p.costume,
    maxHp: p.maxHp + Math.round(gearStat(p, "robe")),
    atk: 1 + p.power * 0.03 + gearStat(p, "staff") / 100,
    speed: 1 + gearStat(p, "boots") / 100,
    cdr: Math.min(0.4, gearStat(p, "hat") / 100),
    off: skillSpec(p, p.loadout.off),
    def: skillSpec(p, p.loadout.def),
  };
}

export const isBase = (key: string) => parseMagic(key).length === 1;
