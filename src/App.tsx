import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Game, type BotSpec, type MatchConfig, type MatchResult } from "./game/Game";
import { MAP_LIST, L, magicOf, setLang, tx, type MapId } from "./game/config";
import { applyMatch, ensureDaily, loadProgress, playerBuild, saveProgress, type Progress, type Reward } from "./game/progress";
import { setVolume, sfx } from "./game/audio";
import { Hub, type PlayReq } from "./components/Hub";
import { Hud } from "./components/Hud";
import { PauseOverlay, ResultOverlay, RotatePrompt } from "./components/Overlays";
import { Orb } from "./components/icons";

type Phase = "menu" | "battle" | "result";

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [glError, setGlError] = useState(false);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [phase, setPhase] = useState<Phase>("menu");
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<{ r: MatchResult; reward: Reward } | null>(null);
  const [touch, setTouch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const lastReq = useRef<PlayReq | null>(null);

  // Language applies before anything renders.
  setLang(progress.settings.lang);

  const progressRef = useRef(progress);
  const endRef = useRef<(r: MatchResult) => void>(() => {});
  useEffect(() => {
    progressRef.current = progress;
    endRef.current = (r) => {
      const { next, reward } = applyMatch(progressRef.current, r);
      progressRef.current = next;
      setProgress(next);
      setResult({ r, reward });
      setPhase("result");
    };
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let g: Game;
    try {
      g = new Game(host, (r) => endRef.current(r));
    } catch {
      setGlError(true);
      return;
    }
    setGame(g);
    return () => {
      g.dispose();
      setGame(null);
    };
  }, []);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const magic = magicOf(progress.selected);
  const { lang, volume, quality, aimAssist, swap } = progress.settings;

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", magic.color);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    game?.setHero(progress.selected, progress.costume);
  }, [magic.color, lang, game, progress.selected, progress.costume]);

  useEffect(() => {
    setVolume(volume);
    game?.applySettings({ quality, aimAssist });
  }, [game, volume, quality, aimAssist]);

  useEffect(() => {
    const on = () => setTouch(true);
    window.addEventListener("touchstart", on, { once: true, passive: true });
    return () => window.removeEventListener("touchstart", on);
  }, []);

  // Tell the engine which part of the screen the menu leaves free.
  useLayoutEffect(() => {
    if (!game || phase !== "menu") return;
    const el = panelRef.current;
    if (!el) return;
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = el.offsetLeft;
      const right = left + el.offsetWidth;
      if (left > vw - right) game.setMenuRect({ x: 0, y: 0, w: Math.max(120, left), h: vh });
      else game.setMenuRect({ x: right, y: 0, w: Math.max(120, vw - right), h: vh });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [game, phase, lang]);

  const start = useCallback(
    (req: PlayReq) => {
      if (!game) return;
      const p = ensureDaily(progressRef.current);
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
      const map: MapId = req.map === "random" ? MAP_LIST[(Math.random() * MAP_LIST.length) | 0] : req.map;
      const allies: BotSpec[] = p.friends.filter((f) => p.party.includes(f.id)).map((f) => ({ name: f.name, magic: f.magic }));
      const auto: 0 | 1 | 2 = p.trophies < 200 ? 0 : p.trophies < 800 ? 1 : 2;
      const cfg: MatchConfig = {
        mode: req.mode,
        map,
        difficulty: req.priv ? req.difficulty : auto,
        player: playerBuild(p),
        allies,
        priv: req.priv,
      };
      if (req.mode === "duel") {
        const t = p.tour;
        if (!t || t.done) return;
        const round = t.rounds[t.round];
        cfg.foe = { name: round.opp, magic: round.magic };
        cfg.difficulty = Math.min(2, t.round + 1) as 0 | 1 | 2;
      }
      lastReq.current = req;
      sfx("ui");
      game.startMatch(cfg);
      setPaused(false);
      setResult(null);
      setPhase("battle");
    },
    [game],
  );

  const toMenu = useCallback(() => {
    game?.toMenu();
    setPaused(false);
    setResult(null);
    setPhase("menu");
  }, [game]);

  const setPause = useCallback(
    (v: boolean) => {
      if (!game || game.state !== "battle") return;
      game.setPaused(v);
      setPaused(v);
    },
    [game],
  );

  const replay = useCallback(() => {
    if (lastReq.current) start(lastReq.current);
  }, [start]);

  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      const onButton = e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement;
      if (phase === "battle") {
        if (e.key === "Escape") {
          e.preventDefault();
          setPause(!paused);
        } else if (e.key === "Enter" && !paused && !onButton) game.skipCountdown();
      } else if (phase === "result" && e.key === "Escape") toMenu();
    };
    const onHide = () => {
      if (document.hidden && phase === "battle") setPause(true);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [game, phase, paused, setPause, toMenu]);

  return (
    <div className="app" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <div ref={hostRef} className="scene" />

      {glError && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-ink p-6 text-center">
          <div className="max-w-sm">
            <h1 dir="ltr" className="font-display text-[44px] leading-none">
              Magic Arena
            </h1>
            <p className="mt-4 text-muted">
              {L(
                "تعذّر تشغيل العرض ثلاثي الأبعاد. تحتاج اللعبة إلى متصفح يدعم WebGL؛ جرّب تحديث المتصفح أو تفعيل تسريع العتاد ثم أعد تحميل الصفحة.",
                "3D rendering could not start. The game needs a browser with WebGL; update the browser or enable hardware acceleration, then reload.",
              )}
            </p>
          </div>
        </div>
      )}

      {game && phase === "menu" && (
        <>
          <div
            className="hud-card pointer-events-none absolute z-10 flex items-center gap-3 py-2 pe-4 ps-2.5"
            style={{ top: "max(12px, env(safe-area-inset-top))", [lang === "ar" ? "left" : "right"]: 14 }}
          >
            <Orb color={magic.color} size={34} />
            <div className="leading-tight">
              <p className="text-[12px] text-muted">{progress.name}</p>
              <p className="font-display text-[20px]">{tx(magic.name)}</p>
            </div>
          </div>
          <Hub p={progress} touch={touch} panelRef={panelRef} set={setProgress} onPlay={start} onMap={(id) => game.setMap(id)} />
        </>
      )}

      {game && phase !== "menu" && <Hud game={game} touch={touch} swap={swap} onPause={() => setPause(true)} />}
      {phase === "battle" && paused && <PauseOverlay onResume={() => setPause(false)} onLeave={toMenu} />}
      {phase === "result" && result && <ResultOverlay result={result.r} reward={result.reward} tour={progress.tour} onReplay={replay} onMenu={toMenu} />}
      <RotatePrompt />
    </div>
  );
}
