import { useEffect, useRef } from "react";
import type { MatchResult } from "../game/Game";
import { L, MODES, tx } from "../game/config";
import type { Reward, Tour } from "../game/progress";
import { Coin, Gem } from "./icons";
import { formatTime } from "./Hud";

/** Dialogs focus their container: a held Space (fire) must not press a button. */
function useDialogFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}

export function ResultOverlay({
  result,
  reward,
  tour,
  onReplay,
  onMenu,
}: {
  result: MatchResult;
  reward: Reward;
  tour: Tour | null;
  onReplay: () => void;
  onMenu: () => void;
}) {
  const ref = useDialogFocus();
  const mode = MODES[result.mode];
  const duel = result.mode === "duel";
  const title = reward.champion
    ? L("بطل البطولة!", "Tournament champion!")
    : result.mode === "survival"
      ? L(`المركز ${result.place} من ${result.players}`, `Place ${result.place} of ${result.players}`)
      : result.won
        ? L("فزت بالمعركة!", "Victory!")
        : L("انتهت المعركة", "Defeat");
  const next = duel && tour && !tour.done;
  return (
    <div className="scrim" data-delay="true">
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="result-title" className="dialog text-center">
        <p className="text-[14px] font-bold text-muted">{tx(mode.name)}</p>
        <h2 id="result-title" className={`mt-1 font-display leading-tight ${result.won ? "text-accent" : ""}`}>
          {title}
        </h2>
        <div className="mt-3 flex gap-2 text-start">
          {[
            [L("إقصاءات", "KOs"), String(result.kills)],
            [L("ضرر", "Damage"), String(Math.round(result.damage))],
            [L("الوقت", "Time"), formatTime(result.time)],
          ].map(([k, v]) => (
            <div key={k} className="stat">
              <p className="text-[12px] text-muted">{k}</p>
              <p dir="ltr" className="text-right font-display leading-tight tabular-nums">
                {v}
              </p>
            </div>
          ))}
        </div>
        {result.mode !== "training" ? (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl bg-ink-2 p-3 font-bold">
            <span className="flex items-center gap-1.5 text-gold">
              <Coin />
              <span dir="ltr">+{reward.coins}</span>
            </span>
            <span dir="ltr">+{reward.xp} XP</span>
            {reward.trophies !== 0 && (
              <span dir="ltr" style={{ color: reward.trophies > 0 ? "#8fffc8" : "#ff97a6" }}>
                {reward.trophies > 0 ? "+" : ""}
                {reward.trophies} 🏆
              </span>
            )}
            {reward.gems > 0 && (
              <span className="flex items-center gap-1.5 text-mana">
                <Gem />
                <span dir="ltr">+{reward.gems}</span>
              </span>
            )}
            {reward.leveled !== null && <span style={{ color: "#d3aaff" }}>{L(`ارتقيت إلى المستوى ${reward.leveled}`, `Level ${reward.leveled}!`)}</span>}
          </div>
        ) : (
          <p className="mt-3 text-[14px] text-muted">{L("ساحة التدريب بلا مكافآت.", "Training gives no rewards.")}</p>
        )}
        <div className="dialog-actions">
          {(!duel || next) && (
            <button type="button" className="btn btn-accent btn-center font-display text-[21px]" onClick={onReplay}>
              {next ? L("النزال التالي", "Next duel") : L("العب مرة أخرى", "Play again")}
            </button>
          )}
          <button type="button" className="btn btn-center font-bold" onClick={onMenu}>
            {L("القائمة الرئيسية", "Main menu")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PauseOverlay({ onResume, onLeave }: { onResume: () => void; onLeave: () => void }) {
  const ref = useDialogFocus();
  return (
    <div className="scrim">
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="pause-title" className="dialog text-center">
        <h2 id="pause-title" className="font-display leading-tight">
          {L("إيقاف مؤقت", "Paused")}
        </h2>
        <p className="mt-1 text-[15px] text-muted">{L("الانسحاب ينهي المعركة دون مكافآت.", "Leaving ends the match with no rewards.")}</p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-accent btn-center font-display text-[21px]" onClick={onResume}>
            {L("متابعة", "Resume")}
          </button>
          <button type="button" className="btn btn-center font-bold" onClick={onLeave}>
            {L("انسحاب", "Leave match")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Shown by CSS only on small portrait screens: the game is landscape. */
export function RotatePrompt() {
  return (
    <div className="rotate-prompt" role="alert">
      <svg viewBox="0 0 64 64" className="size-20" aria-hidden>
        <rect x="20" y="8" width="24" height="44" rx="5" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M50 40a22 22 0 0 1-30 14M24 60l-5-6 7-3" fill="none" stroke="#ffcf5c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="font-display text-[28px]">{L("أدر هاتفك أفقياً", "Rotate your phone")}</p>
      <p className="text-muted">{L("Magic Arena تُلعب بالوضع الأفقي.", "Magic Arena is played in landscape.")}</p>
    </div>
  );
}
