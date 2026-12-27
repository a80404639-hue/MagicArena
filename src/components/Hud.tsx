import { useEffect, useRef, type PointerEvent as RPointerEvent } from "react";
import type { Game } from "../game/Game";
import { L, RULES } from "../game/config";
import { Bolt, Heart, Pause } from "./icons";

interface Props {
  game: Game;
  touch: boolean;
  swap: boolean;
  onPause: () => void;
}

const MAX_ARROWS = 12;
const STICK_RANGE = 50;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const r = s % 60;
  return `${Math.floor(s / 60)}:${r < 10 ? "0" : ""}${r}`;
}

export function Hud({ game, touch, swap, onPause }: Props) {
  const hpMeter = useRef<HTMLSpanElement>(null);
  const hpFill = useRef<HTMLSpanElement>(null);
  const hpText = useRef<HTMLSpanElement>(null);
  const manaFill = useRef<HTMLSpanElement>(null);
  const manaText = useRef<HTMLSpanElement>(null);
  const info1 = useRef<HTMLDivElement>(null);
  const info2 = useRef<HTMLDivElement>(null);
  const timeText = useRef<HTMLSpanElement>(null);
  const countWrap = useRef<HTMLDivElement>(null);
  const countNum = useRef<HTMLDivElement>(null);
  const respawn = useRef<HTMLDivElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const fireBtn = useRef<HTMLButtonElement>(null);
  const dashBtn = useRef<HTMLButtonElement>(null);
  const sigBtn = useRef<HTMLButtonElement>(null);
  const offBtn = useRef<HTMLButtonElement>(null);
  const defBtn = useRef<HTMLButtonElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);
  const stickId = useRef(-1);
  const arrows = useRef<(HTMLDivElement | null)[]>([]);

  // The HUD reads the engine every frame and writes straight to the DOM.
  useEffect(() => {
    let raf = 0;
    let pHp = -1;
    let pMax = -1;
    let pMana = -1;
    let pI1 = "";
    let pI2 = "";
    let pTime = "";
    let pCount = -1;
    let pVig = -1;
    let pKnob = "";
    let pResp = "";
    const pts: number[] = [];

    const cooldown = (btn: HTMLButtonElement | null, left: number, total: number, dim: boolean) => {
      if (!btn) return;
      const num = btn.querySelector<HTMLElement>(".num");
      const cooling = left > 0 ? "true" : "false";
      if (btn.dataset.cooling !== cooling) btn.dataset.cooling = cooling;
      if (left > 0) {
        btn.style.setProperty("--cd", (left / total).toFixed(3));
        const txt = left.toFixed(1);
        if (num && num.textContent !== txt) num.textContent = txt;
      } else if (btn.style.getPropertyValue("--cd") !== "0") btn.style.setProperty("--cd", "0");
      const d = dim ? "true" : "false";
      if (btn.dataset.dim !== d) btn.dataset.dim = d;
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const hp = Math.ceil(game.hp);
      const max = game.maxHp;
      if (hp !== pHp || max !== pMax) {
        pHp = hp;
        pMax = max;
        if (hpFill.current) hpFill.current.style.width = `${clamp((hp / max) * 100, 0, 100)}%`;
        if (hpText.current) hpText.current.textContent = String(hp);
        if (hpMeter.current) hpMeter.current.dataset.low = hp / max < 0.3 ? "true" : "false";
      }
      const mana = Math.floor(game.mana);
      if (mana !== pMana) {
        pMana = mana;
        if (manaFill.current) manaFill.current.style.width = `${clamp(mana, 0, 100)}%`;
        if (manaText.current) manaText.current.textContent = String(mana);
      }
      if (game.info1 !== pI1) {
        pI1 = game.info1;
        if (info1.current) info1.current.textContent = pI1;
      }
      if (game.info2 !== pI2) {
        pI2 = game.info2;
        if (info2.current) info2.current.textContent = pI2;
      }
      const tt = formatTime(game.timeLeft > 0 ? game.timeLeft : game.matchTime);
      if (tt !== pTime) {
        pTime = tt;
        if (timeText.current) timeText.current.textContent = tt;
      }
      const count = game.state === "battle" && game.countdown > 0 ? Math.ceil(game.countdown) : 0;
      if (count !== pCount) {
        pCount = count;
        const wrap = countWrap.current;
        const num = countNum.current;
        if (wrap && num) {
          wrap.style.display = count > 0 ? "flex" : "none";
          if (count > 0) {
            num.textContent = String(count);
            num.classList.remove("pop");
            void num.offsetWidth;
            num.classList.add("pop");
          }
        }
      }
      const resp = game.state === "battle" && !game.alive && game.respawnIn > 0 ? String(Math.ceil(game.respawnIn)) : "";
      if (resp !== pResp) {
        pResp = resp;
        if (respawn.current) {
          respawn.current.style.display = resp ? "block" : "none";
          respawn.current.textContent = resp ? L(`تعود بعد ${resp}`, `Back in ${resp}`) : "";
        }
      }
      if (fireBtn.current) {
        const d = game.mana < game.costFire ? "true" : "false";
        if (fireBtn.current.dataset.dim !== d) fireBtn.current.dataset.dim = d;
      }
      cooldown(dashBtn.current, game.cdDash, RULES.dashCooldown, game.cdDash > 0);
      cooldown(sigBtn.current, game.cdSig, RULES.sigCooldown, game.cdSig > 0 || game.mana < RULES.sigCost);
      cooldown(offBtn.current, game.cdOff, game.maxOff, game.cdOff > 0 || game.mana < 20);
      cooldown(defBtn.current, game.cdDef, game.maxDef, game.cdDef > 0 || game.mana < 15);

      const vig = Math.round(game.damagePulse * 20) / 20;
      if (vig !== pVig) {
        pVig = vig;
        if (vignette.current) vignette.current.style.opacity = String(vig);
      }
      if (stickKnob.current) {
        const t = `translate(${(game.moveInput.x * STICK_RANGE).toFixed(1)}px, ${(game.moveInput.y * STICK_RANGE).toFixed(1)}px)`;
        if (t !== pKnob) {
          pKnob = t;
          stickKnob.current.style.transform = t;
        }
      }
      const n = game.state === "battle" && game.countdown <= 0 ? game.projectEnemies(pts) : 0;
      const W = window.innerWidth;
      const H = window.innerHeight;
      for (let i = 0; i < MAX_ARROWS; i++) {
        const el = arrows.current[i];
        if (!el) continue;
        let show = false;
        if (i < n) {
          const x = pts[i * 2];
          const y = pts[i * 2 + 1];
          if (x < -8 || x > W + 8 || y < -8 || y > H + 8) {
            show = true;
            const cx = clamp(x, 26, W - 26);
            const cy = clamp(y, 90, H - 26);
            const ang = Math.atan2(y - cy, x - cx);
            el.style.transform = `translate(${cx.toFixed(0)}px, ${cy.toFixed(0)}px) rotate(${ang.toFixed(2)}rad)`;
          }
        }
        const disp = show ? "block" : "none";
        if (el.style.display !== disp) el.style.display = disp;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  // ---- touch stick: same maths as update_stick() in the Godot script ----
  const moveStick = (e: RPointerEvent<HTMLDivElement>) => {
    const base = stickBase.current;
    if (!base) return;
    const r = base.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / STICK_RANGE;
    let y = (e.clientY - (r.top + r.height / 2)) / STICK_RANGE;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    game.moveInput.x = x;
    game.moveInput.y = y;
  };
  const stickDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (stickId.current !== -1) return;
    stickId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveStick(e);
  };
  const stickMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerId === stickId.current) moveStick(e);
  };
  const stickUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickId.current) return;
    stickId.current = -1;
    game.moveInput.x = 0;
    game.moveInput.y = 0;
  };
  const fireDown = (e: RPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.down = "true";
    game.fireHeld = true;
  };
  const fireUp = (e: RPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.dataset.down = "false";
    game.fireHeld = false;
  };
  const noFocus = (e: { preventDefault: () => void }) => e.preventDefault();
  const side = swap ? "left" : "right";
  const at = (x: number, bottom: number, size: number) => ({ [side]: x, bottom, width: size, height: size });
  const skillBtn = (ref: React.RefObject<HTMLButtonElement | null>, label: string, key: string, style: object, use: () => void) => (
    <button ref={ref} type="button" tabIndex={-1} className="ctl" style={style} onMouseDown={noFocus} onPointerDown={use} onContextMenu={noFocus}>
      <span className="cd" />
      <span className="text-[17px]">{label}</span>
      {!touch && <kbd>{key}</kbd>}
      <span dir="ltr" className="num" />
    </button>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <div ref={vignette} className="damage-vignette" />

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-3 md:px-5" style={{ paddingTop: "max(10px, env(safe-area-inset-top))" }}>
        <div className="hud-card grid w-[min(34vw,300px)] gap-1.5 px-3 py-2">
          <div className="flex items-center gap-2">
            <Heart className="size-4 flex-none text-hp" />
            <span ref={hpMeter} className="meter grow">
              <span ref={hpFill} className="bg-hp" style={{ width: "100%" }} />
            </span>
            <span ref={hpText} dir="ltr" aria-label={L("الصحة", "Health")} className="w-8 flex-none text-right text-[13px] font-bold tabular-nums" />
          </div>
          <div className="flex items-center gap-2">
            <Bolt className="size-4 flex-none text-mana" />
            <span className="meter grow">
              <span ref={manaFill} className="bg-mana" style={{ width: "100%" }} />
            </span>
            <span ref={manaText} dir="ltr" aria-label={L("الطاقة", "Mana")} className="w-8 flex-none text-right text-[13px] font-bold tabular-nums" />
          </div>
        </div>

        <div className="hud-card min-w-0 px-4 py-1.5 text-center leading-tight">
          <div ref={info1} className="font-display text-[19px]" />
          <div className="flex items-center justify-center gap-2 text-[12px] text-muted">
            <span ref={info2} className="truncate" />
            <span ref={timeText} dir="ltr" className="font-bold tabular-nums text-cream" />
          </div>
        </div>

        <button type="button" className="hud-btn" tabIndex={-1} aria-label={L("إيقاف مؤقت", "Pause")} title="Esc" onMouseDown={noFocus} onClick={onPause}>
          <Pause />
        </button>
      </div>

      <div ref={respawn} className="count-label absolute left-1/2 top-[30%] -translate-x-1/2" style={{ display: "none" }} />

      <div ref={countWrap} className="countdown" style={{ display: "none" }}>
        <p className="count-label">{L("تبدأ المعركة بعد", "Battle starts in")}</p>
        <div ref={countNum} dir="ltr" className="count-num" />
        <button type="button" className="skip-btn" tabIndex={-1} onMouseDown={noFocus} onClick={() => game.skipCountdown()}>
          {L("ابدأ الآن", "Start now")}
          {!touch && <kbd className="opacity-60">Enter</kbd>}
        </button>
      </div>

      {Array.from({ length: MAX_ARROWS }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            arrows.current[i] = el;
          }}
          className="enemy-arrow"
          aria-hidden
        >
          <svg viewBox="0 0 28 28" className="size-full">
            <path d="M22 14 8 5.5v17z" fill="#e64b69" stroke="#1d1a30" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>
      ))}

      {touch ? (
        <div className="stick-zone" data-swap={swap} onPointerDown={stickDown} onPointerMove={stickMove} onPointerUp={stickUp} onPointerCancel={stickUp} onContextMenu={noFocus}>
          <div ref={stickBase} className="stick-base">
            <div ref={stickKnob} className="stick-knob" />
          </div>
        </div>
      ) : (
        <div className="hud-card absolute bottom-5 hidden items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-bold md:flex" style={{ [swap ? "right" : "left"]: 20 }}>
          <kbd className="rounded-md bg-white/10 px-2 py-1.5">W A S D</kbd>
          {L("الحركة", "Move")}
        </div>
      )}

      <div
        className="absolute bottom-0 h-[210px] w-[250px]"
        style={{ [side]: "max(12px, env(safe-area-inset-right))", marginBottom: "max(14px, env(safe-area-inset-bottom))" }}
      >
        <button
          ref={fireBtn}
          type="button"
          tabIndex={-1}
          className="ctl ctl-fire"
          style={at(0, 0, 100)}
          onMouseDown={noFocus}
          onPointerDown={fireDown}
          onPointerUp={fireUp}
          onPointerCancel={fireUp}
          onContextMenu={noFocus}
        >
          <span className="text-[27px]">{L("سحر", "Cast")}</span>
          {!touch && <kbd>Space</kbd>}
        </button>
        {skillBtn(dashBtn, L("اندفاع", "Dash"), "Shift", at(110, 0, 68), () => game.useDash())}
        {skillBtn(sigBtn, L("مهارة", "Skill"), "E", at(96, 78, 72), () => game.useSig())}
        {game.hasOff && skillBtn(offBtn, L("هجوم", "Attack"), "Q", at(14, 112, 64), () => game.useOff())}
        {game.hasDef && skillBtn(defBtn, L("دفاع", "Guard"), "R", at(176, 62, 62), () => game.useDef())}
      </div>
    </div>
  );
}
