import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import {
  ELEM,
  ELEMS,
  L,
  MAPS,
  MAP_LIST,
  MODES,
  MODE_LIST,
  RULES,
  effectTags,
  fusionKey,
  magicOf,
  tx,
  type Elem,
  type MapId,
  type ModeId,
} from "../game/config";
import {
  ACHIEVEMENTS,
  COSTUMES,
  GEAR,
  GEAR_BY_ID,
  MAX_LEVEL,
  MAX_STARS,
  MISSION,
  PRICE,
  RARITY,
  SCHOOL,
  SKILL,
  SKILLS,
  SLOT,
  SLOTS,
  itemMult,
  leagueOf,
  mergeCost,
  upgradeCost,
} from "../game/content";
import {
  achValue,
  addFriend,
  buyItem,
  buyOrSelect,
  claimAchievement,
  claimLogin,
  claimMission,
  costumeAction,
  equipGear,
  equipSkill,
  exportSave,
  fuse,
  gearStat,
  importSave,
  leaderboard,
  mergeItem,
  powerCost,
  removeFriend,
  sendChat,
  startTour,
  toggleParty,
  tourFee,
  upgradeHealth,
  upgradeItem,
  upgradePower,
  type Progress,
  type Res,
} from "../game/progress";
import { sfx } from "../game/audio";
import { Coin, Gem, Lock, Orb, Trophy } from "./icons";

export interface PlayReq {
  mode: ModeId;
  map: MapId | "random";
  priv: boolean;
  difficulty: 0 | 1 | 2;
}

interface Props {
  p: Progress;
  touch: boolean;
  panelRef: RefObject<HTMLElement | null>;
  set: (next: Progress) => void;
  onPlay: (req: PlayReq) => void;
  onMap: (id: MapId) => void;
}

type Tab = "play" | "mages" | "skills" | "gear" | "shop" | "quests" | "social" | "rank" | "profile" | "settings";

const N = ({ children }: { children: ReactNode }) => (
  <bdi dir="ltr" className="tabular-nums">
    {children}
  </bdi>
);
const Stars = ({ n }: { n: number }) => (
  <bdi dir="ltr" className="text-gold">
    {"★".repeat(n)}
    {"☆".repeat(MAX_STARS - n)}
  </bdi>
);
const Price = ({ v, gem }: { v: number; gem?: boolean }) => (
  <span className="inline-flex items-center gap-1">
    {gem ? <Gem className="size-4" /> : <Coin className="size-4" />}
    <N>{v}</N>
  </span>
);
const H = ({ children }: { children: ReactNode }) => <h2 className="section-label mt-1">{children}</h2>;

export function Hub({ p, touch, panelRef, set, onPlay, onMap }: Props) {
  const [tab, setTab] = useState<Tab>("play");
  const [toast, setToast] = useState<{ text: string; ok: boolean; id: number } | null>(null);
  const [mode, setMode] = useState<ModeId>("ffa");
  const [map, setMap] = useState<MapId | "random">("grove");
  const [priv, setPriv] = useState(false);
  const [diff, setDiff] = useState<0 | 1 | 2>(1);
  const [pick, setPick] = useState<Elem[]>([]);
  const [kind, setKind] = useState<"off" | "def">("off");
  const [shop, setShop] = useState<"off" | "def" | "gear" | "costumes">("off");
  const [chat, setChat] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [friend, setFriend] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const say = (text: string, ok: boolean) => setToast({ text, ok, id: Date.now() });
  const act = (r: Res) => {
    if (r.ok) {
      set(r.next);
      sfx(r.next.coins !== p.coins || r.next.gems !== p.gems ? "coin" : "ui");
      if (r.msg) say(r.msg, true);
    } else if (r.msg) say(r.msg, false);
  };
  const go = (t: Tab) => {
    sfx("ui");
    setTab(t);
  };

  const TABS: [Tab, string][] = [
    ["play", L("العب", "Play")],
    ["mages", L("السحرة", "Mages")],
    ["skills", L("المهارات", "Skills")],
    ["gear", L("المعدات", "Gear")],
    ["shop", L("المتجر", "Shop")],
    ["quests", L("المهام", "Quests")],
    ["social", L("الأصدقاء", "Friends")],
    ["rank", L("التصنيف", "Rank")],
    ["profile", L("الملف", "Profile")],
    ["settings", L("الإعدادات", "Settings")],
  ];
  const magic = magicOf(p.selected);
  const league = leagueOf(p.trophies);
  const fusionOpen = p.level >= RULES.fusionLevel;
  const questDots = p.daily.ids.filter((id) => !p.daily.claimed.includes(id) && (p.daily.prog[MISSION[id].counter] ?? 0) >= MISSION[id].target).length + (p.daily.login ? 0 : 1);

  // -------------------------------------------------------------- tabs
  let body: ReactNode = null;

  if (tab === "play") {
    const party = p.friends.filter((f) => p.party.includes(f.id));
    body = (
      <>
        <H>{L("اختر النمط", "Choose a mode")}</H>
        <div className="grid gap-2.5">
          {MODE_LIST.map((m) => (
            <button key={m} type="button" className="btn mode-btn min-h-[58px]" aria-pressed={mode === m} onClick={() => setMode(m)}>
              <span className="min-w-0 grow">
                <span className="block font-display text-[21px] leading-tight">{tx(MODES[m].name)}</span>
                <span className="block text-[13px] text-muted">{tx(MODES[m].note)}</span>
              </span>
              <span className="tag flex-none">{tx(MODES[m].players)}</span>
            </button>
          ))}
        </div>
        <H>{L("الخريطة", "Map")}</H>
        <div className="flex flex-wrap gap-2">
          {MAP_LIST.map((id) => (
            <button
              key={id}
              type="button"
              className="chip"
              aria-pressed={map === id}
              title={tx(MAPS[id].note)}
              onClick={() => {
                setMap(id);
                onMap(id);
              }}
            >
              <span className="size-3 rounded-full" style={{ background: MAPS[id].color }} />
              {tx(MAPS[id].name)}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={map === "random"} onClick={() => setMap("random")}>
            {L("عشوائية", "Random")}
          </button>
        </div>
        <label className="row cursor-pointer">
          <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
          <span className="min-w-0 grow">
            <span className="block font-bold">{L("مباراة خاصة مع الأصدقاء", "Private match with friends")}</span>
            <span className="block text-[13px] text-muted">
              {party.length
                ? L(`ينضم: ${party.map((f) => f.name).join("، ")} · بلا كؤوس`, `Joining: ${party.map((f) => f.name).join(", ")} · no trophies`)
                : L("اختر أصدقاء من قسم الأصدقاء · بلا كؤوس", "Pick friends in the Friends tab · no trophies")}
            </span>
          </span>
        </label>
        {priv && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-muted">{L("مستوى الخصوم", "Opponent level")}</span>
            {([0, 1, 2] as const).map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={diff === d} onClick={() => setDiff(d)}>
                {[L("سهل", "Easy"), L("متوسط", "Normal"), L("صعب", "Hard")][d]}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="btn btn-accent btn-center min-h-[60px] font-display text-[24px]" onClick={() => onPlay({ mode, map, priv, difficulty: diff })}>
          {L("ابدأ المباراة", "Start match")}
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className="tile" onClick={() => onPlay({ mode: "training", map, priv: true, difficulty: 0 })}>
            {tx(MODES.training.name)}
            <span className="text-[12px] font-medium text-muted">{L("بلا مكافآت", "No rewards")}</span>
          </button>
          <button type="button" className="tile" onClick={() => go("rank")}>
            {L("البطولات الإقصائية", "Knockout tournaments")}
            <span className="text-[12px] font-medium text-muted">{L("8 أو 16 لاعباً", "8 or 16 players")}</span>
          </button>
        </div>
        <div className="rounded-[16px] border border-white/10 p-3 text-[13px] text-muted">
          <p className="mb-1 font-bold text-cream">{L("طريقة اللعب", "How to play")}</p>
          {touch
            ? L("العصا للحركة، «سحر» للإطلاق نحو أقرب خصم، «اندفاع» للهروب، وثلاث مهارات: مهارة العنصر والهجومية والدفاعية.", "Stick to move, Cast fires at the nearest opponent, Dash to escape, plus three skills: element, attack and guard.")
            : L("الحركة WASD أو الأسهم · سحر Space · اندفاع Shift · مهارة العنصر E · الهجومية Q · الدفاعية R", "Move WASD/arrows · Cast Space · Dash Shift · Element skill E · Attack Q · Guard R")}
        </div>
      </>
    );
  } else if (tab === "mages") {
    const fused = p.owned.filter((k) => k.includes("+"));
    const preview = pick.length >= 2 ? magicOf(fusionKey(pick)) : null;
    const card = (key: string, sub: string) => {
      const m = magicOf(key);
      const owned = p.owned.includes(key);
      const sel = p.selected === key;
      return (
        <button key={key} type="button" className="card" data-selected={sel} aria-pressed={sel} style={{ "--c": m.color } as CSSProperties} onClick={() => act(buyOrSelect(p, key))}>
          <span className="flex items-center gap-2.5">
            <Orb color={m.color} size={34} />
            <span className="min-w-0">
              <span className="block font-display text-[19px] leading-tight">{tx(m.name)}</span>
              <span className="block text-[12px] text-muted">{sub}</span>
            </span>
          </span>
          <span className="text-[12px] text-muted">
            {L("المهارة", "Skill")}: {tx(m.sigName)}
          </span>
          <span className="card-state" data-price={!owned}>
            {sel ? L("مُختار", "Selected") : owned ? L("اختيار", "Select") : <Price v={RULES.magicPrice} />}
          </span>
        </button>
      );
    };
    body = (
      <>
        <H>{L("السحرة الثمانية", "The eight mages")}</H>
        <div className="grid grid-cols-2 gap-2.5">{ELEMS.map((e) => card(e, tx(ELEM[e].trait)))}</div>
        {fused.length > 0 && (
          <>
            <H>{L("سحر مدموج", "Fused magic")}</H>
            <div className="grid grid-cols-2 gap-2.5">{fused.map((k) => card(k, effectTags(magicOf(k).atk.fx).join(" · ")))}</div>
          </>
        )}
        <H>{L("الأزياء (شكلية فقط)", "Costumes (cosmetic only)")}</H>
        <div className="flex flex-wrap gap-2">
          {COSTUMES.map((c) => {
            const owned = p.costumes.includes(c.id);
            return (
              <button key={c.id} type="button" className="chip" aria-pressed={p.costume === c.id} onClick={() => act(costumeAction(p, c.id))}>
                <span className="size-3 rounded-full" style={{ background: c.color }} />
                {tx(c.name)}
                {!owned && <Price v={c.gems} gem />}
              </button>
            );
          })}
        </div>
        <H>{L("دمج السحر: اختر سحرين أو ثلاثة", "Fusion: pick two or three magics")}</H>
        {!fusionOpen && (
          <div className="row">
            <Lock className="size-5 flex-none text-gold" />
            <div className="min-w-0 grow">
              <p className="font-bold">{L(`يفتح عند المستوى ${RULES.fusionLevel}`, `Unlocks at level ${RULES.fusionLevel}`)}</p>
              <span className="meter mt-1.5">
                <span className="bg-crystal" style={{ width: `${Math.min(100, (p.level / RULES.fusionLevel) * 100)}%` }} />
              </span>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {ELEMS.map((e) => {
            const owned = p.owned.includes(e);
            const i = pick.indexOf(e);
            return (
              <button
                key={e}
                type="button"
                className="chip"
                aria-pressed={i >= 0}
                disabled={!owned}
                style={{ opacity: owned ? 1 : 0.4 }}
                onClick={() => setPick(i >= 0 ? pick.filter((x) => x !== e) : pick.length < 3 ? [...pick, e] : pick)}
              >
                <span className="size-3 rounded-full" style={{ background: ELEM[e].color }} />
                {tx(ELEM[e].name)}
                {i >= 0 && <N>{i + 1}</N>}
              </button>
            );
          })}
        </div>
        {preview && (
          <div className="row items-start">
            <Orb color={preview.color} size={38} />
            <div className="min-w-0 grow">
              <p className="font-display text-[20px] leading-tight" style={{ color: preview.color }}>
                {tx(preview.name)}
              </p>
              <p className="text-[13px] text-muted">
                {L("ضرر", "Damage")} <N>{preview.atk.dmg}</N> · {effectTags(preview.atk.fx).join(" · ")}
              </p>
              <p className="text-[13px] text-muted">
                {L("المهارة", "Skill")}: {tx(preview.sigName)}
              </p>
            </div>
            <button type="button" className="mini" data-on="true" disabled={!fusionOpen} onClick={() => act(fuse(p, pick))}>
              {L("ادمج", "Fuse")}
            </button>
          </div>
        )}
        <H>{L("تطوير الشخصية", "Character upgrades")}</H>
        <div className="row">
          <div className="min-w-0 grow">
            <p className="font-bold">
              {L("الصحة القصوى", "Max health")} <N>{p.maxHp}</N>
            </p>
            <p className="text-[13px] text-muted">{L("زيادة الصحة +20", "Health +20")}</p>
          </div>
          <button type="button" className="mini" onClick={() => act(upgradeHealth(p))}>
            <Price v={RULES.healthPrice} />
          </button>
        </div>
        <div className="row">
          <div className="min-w-0 grow">
            <p className="font-bold">
              {L("قوة السحر", "Spell power")} <N>+{p.power * 3}%</N>
            </p>
            <p className="text-[13px] text-muted">
              {L("المستوى", "Level")} <N>{p.power} / 10</N>
            </p>
          </div>
          <button type="button" className="mini" disabled={p.power >= 10} onClick={() => act(upgradePower(p))}>
            <Price v={powerCost(p)} />
          </button>
        </div>
      </>
    );
  } else if (tab === "skills" || tab === "gear") {
    const isSkill = tab === "skills";
    const bag = isSkill ? "skills" : "gear";
    const list = isSkill ? SKILLS.filter((s) => p.skills[s.id] && s.kind === kind) : GEAR.filter((g) => p.gear[g.id]);
    body = (
      <>
        <H>{L("المجهَّز الآن", "Equipped")}</H>
        {isSkill ? (
          <div className="grid grid-cols-2 gap-2.5">
            {(["off", "def"] as const).map((k) => {
              const d = SKILL[p.loadout[k]];
              return (
                <div key={k} className="row flex-col items-start gap-1">
                  <span className="text-[12px] text-muted">{k === "off" ? L("هجومية", "Offensive") : L("دفاعية", "Defensive")}</span>
                  <span className="font-bold" style={{ color: d?.color }}>
                    {d ? tx(d.name) : L("فارغ", "Empty")}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {SLOTS.map((s) => {
              const d = GEAR_BY_ID[p.loadout.gear[s]];
              return (
                <div key={s} className="row flex-col items-start gap-1">
                  <span className="text-[12px] text-muted">{tx(SLOT[s].name)}</span>
                  <span className="font-bold">{d ? tx(d.name) : L("فارغ", "Empty")}</span>
                  <span className="text-[12px] text-muted">
                    {tx(SLOT[s].stat)} <N>+{gearStat(p, s)}{SLOT[s].unit}</N>
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className="flex items-center gap-2">
          <H>{L("المخزون", "Inventory")}</H>
          {isSkill &&
            (["off", "def"] as const).map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k === "off" ? L("هجومية", "Offensive") : L("دفاعية", "Defensive")}
              </button>
            ))}
        </div>
        {list.length === 0 && <p className="text-[14px] text-muted">{L("لا شيء هنا بعد. اشترِ من المتجر.", "Nothing here yet. Visit the shop.")}</p>}
        {list.map((d) => {
          const inst = p[bag][d.id];
          const equipped = isSkill ? p.loadout.off === d.id || p.loadout.def === d.id : Object.values(p.loadout.gear).includes(d.id);
          const mult = itemMult(inst.lvl, inst.stars);
          return (
            <div key={d.id} className="row flex-wrap">
              <div className="min-w-[150px] grow">
                <p className="font-bold" style={{ color: RARITY[d.rarity].color }}>
                  {tx(d.name)}
                </p>
                <p className="text-[12px] text-muted">
                  {"desc" in d ? tx(d.desc) : `${tx(SLOT[d.slot].stat)} +${(d.value * mult).toFixed(1)}${SLOT[d.slot].unit}`}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="tag" style={{ color: RARITY[d.rarity].color }}>
                    {tx(RARITY[d.rarity].name)}
                  </span>
                  {"school" in d && <span className="tag">{tx(SCHOOL[d.school])}</span>}
                  <span>
                    {L("مستوى", "Lv")} <N>{inst.lvl}</N>
                  </span>
                  <Stars n={inst.stars} />
                  {inst.copies > 0 && (
                    <span className="text-muted">
                      {L("نسخ", "copies")} <N>{inst.copies}</N>
                    </span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="mini" data-on={equipped} onClick={() => act(isSkill ? equipSkill(p, d.id) : equipGear(p, d.id))}>
                  {equipped ? L("مجهَّز", "Equipped") : L("تجهيز", "Equip")}
                </button>
                <button type="button" className="mini" disabled={inst.lvl >= MAX_LEVEL} onClick={() => act(upgradeItem(p, bag, d.id))}>
                  {L("ترقية", "Upgrade")} <Price v={upgradeCost(d.rarity, inst.lvl)} />
                </button>
                <button type="button" className="mini" disabled={inst.copies < 1 || inst.stars >= MAX_STARS} onClick={() => act(mergeItem(p, bag, d.id))}>
                  {L("دمج", "Merge")} <Price v={mergeCost(d.rarity)} />
                </button>
              </div>
            </div>
          );
        })}
      </>
    );
  } else if (tab === "shop") {
    const items = shop === "gear" ? GEAR : shop === "costumes" ? [] : SKILLS.filter((s) => s.kind === shop);
    const bag = shop === "gear" ? "gear" : "skills";
    body = (
      <>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["off", L("مهارات هجومية", "Offensive skills")],
              ["def", L("مهارات دفاعية", "Defensive skills")],
              ["gear", L("المعدات", "Equipment")],
              ["costumes", L("الأزياء", "Costumes")],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" className="chip" aria-pressed={shop === k} onClick={() => setShop(k)}>
              {label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted">
          {L("كل شيء يُشترى بعملات اللعب فقط. شراء عنصر تملكه يضيف نسخة للدمج. السحرة في قسم «السحرة».", "Everything is bought with coins earned by playing. Buying an owned item adds a copy for merging. Mages are in the Mages tab.")}
        </p>
        {shop === "costumes"
          ? COSTUMES.filter((c) => c.id !== "default").map((c) => (
              <div key={c.id} className="row">
                <span className="size-8 flex-none rounded-full" style={{ background: c.color }} />
                <span className="min-w-0 grow font-bold">{tx(c.name)}</span>
                <button type="button" className="mini" data-on={p.costume === c.id} onClick={() => act(costumeAction(p, c.id))}>
                  {p.costume === c.id ? L("مُرتدى", "Wearing") : p.costumes.includes(c.id) ? L("ارتداء", "Wear") : <Price v={c.gems} gem />}
                </button>
              </div>
            ))
          : items.map((d) => {
              const inst = p[bag][d.id];
              return (
                <div key={d.id} className="row">
                  <div className="min-w-0 grow">
                    <p className="font-bold" style={{ color: RARITY[d.rarity].color }}>
                      {tx(d.name)}
                      {inst && (
                        <span className="ms-2 text-[12px] font-medium text-muted">
                          {L("تملكه", "owned")} {inst.copies > 0 && <N>+{inst.copies}</N>}
                        </span>
                      )}
                    </p>
                    <p className="text-[12px] text-muted">
                      {"desc" in d ? tx(d.desc) : `${tx(SLOT[d.slot].name)} · ${tx(SLOT[d.slot].stat)} +${d.value}${SLOT[d.slot].unit}`}
                    </p>
                    <p className="mt-0.5 flex gap-1.5 text-[12px]">
                      <span className="tag" style={{ color: RARITY[d.rarity].color }}>
                        {tx(RARITY[d.rarity].name)}
                      </span>
                      {"school" in d && <span className="tag">{tx(SCHOOL[d.school])}</span>}
                    </p>
                  </div>
                  <button type="button" className="mini" onClick={() => act(buyItem(p, bag, d.id))}>
                    <Price v={PRICE[d.rarity]} />
                  </button>
                </div>
              );
            })}
      </>
    );
  } else if (tab === "quests") {
    body = (
      <>
        <H>{L("مكافأة الدخول اليومية", "Daily login reward")}</H>
        <div className="row">
          <div className="min-w-0 grow">
            <p className="font-bold">
              {L("أيام متتالية", "Day streak")} <N>{p.daily.streak}</N>
            </p>
            <p className="text-[13px] text-muted">{L("عملات وجوهرتان كل يوم", "Coins and 2 gems every day")}</p>
          </div>
          <button type="button" className="mini" data-on={!p.daily.login} disabled={p.daily.login} onClick={() => act(claimLogin(p))}>
            {p.daily.login ? L("تم الاستلام", "Claimed") : L("استلم", "Claim")}
          </button>
        </div>
        <H>{L("مهام اليوم", "Today's missions")}</H>
        {p.daily.ids.map((id) => {
          const m = MISSION[id];
          const cur = Math.min(m.target, p.daily.prog[m.counter] ?? 0);
          const done = cur >= m.target;
          const claimed = p.daily.claimed.includes(id);
          return (
            <div key={id} className="row">
              <div className="min-w-0 grow">
                <p className="font-bold">{tx(m.name)}</p>
                <span className="meter mt-1.5">
                  <span className="bg-accent" style={{ width: `${(cur / m.target) * 100}%` }} />
                </span>
                <p className="mt-1 text-[12px] text-muted">
                  <N>
                    {cur} / {m.target}
                  </N>{" "}
                  · <Price v={m.coins} /> · <N>+{m.xp} XP</N>
                </p>
              </div>
              <button type="button" className="mini" data-on={done && !claimed} disabled={!done || claimed} onClick={() => act(claimMission(p, id))}>
                {claimed ? L("تم", "Done") : L("استلم", "Claim")}
              </button>
            </div>
          );
        })}
        <H>{L("الإنجازات", "Achievements")}</H>
        {ACHIEVEMENTS.map((a) => {
          const cur = Math.min(a.target, achValue(p, a));
          const done = cur >= a.target;
          const claimed = p.achClaimed.includes(a.id);
          return (
            <div key={a.id} className="row">
              <div className="min-w-0 grow">
                <p className="font-bold">{tx(a.name)}</p>
                <span className="meter mt-1.5">
                  <span className="bg-crystal" style={{ width: `${(cur / a.target) * 100}%` }} />
                </span>
                <p className="mt-1 text-[12px] text-muted">
                  <N>
                    {cur} / {a.target}
                  </N>{" "}
                  · <Price v={a.gems} gem />
                </p>
              </div>
              <button type="button" className="mini" data-on={done && !claimed} disabled={!done || claimed} onClick={() => act(claimAchievement(p, a.id))}>
                {claimed ? L("تم", "Done") : L("استلم", "Claim")}
              </button>
            </div>
          );
        })}
      </>
    );
  } else if (tab === "social") {
    const f = p.friends.find((x) => x.id === chat);
    body = f ? (
      <>
        <div className="flex items-center gap-2">
          <button type="button" className="mini" onClick={() => setChat(null)}>
            {L("رجوع", "Back")}
          </button>
          <p className="font-display text-[20px]">{f.name}</p>
        </div>
        <p className="text-[12px] text-muted">{L("الردود هنا آلية: الدردشة الحقيقية تحتاج خادماً.", "Replies here are automatic: real chat needs a server.")}</p>
        <div className="grid gap-2">
          {(p.chats[f.id] ?? []).map((m, i) => (
            <p key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] ${m.me ? "justify-self-start bg-accent text-ink" : "justify-self-end bg-ink-3"}`}>
              {m.text}
            </p>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            act(sendChat(p, f.id, text));
            setText("");
          }}
        >
          <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={L("اكتب رسالة…", "Type a message…")} aria-label={L("رسالة", "Message")} />
          <button type="submit" className="mini" data-on="true">
            {L("إرسال", "Send")}
          </button>
        </form>
      </>
    ) : (
      <>
        <H>{L("أضف صديقاً", "Add a friend")}</H>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            act(addFriend(p, friend));
            setFriend("");
          }}
        >
          <input className="field" value={friend} onChange={(e) => setFriend(e.target.value)} placeholder={L("اسم الصديق", "Friend's name")} aria-label={L("اسم الصديق", "Friend's name")} />
          <button type="submit" className="mini" data-on="true">
            {L("إضافة", "Add")}
          </button>
        </form>
        <H>
          {L("الأصدقاء والفريق", "Friends and party")} <N>({p.party.length}/2)</N>
        </H>
        <p className="text-[12px] text-muted">
          {L("أعضاء الفريق يلعبون معك حلفاء في أنماط الفرق وفي المباريات الخاصة (يتحكم بهم الذكاء الاصطناعي حالياً).", "Party members join you as allies in team modes and private matches (AI-controlled for now).")}
        </p>
        {p.friends.map((x) => {
          const m = magicOf(x.magic);
          return (
            <div key={x.id} className="row">
              <Orb color={m.color} size={30} />
              <div className="min-w-0 grow">
                <p className="font-bold">
                  {x.name} <span className="ms-1 inline-block size-2 rounded-full" style={{ background: x.online ? "#7dffb0" : "#6b6485" }} />
                </p>
                <p className="text-[12px] text-muted">
                  {tx(m.name)} · {L("مستوى", "Lv")} <N>{x.level}</N>
                </p>
              </div>
              <button type="button" className="mini" data-on={p.party.includes(x.id)} onClick={() => act(toggleParty(p, x.id))}>
                {p.party.includes(x.id) ? L("في الفريق", "In party") : L("ادعُ", "Invite")}
              </button>
              <button type="button" className="mini" onClick={() => setChat(x.id)}>
                {L("دردشة", "Chat")}
              </button>
              <button type="button" className="mini" aria-label={L(`حذف ${x.name}`, `Remove ${x.name}`)} onClick={() => act(removeFriend(p, x.id))}>
                ✕
              </button>
            </div>
          );
        })}
      </>
    );
  } else if (tab === "rank") {
    const rows = leaderboard(p);
    const mine = rows.findIndex((r) => r.me);
    const t = p.tour;
    body = (
      <>
        <div className="row">
          <Trophy className="size-8 flex-none" />
          <div className="min-w-0 grow">
            <p className="font-display text-[24px] leading-tight">
              <N>{p.trophies}</N>
            </p>
            <p className="text-[13px] font-bold" style={{ color: league.color }}>
              {L("دوري", "League")}: {tx(league.name)}
            </p>
          </div>
          <span className="tag">
            {L("ترتيبك", "Your rank")} <N>#{mine + 1}</N>
          </span>
        </div>
        <H>{L("البطولات الإقصائية", "Knockout tournaments")}</H>
        {t && !t.done ? (
          <div className="row flex-col items-stretch">
            <p className="font-bold">
              {L(`بطولة ${t.size} لاعباً · الجولة ${t.round + 1} من ${t.rounds.length}`, `${t.size}-player cup · round ${t.round + 1} of ${t.rounds.length}`)}
            </p>
            {t.rounds.map((r, i) => (
              <p key={i} className="flex items-center gap-2 text-[14px]">
                <span className="tag">
                  <N>{i + 1}</N>
                </span>
                <Orb color={magicOf(r.magic).color} size={18} />
                <span className="grow">{r.opp}</span>
                <span className="text-muted">{r.won === true ? L("فزت", "Won") : i === t.round ? L("التالي", "Next") : "—"}</span>
              </p>
            ))}
            <button type="button" className="btn btn-accent btn-center font-display text-[20px]" onClick={() => onPlay({ mode: "duel", map: "random", priv: false, difficulty: 1 })}>
              {L("ابدأ النزال", "Start duel")}
            </button>
          </div>
        ) : (
          <>
            {t?.done && (
              <p className="text-[14px] font-bold" style={{ color: t.champion ? "#8fffc8" : "#ff97a6" }}>
                {t.champion ? L("فزت بالبطولة الأخيرة!", "You won the last cup!") : L(`خرجت من الجولة ${t.round + 1}`, `Knocked out in round ${t.round + 1}`)}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {([8, 16] as const).map((n) => (
                <button key={n} type="button" className="tile" onClick={() => act(startTour(p, n))}>
                  {L(`${n} لاعباً`, `${n} players`)}
                  <span className="text-[12px] font-medium text-muted">
                    {L("رسم الدخول", "Entry")} <Price v={tourFee(n)} />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <H>{L("لوحة الصدارة", "Leaderboard")}</H>
        <p className="text-[12px] text-muted">{L("المنافسون هنا لاعبون آليون إلى أن يُربط خادم تصنيف.", "Rivals are bots until a ranking server is connected.")}</p>
        {rows.slice(0, 10).concat(mine >= 10 ? [rows[mine]] : []).map((r) => (
          <div key={r.name + r.trophies} className="row py-2" style={r.me ? { outline: "2px solid var(--accent)" } : undefined}>
            <span className="tag">
              <N>#{rows.indexOf(r) + 1}</N>
            </span>
            <span className="min-w-0 grow truncate font-bold">{r.name}</span>
            <span className="flex items-center gap-1">
              <Trophy className="size-4" />
              <N>{r.trophies}</N>
            </span>
          </div>
        ))}
      </>
    );
  } else if (tab === "profile") {
    const s = p.stats;
    const cells: [string, string | number][] = [
      [L("المباريات", "Matches"), s.matches],
      [L("الانتصارات", "Wins"), s.wins],
      [L("نسبة الفوز", "Win rate"), s.matches ? Math.round((s.wins / s.matches) * 100) + "%" : "—"],
      [L("الإقصاءات", "Knockouts"), s.kills],
      [L("مرات السقوط", "Defeats"), s.deaths],
      [L("الضرر الكلي", "Total damage"), s.damage],
      [L("القذائف", "Spells cast"), s.casts],
      [L("المهارات المستخدمة", "Skills used"), s.skills],
      [L("ألقاب البطولات", "Cups won"), s.tourWins],
      [L("أفضل موجة", "Best wave"), s.bestWave],
    ];
    body = (
      <>
        <H>{L("اسم اللاعب", "Player name")}</H>
        <input className="field" value={p.name} maxLength={16} onChange={(e) => set({ ...p, name: e.target.value })} aria-label={L("اسم اللاعب", "Player name")} />
        <div className="row">
          <Orb color={magic.color} size={40} />
          <div className="min-w-0 grow">
            <p className="font-display text-[20px] leading-tight">
              {L("المستوى", "Level")} <N>{p.level}</N>
            </p>
            <span className="meter mt-1.5">
              <span className="bg-accent" style={{ width: `${(p.xp / RULES.xpPerLevel) * 100}%` }} />
            </span>
            <p className="mt-1 text-[12px] text-muted">
              <N>
                {p.xp} / {RULES.xpPerLevel} XP
              </N>{" "}
              · {L("السحر", "Magic")}: {tx(magic.name)}
            </p>
          </div>
        </div>
        <H>{L("الإحصائيات", "Statistics")}</H>
        <dl className="grid grid-cols-2 gap-2">
          {cells.map(([k, v]) => (
            <div key={k} className="row flex-col items-start gap-0 py-2">
              <dt className="text-[12px] text-muted">{k}</dt>
              <dd className="font-display text-[20px] leading-tight">
                <N>{v}</N>
              </dd>
            </div>
          ))}
        </dl>
        {Object.keys(s.modes).length > 0 && (
          <>
            <H>{L("حسب النمط", "By mode")}</H>
            {Object.entries(s.modes).map(([m, v]) => (
              <div key={m} className="row py-2">
                <span className="grow font-bold">{tx(MODES[m as ModeId]?.name ?? { ar: m, en: m })}</span>
                <span className="text-[13px] text-muted">
                  {L("لعب", "Played")} <N>{v.p}</N> · {L("فوز", "Won")} <N>{v.w}</N>
                </span>
              </div>
            ))}
          </>
        )}
        <H>{L("نسخ احتياطي للحساب", "Account backup")}</H>
        <p className="text-[12px] text-muted">{L("التقدم محفوظ على هذا الجهاز. انسخ الرمز لنقله إلى جهاز آخر.", "Progress is saved on this device. Copy the code to move it elsewhere.")}</p>
        <div className="flex gap-2">
          <button
            type="button"
            className="mini"
            onClick={() => {
              const c = exportSave(p);
              setCode(c);
              void navigator.clipboard?.writeText(c).catch(() => undefined);
              say(L("تم إنشاء رمز الحفظ", "Save code created"), true);
            }}
          >
            {L("تصدير", "Export")}
          </button>
          <input className="field" value={code} onChange={(e) => setCode(e.target.value)} placeholder={L("ألصق رمز الحفظ", "Paste a save code")} aria-label={L("رمز الحفظ", "Save code")} dir="ltr" />
          <button
            type="button"
            className="mini"
            onClick={() => {
              const next = importSave(code);
              if (next) {
                set(next);
                say(L("تم استيراد الحساب", "Account imported"), true);
              } else say(L("الرمز غير صالح", "Invalid code"), false);
            }}
          >
            {L("استيراد", "Import")}
          </button>
        </div>
      </>
    );
  } else {
    const st = p.settings;
    const upd = (v: Partial<typeof st>) => set({ ...p, settings: { ...st, ...v } });
    const toggle = (label: string, note: string, on: boolean, fn: () => void) => (
      <label className="row cursor-pointer">
        <span className="min-w-0 grow">
          <span className="block font-bold">{label}</span>
          <span className="block text-[13px] text-muted">{note}</span>
        </span>
        <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={on} onChange={fn} />
      </label>
    );
    body = (
      <>
        <H>{L("اللغة", "Language")}</H>
        <div className="flex gap-2">
          <button type="button" className="chip" aria-pressed={st.lang === "ar"} onClick={() => upd({ lang: "ar" })}>
            العربية
          </button>
          <button type="button" className="chip" aria-pressed={st.lang === "en"} onClick={() => upd({ lang: "en" })}>
            English
          </button>
        </div>
        <H>{L("الصوت", "Sound")}</H>
        <label className="row">
          <span className="font-bold">{L("مستوى المؤثرات", "Effects volume")}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={st.volume}
            className="min-w-0 grow accent-[var(--accent)]"
            onChange={(e) => upd({ volume: Number(e.target.value) })}
            onPointerUp={() => sfx("coin")}
          />
          <N>{Math.round(st.volume * 100)}%</N>
        </label>
        <H>{L("الرسومات", "Graphics")}</H>
        <div className="flex flex-wrap gap-2">
          {([0, 1, 2] as const).map((q) => (
            <button key={q} type="button" className="chip" aria-pressed={st.quality === q} onClick={() => upd({ quality: q })}>
              {[L("منخفضة (بلا ظلال)", "Low (no shadows)"), L("متوسطة", "Medium"), L("عالية", "High")][q]}
            </button>
          ))}
        </div>
        <H>{L("التحكم", "Controls")}</H>
        {toggle(L("مساعد التصويب", "Aim assist"), L("القذائف تتجه لأقرب خصم قريب", "Shots turn to the nearest close opponent"), st.aimAssist, () => upd({ aimAssist: !st.aimAssist }))}
        {toggle(L("تبديل الجهتين", "Swap sides"), L("العصا يميناً والأزرار يساراً", "Stick on the right, buttons on the left"), st.swap, () => upd({ swap: !st.swap }))}
        <button
          type="button"
          className="btn btn-center font-bold"
          onClick={() => {
            const el = document.documentElement;
            if (document.fullscreenElement) void document.exitFullscreen();
            else
              void el
                .requestFullscreen?.()
                .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
                .catch(() => undefined);
          }}
        >
          {L("ملء الشاشة وقفل الوضع الأفقي", "Fullscreen and lock landscape")}
        </button>
      </>
    );
  }

  return (
    <main ref={panelRef} className="panel" aria-label={L("قائمة اللعبة", "Game menu")}>
      <header className="flex items-center gap-2 px-4 pt-3">
        <h1 dir="ltr" className="min-w-0 grow truncate font-display text-[26px] leading-none">
          Magic <span className="text-accent">Arena</span>
        </h1>
        <span className="tag" title={L("المستوى", "Level")}>
          {L("م", "Lv")} <N>{p.level}</N>
        </span>
        <span className="coin-pill" aria-label={L(`العملات ${p.coins}`, `Coins ${p.coins}`)}>
          <Coin />
          <N>{p.coins}</N>
        </span>
        <span className="coin-pill" style={{ background: "rgb(92 200 255 / 0.14)", color: "#8fdcff" }} aria-label={L(`الجواهر ${p.gems}`, `Gems ${p.gems}`)}>
          <Gem />
          <N>{p.gems}</N>
        </span>
      </header>
      <div className="tabs mt-2" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => go(id)}>
            {label}
            {id === "quests" && questDots > 0 && <span className="ms-1.5 inline-block size-2 rounded-full bg-hp" />}
          </button>
        ))}
      </div>
      <div className="panel-scroll screen-in" key={tab + (chat ?? "")} style={{ paddingTop: 4 }}>
        {body}
      </div>
      {toast && (
        <p key={toast.id} className="toast" role="status" data-ok={toast.ok}>
          {toast.text}
        </p>
      )}
    </main>
  );
}
