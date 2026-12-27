import * as THREE from "three";
import { ELEMS, L, RULES, magicOf, type Effects, type Magic, type MapId, type ModeId, type SigKind } from "./config";
import { BOT_NAMES, SKILL, type CostumeId, type OffVar, type SkillDef } from "./content";
import { ENEMY_LOOKS, lookFor, spellFor, type SpellKind, type SpellStyle } from "./looks";
import { animateRig, makeRig, type Rig } from "./chibi";
import { Fx, aura, castFlash, makeShot, shotImpact, shotTrail, skillBurst, updateShot, type ShotVis } from "./fx";
import { ARENA_D, ARENA_W, buildMap, spawnRing, type BuiltMap } from "./maps";
import { sfx } from "./audio";

export interface SkillSpec {
  id: string;
  mult: number;
}
export interface PlayerBuild {
  name: string;
  magic: string;
  costume: CostumeId;
  maxHp: number;
  atk: number;
  speed: number;
  cdr: number;
  off: SkillSpec | null;
  def: SkillSpec | null;
}
export interface BotSpec {
  name: string;
  magic: string;
}
export interface MatchConfig {
  mode: ModeId;
  map: MapId;
  difficulty: 0 | 1 | 2;
  player: PlayerBuild;
  allies: BotSpec[];
  foe?: BotSpec;
  priv: boolean;
}
export interface MatchResult {
  won: boolean;
  mode: ModeId;
  priv: boolean;
  place: number;
  players: number;
  kills: number;
  deaths: number;
  damage: number;
  casts: number;
  skills: number;
  time: number;
  scoreA: number;
  scoreB: number;
  wave: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface GameSettings {
  quality: 0 | 1 | 2;
  aimAssist: boolean;
}

interface Slot {
  def: SkillDef;
  mult: number;
}

interface Fighter {
  id: number;
  team: number;
  player: boolean;
  imp: boolean;
  dummy: boolean;
  name: string;
  rig: Rig;
  magic: Magic | null;
  spell: SpellStyle | null;
  pos: THREE.Vector3;
  spawn: THREE.Vector3;
  aim: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  mana: number;
  alive: boolean;
  respawnT: number;
  invuln: number;
  atk: number;
  speedK: number;
  cdr: number;
  cdFire: number;
  cdSig: number;
  cdDash: number;
  cdOff: number;
  cdDef: number;
  dashT: number;
  off: Slot | null;
  defS: Slot | null;
  burn: number;
  burnDps: number;
  poison: number;
  poisonDps: number;
  dotBy: Fighter | null;
  slow: number;
  slowK: number;
  stun: number;
  shield: number;
  shieldT: number;
  fortify: number;
  haste: number;
  reflect: number;
  thorns: number;
  regen: number;
  regenRate: number;
  flash: number;
  pop: number;
  kills: number;
  deaths: number;
  dmg: number;
  casts: number;
  skills: number;
  mvx: number;
  mvz: number;
  think: number;
  target: Fighter | null;
  strafe: number;
  err: number;
  rate: number;
  atkCd: number;
  bar: THREE.Group;
  fill: THREE.Mesh;
  plate: THREE.Sprite | null;
}

interface Shot {
  vis: ShotVis;
  style: SpellStyle;
  dir: THREE.Vector3;
  speed: number;
  dmg: number;
  owner: Fighter;
  fx: Effects;
  life: number;
  trail: number;
  hit: Set<number>;
}

interface Zone {
  x: number;
  z: number;
  r: number;
  t: number;
  delay: number;
  tick: number;
  dmg: number;
  owner: Fighter;
  fx: Effects;
  color: string;
  blast: boolean;
}

type Key = "up" | "down" | "left" | "right" | "fire" | "dash" | "sig" | "off" | "def";
const KEYMAP: Record<string, Key> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "fire", KeyJ: "fire", ShiftLeft: "dash", ShiftRight: "dash", KeyK: "dash", KeyE: "sig", KeyL: "sig", KeyQ: "off", KeyU: "off", KeyR: "def", KeyI: "def",
};

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const TILT = THREE.MathUtils.degToRad(51);
const SIN_TILT = Math.sin(TILT);
const CAM_DIR = new THREE.Vector3(0, -Math.sin(TILT), -Math.cos(TILT));
const CAM_RIGHT = new THREE.Vector3(1, 0, 0);
const CAM_UP = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT));
const SHOW = new THREE.Vector3(-0.3, 0, -12.5);
const SHOW_YAW = Math.PI - 0.4;
const ALLY = "#58c8ff";
const FOE = "#ff5d73";
const SELF = "#7dffb0";
const VAR_KIND: Record<OffVar, SpellKind> = { flame: "fireball", frost: "shard", steel: "rock", venom: "bubble", shadow: "orb" };
const BOT_HP = [90, 100, 115];
const BOT_ATK = [0.7, 0.85, 1.0];
const BOT_ERR = [0.34, 0.2, 0.1];
const BOT_RATE = [0.45, 0.6, 0.8];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}
const easeOutBack = (t: number) => {
  const u = t - 1;
  return 1 + 2.70158 * u * u * u + 1.70158 * u * u;
};

export class Game {
  // ---- read by the HUD ----
  state: "menu" | "battle" | "end" = "menu";
  paused = false;
  mode: ModeId = "ffa";
  hp = 100;
  maxHp = 100;
  mana = 100;
  shield = 0;
  alive = true;
  respawnIn = 0;
  countdown = 0;
  matchTime = 0;
  timeLeft = 0;
  info1 = "";
  info2 = "";
  cdFire = 0;
  cdDash = 0;
  cdSig = 0;
  cdOff = 0;
  cdDef = 0;
  maxOff = 1;
  maxDef = 1;
  costFire = 5;
  hasOff = false;
  hasDef = false;
  damagePulse = 0;
  readonly moveInput = { x: 0, y: 0 };
  fireHeld = false;

  private host: HTMLElement;
  private onEnd: (r: MatchResult) => void;
  private settings: GameSettings = { quality: 1, aimAssist: true };
  private reducedMotion: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
  private world = new THREE.Group();
  private sun = new THREE.DirectionalLight(0xffffff, 2.75);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x8f97ad, 1.25);
  private map!: BuiltMap;
  private fx: Fx;
  private aim = new THREE.Group();
  private aimMat!: THREE.MeshBasicMaterial;
  private ringMesh!: THREE.Mesh;
  private ringMat!: THREE.MeshBasicMaterial;
  private crystal: THREE.Group | null = null;
  private crystalHp = 0;
  private crystalMax = 600;

  private planeGeo = new THREE.PlaneGeometry(1, 1);
  private planeLeftGeo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  private barBg = new THREE.MeshBasicMaterial({ color: 0x1d1a30, transparent: true, opacity: 0.85, depthTest: false });
  private barMats: Record<string, THREE.MeshBasicMaterial> = {};

  private menuRig!: Rig;
  private menuMagic = "fire";
  private menuCostume: CostumeId = "default";
  private menuSpell: SpellStyle = spellFor(["fire"]);
  private fighters: Fighter[] = [];
  private me: Fighter | null = null;
  private shots: Shot[] = [];
  private zones: Zone[] = [];
  private cfg: MatchConfig | null = null;
  private nextId = 1;
  private scores = [0, 0];
  private zonePts = [0, 0];
  private zoneOwner = -1;
  private safeR = 40;
  private wave = 0;
  private waveT = 0;
  private limit = 0;
  private infoT = 0;
  private ambT = 0;

  private keys = new Set<Key>();
  private lastDir = new THREE.Vector3(0, 0, -1);
  private auraT = 0;
  private showT = 2.5;
  private showFlip = false;
  private popT = 0;
  private endT = 0;

  private view: "menu" | "battle" = "menu";
  private menuRect: Rect | null = null;
  private camSize = 20;
  private camFx = 0.5;
  private camFy = 0.5;
  private camTarget = new THREE.Vector3();
  private snap = true;
  private shake = 0;
  private width = 1;
  private height = 1;
  private time = 0;
  private last = 0;
  private raf = 0;
  private ro: ResizeObserver;
  private tA = new THREE.Vector3();
  private tB = new THREE.Vector3();
  private tC = new THREE.Vector3();

  constructor(host: HTMLElement, onEnd: (r: MatchResult) => void) {
    this.host = host;
    this.onEnd = onEnd;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.camera.rotation.set(-TILT, 0, 0);
    this.scene.add(this.world);
    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 26;
    sc.bottom = -26;
    sc.near = 1;
    sc.far = 140;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target, this.hemi);

    this.fx = new Fx(this.world);
    this.buildMarkers();
    this.loadMap("grove");
    this.menuRig = makeRig(lookFor(["fire"], "default"));
    this.world.add(this.menuRig.root);
    this.placeMenuRig();
    this.resize();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------

  applySettings(s: GameSettings): void {
    this.settings = s;
    this.renderer.shadowMap.enabled = s.quality > 0;
    this.sun.castShadow = s.quality > 0;
    this.resize();
  }

  /** Menu showcase: the selected mage in the selected costume. */
  setHero(magic: string, costume: CostumeId): void {
    if (magic === this.menuMagic && costume === this.menuCostume) return;
    this.menuMagic = magic;
    this.menuCostume = costume;
    const m = magicOf(magic);
    this.menuSpell = spellFor(m.elems);
    const old = this.menuRig;
    const rig = makeRig(lookFor(m.elems, costume));
    rig.root.position.copy(old.root.position);
    rig.root.rotation.copy(old.root.rotation);
    rig.root.scale.copy(old.root.scale);
    rig.root.visible = old.root.visible;
    this.world.remove(old.root);
    old.lit.dispose();
    this.world.add(rig.root);
    this.menuRig = rig;
    if (this.state === "menu") {
      skillBurst(this.fx, this.menuSpell, rig.root.position, false);
      rig.skill = 1;
      rig.squash = 0.8;
      this.showT = 4;
    }
  }

  setMap(id: MapId): void {
    if (this.state === "menu" && id !== this.map.id) this.loadMap(id);
  }

  setMenuRect(r: Rect): void {
    if (!this.menuRect) this.snap = true;
    this.menuRect = r;
  }

  startMatch(cfg: MatchConfig): void {
    this.clearMatch();
    if (cfg.map !== this.map.id) this.loadMap(cfg.map);
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.state = "battle";
    this.view = "battle";
    this.paused = false;
    this.countdown = RULES.countdown;
    this.matchTime = 0;
    this.scores = [0, 0];
    this.zonePts = [0, 0];
    this.zoneOwner = -1;
    this.safeR = 40;
    this.wave = 0;
    this.waveT = 2;
    this.lastDir.set(0, 0, -1);
    this.menuRig.root.visible = false;
    const mode = cfg.mode;
    this.limit = mode === "ffa" || mode === "team" || mode === "zone" ? 150 : 0;
    const d = cfg.difficulty;
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const bot = (i: number): BotSpec => ({ name: names[i % names.length], magic: ELEMS[(Math.random() * ELEMS.length) | 0] });

    const pb = cfg.player;
    const P = this.addMage(pb.name, pb.magic, pb.costume, 0, true, pb.maxHp, pb.atk, pb.speed, pb.cdr, d);
    P.off = pb.off && SKILL[pb.off.id] ? { def: SKILL[pb.off.id], mult: pb.off.mult } : null;
    P.defS = pb.def && SKILL[pb.def.id] ? { def: SKILL[pb.def.id], mult: pb.def.mult } : null;
    this.me = P;
    this.hasOff = !!P.off;
    this.hasDef = !!P.defS;
    this.maxOff = P.off ? P.off.def.cd : 1;
    this.maxDef = P.defS ? P.defS.def.cd : 1;
    this.costFire = P.magic ? P.magic.atk.cost : 5;
    this.aimMat.color.set(P.magic ? P.magic.color : "#ffffff");

    const addBot = (spec: BotSpec, team: number) => {
      const f = this.addMage(spec.name, spec.magic, "default", team, false, BOT_HP[d], BOT_ATK[d], 1, 0, d);
      if (d > 0) {
        const offs = Object.values(SKILL).filter((s) => s.kind === "off" && s.rarity <= d);
        const defs = Object.values(SKILL).filter((s) => s.kind === "def" && s.rarity <= d);
        f.off = { def: offs[(Math.random() * offs.length) | 0], mult: 1 };
        f.defS = { def: defs[(Math.random() * defs.length) | 0], mult: 1 };
      }
      return f;
    };
    const ally = (i: number) => cfg.allies[i] ?? bot(10 + i);

    if (mode === "ffa" || mode === "survival") {
      const n = mode === "ffa" ? 8 : 10;
      const extra = cfg.priv ? cfg.allies : [];
      for (let i = 1; i < n; i++) addBot(extra[i - 1] ?? bot(i), i);
      this.fighters.forEach((f, i) => {
        const [x, z] = spawnRing(n, i);
        f.spawn.set(x, 0, z);
      });
    } else if (mode === "team" || mode === "zone" || mode === "crystal") {
      addBot(ally(0), 0);
      addBot(ally(1), 0);
      if (mode !== "crystal") for (let i = 0; i < 3; i++) addBot(bot(i), 1);
      let a = 0;
      let b = 0;
      for (const f of this.fighters) {
        if (mode === "crystal") {
          const ang = (TAU * a++) / 3;
          f.spawn.set(Math.cos(ang) * 3.2, 0, Math.sin(ang) * 3.2);
        } else if (f.team === 0) f.spawn.set(-21, 0, (a++ - 1) * 3.2);
        else f.spawn.set(21, 0, (b++ - 1) * 3.2);
      }
      if (mode === "crystal") this.makeCrystal();
    } else if (mode === "duel") {
      const foe = addBot(cfg.foe ?? bot(0), 1);
      foe.maxHp = foe.hp = Math.round(foe.maxHp * 1.8);
      this.fighters[0].spawn.set(-8, 0, 0);
      this.fighters[1].spawn.set(8, 0, 0);
    } else {
      P.spawn.set(0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const ang = (TAU * i) / 3;
        const imp = this.addImp(Math.cos(ang) * 9, Math.sin(ang) * 9, i);
        imp.dummy = true;
      }
    }
    this.fighters.forEach((f, i) => {
      if (!f.imp) {
        f.pos.copy(f.spawn);
        this.unstick(f);
        f.spawn.copy(f.pos);
        f.yaw = Math.atan2(f.pos.x, f.pos.z);
        f.aim.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
      }
      f.pop = -i * 0.08;
      f.rig.root.scale.setScalar(0.01);
    });
    this.lastDir.copy(P.aim);
    this.ringMesh.visible = mode === "zone" || mode === "survival";
    this.syncHud();
    this.refreshInfo();
  }

  skipCountdown(): void {
    if (this.state !== "battle" || this.countdown <= 0) return;
    this.countdown = 0;
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.releaseInput();
  }

  toMenu(): void {
    this.clearMatch();
    this.state = "menu";
    this.view = "menu";
    this.paused = false;
    this.menuRig.root.visible = true;
    this.placeMenuRig();
  }

  useDash(): void {
    const f = this.me;
    if (!f || !this.canAct(f) || f.cdDash > 0) return;
    f.dashT = RULES.dashTime;
    f.cdDash = RULES.dashCooldown;
    sfx("dash");
  }
  useSig(): void {
    if (this.me && this.canAct(this.me)) this.doSig(this.me);
  }
  useOff(): void {
    if (this.me && this.canAct(this.me)) this.doSkill(this.me, true);
  }
  useDef(): void {
    if (this.me && this.canAct(this.me)) this.doSkill(this.me, false);
  }

  /** Screen positions (CSS px) of living opponents, for edge arrows. */
  projectEnemies(out: number[]): number {
    let n = 0;
    const me = this.me;
    if (!me) return 0;
    for (const f of this.fighters) {
      if (!f.alive || f.team === me.team || n >= 12) continue;
      const v = this.tA.copy(f.pos);
      v.y = 1;
      v.project(this.camera);
      out[n * 2] = (v.x * 0.5 + 0.5) * this.width;
      out[n * 2 + 1] = (-v.y * 0.5 + 0.5) * this.height;
      n++;
    }
    return n;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m.dispose();
    });
    this.map.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ------------------------------------------------------------------
  // Construction
  // ------------------------------------------------------------------

  private loadMap(id: MapId): void {
    if (this.map) {
      this.world.remove(this.map.group);
      this.map.dispose();
    }
    this.map = buildMap(id);
    this.world.add(this.map.group);
    const T = this.map.theme;
    this.sun.color.setHex(T.sun);
    this.sun.intensity = T.sunI;
    this.hemi.color.setHex(T.hemiSky);
    this.hemi.groundColor.setHex(T.hemiGround);
    this.hemi.intensity = T.hemiI;
    this.host.style.background = T.sky;
  }

  private buildMarkers(): void {
    const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.98, 48), mat);
    ring.rotation.x = -Math.PI / 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.46);
    shape.lineTo(0.34, 0);
    shape.lineTo(-0.34, 0);
    shape.closePath();
    const tip = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -1.3;
    this.aim.add(ring, tip);
    this.aim.position.y = 0.05;
    this.aim.visible = false;
    this.world.add(this.aim);
    this.aimMat = mat;
    // Zone / safe-area ring
    this.ringMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), this.ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.07;
    this.ringMesh.visible = false;
    this.world.add(this.ringMesh);
  }

  private barMat(color: string): THREE.MeshBasicMaterial {
    let m = this.barMats[color];
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false });
      this.barMats[color] = m;
    }
    return m;
  }

  private makeBar(color: string, w = 1.5): { bar: THREE.Group; fill: THREE.Mesh } {
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(this.planeGeo, this.barBg);
    bg.scale.set(w + 0.16, 0.26, 1);
    bg.renderOrder = 10;
    const fill = new THREE.Mesh(this.planeLeftGeo, this.barMat(color));
    fill.position.set(-w / 2, 0, 0.01);
    fill.scale.set(w, 0.14, 1);
    fill.renderOrder = 11;
    fill.userData.w = w;
    bar.add(bg, fill);
    bar.quaternion.copy(this.camera.quaternion);
    this.scene.add(bar);
    return { bar, fill };
  }

  private makePlate(text: string, color: string): THREE.Sprite {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.font = "700 34px Tajawal, 'Segoe UI', Tahoma, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 8;
    g.lineJoin = "round";
    g.strokeStyle = "#1d1a30";
    g.strokeText(text, 128, 34);
    g.fillStyle = color;
    g.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(2.8, 0.7, 1);
    sp.renderOrder = 12;
    this.scene.add(sp);
    return sp;
  }

  private newFighter(rig: Rig, name: string, team: number, player: boolean, imp: boolean, hp: number): Fighter {
    const color = player ? SELF : team === 0 && this.mode !== "ffa" && this.mode !== "survival" ? ALLY : FOE;
    const { bar, fill } = this.makeBar(color, imp ? 1.2 : 1.5);
    const f: Fighter = {
      id: this.nextId++, team, player, imp, dummy: false, name, rig, magic: null, spell: null,
      pos: rig.root.position, spawn: new THREE.Vector3(), aim: new THREE.Vector3(0, 0, -1), yaw: 0,
      hp, maxHp: hp, mana: RULES.manaMax, alive: true, respawnT: 0, invuln: 0, atk: 1, speedK: 1, cdr: 0,
      cdFire: 0, cdSig: 0, cdDash: 0, cdOff: 0, cdDef: 0, dashT: 0, off: null, defS: null,
      burn: 0, burnDps: 0, poison: 0, poisonDps: 0, dotBy: null, slow: 0, slowK: 0, stun: 0, shield: 0, shieldT: 0,
      fortify: 0, haste: 0, reflect: 0, thorns: 0, regen: 0, regenRate: 0, flash: 0, pop: 0,
      kills: 0, deaths: 0, dmg: 0, casts: 0, skills: 0, mvx: 0, mvz: 0, think: Math.random() * 0.3, target: null,
      strafe: Math.random() < 0.5 ? 1 : -1, err: 0, rate: 1, atkCd: 0, bar, fill,
      plate: imp ? null : this.makePlate(name, color),
    };
    this.world.add(rig.root);
    this.fighters.push(f);
    return f;
  }

  private addMage(name: string, magicKey: string, costume: CostumeId, team: number, player: boolean, hp: number, atk: number, speed: number, cdr: number, diff: number): Fighter {
    const magic = magicOf(magicKey);
    const rig = makeRig(lookFor(magic.elems, costume), !player);
    const f = this.newFighter(rig, name, team, player, false, hp);
    f.magic = magic;
    f.spell = spellFor(magic.elems);
    f.atk = atk;
    f.speedK = speed;
    f.cdr = cdr;
    f.err = BOT_ERR[diff];
    f.rate = BOT_RATE[diff];
    return f;
  }

  private addImp(x: number, z: number, i: number, hp: number = RULES.impHp): Fighter {
    const rig = makeRig(ENEMY_LOOKS[i % ENEMY_LOOKS.length], true);
    const f = this.newFighter(rig, "", 1, false, true, hp);
    f.pos.set(x, 0, z);
    f.yaw = Math.atan2(x, z);
    f.pop = 0;
    f.rig.root.scale.setScalar(0.01);
    return f;
  }

  private makeCrystal(): void {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: "#8fe0ff", emissive: "#5fb6ff", emissiveIntensity: 0.7, roughness: 0.25, flatShading: true });
    const big = new THREE.Mesh(new THREE.OctahedronGeometry(1), mat);
    big.scale.set(0.9, 2.2, 0.9);
    big.position.y = 2.2;
    big.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.5, 8), new THREE.MeshStandardMaterial({ color: "#6f647a", roughness: 1, flatShading: true }));
    base.position.y = 0.25;
    base.castShadow = true;
    g.add(big, base);
    const { bar, fill } = this.makeBar("#8fe0ff", 3);
    bar.position.set(0, 5.2, 0);
    g.userData.bar = bar;
    g.userData.fill = fill;
    g.userData.big = big;
    this.world.add(g);
    this.crystal = g;
    this.crystalHp = this.crystalMax;
  }

  private placeMenuRig(): void {
    const r = this.menuRig;
    r.root.position.copy(SHOW);
    r.root.rotation.set(0, SHOW_YAW, 0);
    r.stride = 0;
    r.dash = 0;
    r.mood = "idle";
    this.popT = 0;
    this.showT = 2.5;
  }

  private removeFighter(f: Fighter): void {
    this.world.remove(f.rig.root);
    f.rig.lit.dispose();
    this.scene.remove(f.bar);
    if (f.plate) {
      this.scene.remove(f.plate);
      f.plate.material.map?.dispose();
      f.plate.material.dispose();
    }
  }

  private releaseInput(): void {
    this.keys.clear();
    this.fireHeld = false;
    this.moveInput.x = 0;
    this.moveInput.y = 0;
  }

  private clearMatch(): void {
    for (const f of this.fighters) this.removeFighter(f);
    this.fighters.length = 0;
    for (let i = this.shots.length - 1; i >= 0; i--) this.removeShot(i);
    this.zones.length = 0;
    this.fx.clear();
    if (this.crystal) {
      this.scene.remove(this.crystal.userData.bar as THREE.Object3D);
      this.world.remove(this.crystal);
      this.crystal = null;
    }
    this.me = null;
    this.aim.visible = false;
    this.ringMesh.visible = false;
    this.releaseInput();
    this.damagePulse = 0;
    this.shake = 0;
  }

  // ------------------------------------------------------------------
  // Combat primitives
  // ------------------------------------------------------------------

  private canAct(f: Fighter): boolean {
    return this.state === "battle" && !this.paused && this.countdown <= 0 && f.alive && f.stun <= 0;
  }

  private nearestEnemy(f: Fighter, range: number, skip?: Set<number>): Fighter | null {
    let best: Fighter | null = null;
    let bd = range * range;
    for (const o of this.fighters) {
      if (!o.alive || o.team === f.team || o === f || (skip && skip.has(o.id))) continue;
      const d = (o.pos.x - f.pos.x) ** 2 + (o.pos.z - f.pos.z) ** 2;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  private heal(f: Fighter, v: number): void {
    if (f.alive) f.hp = Math.min(f.maxHp, f.hp + v);
  }

  private applyFx(t: Fighter, fx: Effects, by: Fighter | null): void {
    if (fx.burn) {
      t.burn = 3;
      t.burnDps = Math.max(t.burnDps, fx.burn);
      t.dotBy = by;
    }
    if (fx.poison) {
      t.poison = 4;
      t.poisonDps = Math.max(t.poisonDps, fx.poison);
      t.dotBy = by;
    }
    if (fx.slow) {
      t.slow = 2.5;
      t.slowK = Math.max(t.slowK, fx.slow);
    }
    if (fx.stun) t.stun = Math.max(t.stun, fx.stun);
  }

  private hurt(t: Fighter, amount: number, by: Fighter | null, fx?: Effects): number {
    if (!t.alive || t.invuln > 0 || amount <= 0) return 0;
    if (t.fortify > 0) amount *= 0.55;
    if (t.shield > 0) {
      const a = Math.min(t.shield, amount);
      t.shield -= a;
      amount -= a;
    }
    t.flash = 0.14;
    if (amount > 0) {
      t.hp -= amount;
      if (amount >= 4) {
        t.rig.hurt = 1;
        t.rig.squash = 0.6;
      }
      if (by) {
        by.dmg += amount;
        if (fx?.leech) this.heal(by, amount * fx.leech);
        if (by !== t && by.alive) {
          if (t.reflect > 0) by.hp = Math.max(1, by.hp - amount * 0.4);
          if (t.thorns > 0) this.applyFx(by, { poison: 6 }, t);
        }
      }
      if (t.player) {
        this.damagePulse = 1;
        this.shake = Math.min(1, this.shake + 0.6);
      }
    }
    if (fx) this.applyFx(t, fx, by);
    if (t.hp <= 0) this.kill(t, by);
    return amount;
  }

  private kill(v: Fighter, by: Fighter | null): void {
    v.alive = false;
    v.hp = 0;
    v.deaths++;
    v.rig.root.visible = false;
    v.bar.visible = false;
    if (v.plate) v.plate.visible = false;
    v.burn = v.poison = v.slow = v.stun = v.shield = 0;
    this.tA.copy(v.pos).y = 0.9;
    const col = v.imp ? "#e64b69" : v.magic ? v.magic.color : "#ffffff";
    this.fx.burst("dot", this.tA, col, 14, 4.2, 0.2, 0.55);
    this.fx.burst("dot", this.tA, "#fff4e6", 8, 3, 0.14, 0.45, -2);
    this.fx.ring(v.pos, col, 0.3, 1.8, 0.4);
    if (by && by !== v) {
      by.kills++;
      if (this.mode === "team") this.scores[by.team === 0 ? 0 : 1]++;
      if (by.player) sfx("ko");
    }
    if (v.player) sfx("lose");
    const m = this.mode;
    if (v.imp) return;
    if (m === "ffa" || m === "team" || m === "zone" || m === "crystal") v.respawnT = m === "crystal" ? 4 : RULES.respawn;
  }

  private respawn(f: Fighter): void {
    f.alive = true;
    f.hp = f.maxHp;
    f.mana = RULES.manaMax;
    f.invuln = 1.5;
    f.pos.copy(f.spawn);
    f.rig.root.visible = true;
    f.bar.visible = true;
    if (f.plate) f.plate.visible = true;
    f.pop = 0;
    f.rig.root.scale.setScalar(0.01);
    this.fx.ring(f.pos, "#ffffff", 0.2, 1.4, 0.4);
  }

  private shoot(f: Fighter, dir: THREE.Vector3, dmg: number, speed: number, radius: number, fx: Effects, style: SpellStyle, life = RULES.shotRange): void {
    const vis = makeShot(style, radius);
    vis.obj.position.copy(f.pos).addScaledVector(dir, 0.8);
    vis.obj.position.y = 0.9;
    vis.obj.rotation.y = Math.atan2(-dir.x, -dir.z);
    this.world.add(vis.obj);
    this.shots.push({ vis, style, dir: dir.clone(), speed, dmg, owner: f, fx, life, trail: 0, hit: new Set() });
  }

  private removeShot(i: number): void {
    const s = this.shots[i];
    this.world.remove(s.vis.obj);
    for (const m of s.vis.mats) m.dispose();
    this.shots.splice(i, 1);
  }

  /** Basic attack with the fighter's own magic. */
  private fire(f: Fighter, dir: THREE.Vector3): void {
    const m = f.magic;
    if (!m || !f.spell || f.cdFire > 0 || f.mana < m.atk.cost) return;
    f.mana -= m.atk.cost;
    f.cdFire = m.atk.cd * (1 - f.cdr) / (f.player ? 1 : f.rate);
    f.aim.copy(dir);
    this.shoot(f, dir, m.atk.dmg * f.atk, m.atk.speed, m.atk.radius, m.atk.fx, f.spell);
    f.rig.cast = 1;
    f.casts++;
    castFlash(this.fx, f.spell, this.tA.copy(f.pos).addScaledVector(dir, 0.8).setY(0.9));
    if (f.player) sfx("cast");
  }

  private aoe(f: Fighter, x: number, z: number, r: number, dmg: number, fx: Effects, push = 0): number {
    let total = 0;
    for (const o of this.fighters) {
      if (!o.alive || o.team === f.team) continue;
      const dx = o.pos.x - x;
      const dz = o.pos.z - z;
      const d = Math.hypot(dx, dz);
      if (d > r) continue;
      total += this.hurt(o, dmg, f, fx);
      if (push > 0 && d > 0.01 && o.alive) {
        o.pos.x += (dx / d) * push;
        o.pos.z += (dz / d) * push;
      }
    }
    return total;
  }

  /** The magic's signature skill. */
  private doSig(f: Fighter): void {
    const m = f.magic;
    if (!m || !f.spell || f.cdSig > 0 || f.mana < RULES.sigCost) return;
    f.mana -= RULES.sigCost;
    f.cdSig = RULES.sigCooldown * (1 - f.cdr);
    f.rig.skill = 1;
    f.skills++;
    const P = RULES.sigDamage * f.atk;
    const kind: SigKind = m.sig;
    const st = f.spell;
    if (f.player) sfx("skill");
    skillBurst(this.fx, st, f.pos, kind === "heal");
    switch (kind) {
      case "volley":
        for (let i = 0; i < 5; i++) {
          const dir = this.tC.copy(f.aim).applyAxisAngle(UP, (i - 2) * 0.22);
          this.shoot(f, dir, P, m.atk.speed, 0.35, m.atk.fx, st);
        }
        break;
      case "nova":
        this.aoe(f, f.pos.x, f.pos.z, 4.6, P * 0.85, { ...m.atk.fx, stun: 1.2, slow: 0.5 });
        break;
      case "storm": {
        const seen = new Set<number>();
        for (let i = 0; i < 4; i++) {
          const t = this.nearestEnemy(f, 9.5, seen);
          if (!t) break;
          seen.add(t.id);
          this.strikeFx(t.pos.x, t.pos.z, st.core);
          this.hurt(t, P, f, { stun: 0.3 });
        }
        break;
      }
      case "drain": {
        const dealt = this.aoe(f, f.pos.x, f.pos.z, 5, P * 0.75, m.atk.fx);
        this.heal(f, dealt * 0.5);
        break;
      }
      case "quake":
        this.aoe(f, f.pos.x, f.pos.z, 4.2, P * 0.8, { stun: 1 });
        f.fortify = 3;
        break;
      case "gust":
        this.aoe(f, f.pos.x, f.pos.z, 6, P * 0.5, {}, 4.5);
        f.haste = 3;
        break;
      case "heal":
        this.heal(f, RULES.sigHeal);
        break;
      case "wave":
        for (let i = 0; i < 3; i++) {
          const dir = this.tC.copy(f.aim).applyAxisAngle(UP, (i - 1) * 0.16);
          this.shoot(f, dir, P * 0.9, 13, 0.42, { pierce: true, knock: 2.5 }, st);
        }
        break;
    }
  }

  private strikeFx(x: number, z: number, color: string): void {
    for (let i = 0; i < 3; i++) {
      this.tA.set(x + (Math.random() - 0.5) * 0.3, i * 0.9, z);
      this.fx.spawn("beam", this.tA, null, color, 0.08, 0.2, 0, 1, (Math.random() - 0.5) * 0.8);
    }
    this.tA.set(x, 0, z);
    this.fx.ring(this.tA, color, 0.2, 1.2, 0.25);
  }

  /** Equipped offensive / defensive skill. */
  private doSkill(f: Fighter, offensive: boolean): void {
    const slot = offensive ? f.off : f.defS;
    if (!slot) return;
    const d = slot.def;
    if ((offensive ? f.cdOff : f.cdDef) > 0 || f.mana < d.cost) return;
    f.mana -= d.cost;
    if (offensive) f.cdOff = d.cd * (1 - f.cdr);
    else f.cdDef = d.cd * (1 - f.cdr);
    f.rig.skill = 1;
    f.skills++;
    if (f.player) sfx("skill");
    const P = d.power * slot.mult * (offensive ? f.atk : 1);
    const p = f.pos;
    this.fx.ring(p, d.color, 0.3, 1.8, 0.4);
    if (!offensive) {
      const k = d.variant === "stone" ? 1.25 : 1;
      const dur = d.variant === "tide" ? 1.5 : 1;
      this.tA.copy(p).y = 1;
      this.fx.burst("dot", this.tA, d.color, 12, 2.6, 0.13, 0.6, 2);
      switch (d.arch) {
        case "shield":
          f.shield = P * k;
          f.shieldT = 5 * dur;
          break;
        case "heal":
          this.heal(f, P * k);
          break;
        case "fortify":
          f.fortify = P * k * dur;
          break;
        case "haste":
          f.haste = P * k * dur;
          break;
        case "reflect":
          f.reflect = P * k * dur;
          break;
        case "regen":
          f.regen = 5 * dur;
          f.regenRate = P * k;
          f.burn = f.poison = f.slow = f.stun = 0;
          break;
      }
      if (d.variant === "light") this.heal(f, 12);
      if (d.variant === "wind") f.haste = Math.max(f.haste, 2);
      if (d.variant === "thorn") f.thorns = 5;
      if (d.variant === "tide") f.burn = f.poison = f.slow = 0;
      return;
    }
    const style: SpellStyle = { kind: VAR_KIND[d.variant as OffVar], core: "#ffffff", shell: d.color, trail: d.color, spark: "#ffffff" };
    switch (d.arch) {
      case "volley":
        for (let i = 0; i < 3; i++) {
          const dir = this.tC.copy(f.aim).applyAxisAngle(UP, (i - 1) * 0.2);
          this.shoot(f, dir, P, 13, 0.3, d.fx, style);
        }
        break;
      case "nova":
        this.aoe(f, p.x, p.z, 4, P, d.fx);
        this.fx.ring(p, d.color, 0.4, 4, 0.45);
        break;
      case "lance":
        this.shoot(f, f.aim, P, 22, 0.32, { ...d.fx, pierce: true }, style);
        break;
      case "strike": {
        const nx = clamp(p.x + f.aim.x * 4.5, -RULES.arenaX, RULES.arenaX);
        const nz = clamp(p.z + f.aim.z * 4.5, -RULES.arenaZ, RULES.arenaZ);
        p.set(nx, 0, nz);
        this.unstick(f);
        f.rig.dashK = 1;
        this.aoe(f, p.x, p.z, 2.4, P, d.fx);
        this.fx.ring(p, d.color, 0.3, 2.4, 0.35);
        break;
      }
      case "cloud":
        this.zones.push({ x: p.x + f.aim.x * 5, z: p.z + f.aim.z * 5, r: 3, t: 4, delay: 0, tick: 0, dmg: P, owner: f, fx: d.fx, color: d.color, blast: false });
        break;
      case "meteor": {
        const t = this.nearestEnemy(f, 10);
        const x = t ? t.pos.x : p.x + f.aim.x * 6;
        const z = t ? t.pos.z : p.z + f.aim.z * 6;
        this.zones.push({ x, z, r: 3.2, t: 0.1, delay: 0.8, tick: 0, dmg: P, owner: f, fx: d.fx, color: d.color, blast: true });
        this.tA.set(x, 0, z);
        this.fx.ring(this.tA, d.color, 3.2, 0.4, 0.8);
        break;
      }
    }
  }

  private unstick(f: Fighter): void {
    const p = f.pos;
    for (const c of this.map.colliders) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const min = c.r + 0.45;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.001;
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    if (this.crystal) {
      const d = Math.hypot(p.x, p.z);
      if (d < 1.9) {
        const k = 1.9 / (d || 0.001);
        p.x = (p.x || 0.01) * k;
        p.z *= k;
      }
    }
    p.x = clamp(p.x, -RULES.arenaX, RULES.arenaX);
    p.z = clamp(p.z, -RULES.arenaZ, RULES.arenaZ);
  }

  // ------------------------------------------------------------------
  // Control and AI
  // ------------------------------------------------------------------

  private controlPlayer(f: Fighter): void {
    let mx = this.moveInput.x;
    let my = this.moveInput.y;
    const kx = (this.keys.has("right") ? 1 : 0) - (this.keys.has("left") ? 1 : 0);
    const ky = (this.keys.has("down") ? 1 : 0) - (this.keys.has("up") ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const l = Math.hypot(kx, ky);
      mx = kx / l;
      my = ky / l;
    }
    f.mvx = mx;
    f.mvz = my;
    if (Math.hypot(mx, my) > 0.1) {
      this.lastDir.set(mx, 0, my).normalize();
      f.aim.copy(this.lastDir);
    }
    if (this.fireHeld || this.keys.has("fire")) {
      // Shots follow the facing direction; aim assist turns to a close opponent.
      const t = this.settings.aimAssist ? this.nearestEnemy(f, 11) : null;
      const dir = t ? this.tB.set(t.pos.x - f.pos.x, 0, t.pos.z - f.pos.z).normalize() : this.tB.copy(this.lastDir);
      if (f.stun <= 0) this.fire(f, dir);
    } else if (f.cdFire <= 0) {
      f.aim.copy(this.lastDir);
    }
  }

  private thinkBot(f: Fighter, dt: number): void {
    f.think -= dt;
    const mode = this.mode;
    if (f.think <= 0) {
      f.think = 0.22 + Math.random() * 0.18;
      f.target = this.nearestEnemy(f, 60);
      if (Math.random() < 0.15) f.strafe = -f.strafe;
      const t = f.target;
      let gx = 0;
      let gz = 0;
      let go = false;
      if (mode === "zone" && Math.hypot(f.pos.x, f.pos.z) > 3.2) {
        go = true;
      } else if (mode === "survival" && Math.hypot(f.pos.x, f.pos.z) > this.safeR * 0.8) {
        go = true;
      } else if (mode === "crystal" && (!t || Math.hypot(f.pos.x, f.pos.z) > 9)) {
        gx = Math.sign(f.spawn.x) * 3;
        gz = Math.sign(f.spawn.z) * 3;
        go = true;
      }
      if (go && (!t || Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) > 5)) {
        const dx = gx - f.pos.x;
        const dz = gz - f.pos.z;
        const l = Math.hypot(dx, dz) || 1;
        f.mvx = dx / l;
        f.mvz = dz / l;
      } else if (t) {
        const dx = t.pos.x - f.pos.x;
        const dz = t.pos.z - f.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const nx = dx / dist;
        const nz = dz / dist;
        const want = t.imp ? 5 : 6.5;
        let fwd = dist > want + 1.5 ? 1 : dist < want - 2.5 ? -1 : 0;
        if (f.hp < f.maxHp * 0.3 && !t.imp) fwd = -1;
        f.mvx = nx * fwd - nz * f.strafe * 0.7;
        f.mvz = nz * fwd + nx * f.strafe * 0.7;
        const l = Math.hypot(f.mvx, f.mvz) || 1;
        f.mvx /= l;
        f.mvz /= l;
        // skills
        if (dist < 8 && Math.random() < 0.35) this.doSig(f);
        if (dist < 9 && Math.random() < 0.25) this.doSkill(f, true);
        if (f.hp < f.maxHp * 0.55 && Math.random() < 0.5) this.doSkill(f, false);
        if (f.hp < f.maxHp * 0.4 && f.cdDash <= 0 && Math.random() < 0.3) {
          f.dashT = RULES.dashTime;
          f.cdDash = RULES.dashCooldown;
        }
      } else {
        f.mvx = f.mvz = 0;
      }
    }
    const t = f.target;
    if (t && t.alive && f.stun <= 0) {
      const dx = t.pos.x - f.pos.x;
      const dz = t.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 13 && f.cdFire <= 0) {
        const dir = this.tB.set(dx, 0, dz).normalize().applyAxisAngle(UP, (Math.random() - 0.5) * 2 * f.err);
        this.fire(f, dir);
      } else if (dist < 13) {
        f.aim.set(dx / (dist || 1), 0, dz / (dist || 1));
      } else if (Math.hypot(f.mvx, f.mvz) > 0.1) f.aim.set(f.mvx, 0, f.mvz).normalize();
    } else if (Math.hypot(f.mvx, f.mvz) > 0.1) f.aim.set(f.mvx, 0, f.mvz).normalize();
  }

  private thinkImp(f: Fighter, dt: number): void {
    f.atkCd = Math.max(0, f.atkCd - dt);
    f.mvx = f.mvz = 0;
    if (f.dummy) return;
    const t = this.nearestEnemy(f, this.crystal ? 3.2 : 80);
    const tx = t ? t.pos.x : 0;
    const tz = t ? t.pos.z : 0;
    const dx = tx - f.pos.x;
    const dz = tz - f.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    f.aim.set(dx / dist, 0, dz / dist);
    const reach = t ? RULES.impReach : 2.1;
    if (dist > reach) {
      f.mvx = dx / dist;
      f.mvz = dz / dist;
    } else if (f.atkCd <= 0 && f.stun <= 0) {
      f.atkCd = RULES.impCooldown;
      f.rig.attack = 1;
      if (t) this.hurt(t, RULES.impDamage, f);
      else if (this.crystal) {
        this.crystalHp = Math.max(0, this.crystalHp - RULES.impDamage);
        this.tA.set(0, 1.6, 0);
        this.fx.burst("shard", this.tA, "#8fe0ff", 4, 3, 0.14, 0.35);
      }
    }
  }

  // ------------------------------------------------------------------
  // Simulation step
  // ------------------------------------------------------------------

  private step(dt: number): void {
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 0) this.aim.visible = true;
      return;
    }
    this.matchTime += dt;
    const me = this.me!;
    const mode = this.mode;

    for (const f of this.fighters) {
      if (!f.alive) {
        if (f.respawnT > 0) {
          f.respawnT -= dt;
          if (f.respawnT <= 0) this.respawn(f);
        }
        continue;
      }
      // timers and statuses
      f.cdFire = Math.max(0, f.cdFire - dt);
      f.cdSig = Math.max(0, f.cdSig - dt);
      f.cdDash = Math.max(0, f.cdDash - dt);
      f.cdOff = Math.max(0, f.cdOff - dt);
      f.cdDef = Math.max(0, f.cdDef - dt);
      f.invuln = Math.max(0, f.invuln - dt);
      f.mana = Math.min(RULES.manaMax, f.mana + RULES.manaRegen * dt);
      if (f.burn > 0) {
        f.burn -= dt;
        this.dot(f, f.burnDps * dt);
        if (f.burn <= 0) f.burnDps = 0;
      }
      if (f.alive && f.poison > 0) {
        f.poison -= dt;
        this.dot(f, f.poisonDps * dt);
        if (f.poison <= 0) f.poisonDps = 0;
      }
      if (!f.alive) continue;
      if (f.slow > 0 && (f.slow -= dt) <= 0) f.slowK = 0;
      f.stun = Math.max(0, f.stun - dt);
      if (f.shieldT > 0 && (f.shieldT -= dt) <= 0) f.shield = 0;
      f.fortify = Math.max(0, f.fortify - dt);
      f.haste = Math.max(0, f.haste - dt);
      f.reflect = Math.max(0, f.reflect - dt);
      f.thorns = Math.max(0, f.thorns - dt);
      if (f.regen > 0) {
        f.regen -= dt;
        this.heal(f, f.regenRate * dt);
      }

      if (f.player) this.controlPlayer(f);
      else if (f.imp) this.thinkImp(f, dt);
      else this.thinkBot(f, dt);

      // movement
      let speed = (f.imp ? RULES.impSpeed + this.wave * 0.12 : RULES.moveSpeed) * f.speedK;
      if (f.haste > 0) speed *= 1.45;
      if (f.slow > 0) speed *= 1 - f.slowK;
      let dx = f.mvx;
      let dz = f.mvz;
      if (f.dashT > 0) {
        f.dashT -= dt;
        dx = f.aim.x;
        dz = f.aim.z;
        speed = RULES.dashSpeed;
        if (Math.random() < 0.7 && f.spell) {
          this.tA.set(f.pos.x, 0.5 + Math.random() * 0.9, f.pos.z);
          this.fx.spawn("dot", this.tA, null, f.spell.shell, 0.3, 0.3);
        }
      }
      if (f.stun > 0) speed = 0;
      f.pos.x += dx * speed * dt;
      f.pos.z += dz * speed * dt;
      this.unstick(f);
      f.rig.stride = speed > 0 ? Math.min(1, Math.hypot(dx, dz)) : 0;
      f.rig.dash = f.dashT > 0 ? 1 : 0;
      f.yaw = Math.atan2(-f.aim.x, -f.aim.z);

      if (mode === "survival" && Math.hypot(f.pos.x, f.pos.z) > this.safeR) this.hurt(f, 9 * dt, null);
    }

    // keep bodies apart (cosmetic)
    for (let i = 0; i < this.fighters.length; i++) {
      const a = this.fighters[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.fighters.length; j++) {
        const b = this.fighters[j];
        if (!b.alive) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.95 && d > 0.0001) {
          const push = ((0.95 - d) / d) * 0.5 * Math.min(1, dt * 10);
          a.pos.x -= dx * push;
          a.pos.z -= dz * push;
          b.pos.x += dx * push;
          b.pos.z += dz * push;
        }
      }
    }

    this.stepShots(dt);
    this.stepZones(dt);
    this.stepMode(dt, me);
  }

  private dot(f: Fighter, amount: number): void {
    if (f.invuln > 0) return;
    f.hp -= amount;
    if (f.dotBy) f.dotBy.dmg += amount;
    if (f.hp <= 0) this.kill(f, f.dotBy);
  }

  private stepShots(dt: number): void {
    const hit2 = RULES.shotHitRadius * RULES.shotHitRadius;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const sp = s.vis.obj.position;
      const move = s.speed * dt;
      sp.addScaledVector(s.dir, move);
      s.life -= move;
      let remove = s.life <= 0 || Math.abs(sp.x) > ARENA_W / 2 + 3 || Math.abs(sp.z) > ARENA_D / 2 + 3;
      if (!remove) {
        for (const c of this.map.colliders) {
          const dx = sp.x - c.x;
          const dz = sp.z - c.z;
          if (dx * dx + dz * dz < (c.r + 0.1) * (c.r + 0.1)) {
            remove = true;
            shotImpact(this.fx, s.style, sp);
            break;
          }
        }
      }
      if (!remove) {
        for (const o of this.fighters) {
          if (!o.alive || o.team === s.owner.team || s.hit.has(o.id)) continue;
          const dx = sp.x - o.pos.x;
          const dz = sp.z - o.pos.z;
          if (dx * dx + dz * dz >= hit2) continue;
          s.hit.add(o.id);
          this.hurt(o, s.dmg, s.owner, s.fx);
          shotImpact(this.fx, s.style, sp);
          if (s.owner.player) sfx("hit");
          if (s.fx.knock && o.alive) {
            o.pos.x += s.dir.x * s.fx.knock;
            o.pos.z += s.dir.z * s.fx.knock;
          }
          if (s.fx.splash) this.splash(s, o);
          if (s.fx.chain) {
            const next = this.nearestFrom(o, s.owner.team, 5, s.hit);
            if (next) {
              s.hit.add(next.id);
              this.strikeFx(next.pos.x, next.pos.z, s.style.shell);
              this.hurt(next, s.dmg * 0.6, s.owner);
            }
          }
          if (!s.fx.pierce) {
            remove = true;
            break;
          }
        }
      }
      if (remove) this.removeShot(i);
      else {
        updateShot(s.vis, s.style, dt, this.time);
        s.trail -= dt;
        if (s.trail <= 0) {
          s.trail = 0.04;
          shotTrail(this.fx, s.style, sp, s.vis.r);
        }
      }
    }
  }

  private splash(s: Shot, hit: Fighter): void {
    for (const o of this.fighters) {
      if (!o.alive || o === hit || o.team === s.owner.team) continue;
      if (Math.hypot(o.pos.x - hit.pos.x, o.pos.z - hit.pos.z) < (s.fx.splash ?? 0)) this.hurt(o, s.dmg * 0.5, s.owner);
    }
  }

  private nearestFrom(from: Fighter, team: number, range: number, skip: Set<number>): Fighter | null {
    let best: Fighter | null = null;
    let bd = range;
    for (const o of this.fighters) {
      if (!o.alive || o.team === team || skip.has(o.id)) continue;
      const d = Math.hypot(o.pos.x - from.pos.x, o.pos.z - from.pos.z);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  private stepZones(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (z.delay > 0) {
        z.delay -= dt;
        if (z.delay > 0) continue;
      }
      if (z.blast) {
        this.aoe(z.owner, z.x, z.z, z.r, z.dmg, z.fx);
        this.tA.set(z.x, 0.3, z.z);
        this.fx.burst("dot", this.tA, z.color, 18, 6, 0.3, 0.6, -3);
        this.fx.ring(this.tA, z.color, 0.4, z.r, 0.4);
        this.shake = Math.min(1, this.shake + 0.4);
        this.zones.splice(i, 1);
        continue;
      }
      z.t -= dt;
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.5;
        this.aoe(z.owner, z.x, z.z, z.r, z.dmg, z.fx);
        this.tA.set(z.x, 0, z.z);
        this.fx.ring(this.tA, z.color, z.r * 0.6, z.r, 0.5);
        for (let k = 0; k < 6; k++) {
          const a = Math.random() * TAU;
          const r = Math.random() * z.r;
          this.tA.set(z.x + Math.cos(a) * r, 0.2, z.z + Math.sin(a) * r);
          this.fx.spawn("dot", this.tA, this.tB.set(0, 1.2, 0), z.color, 0.22, 0.7);
        }
      }
      if (z.t <= 0) this.zones.splice(i, 1);
    }
  }

  private stepMode(dt: number, me: Fighter): void {
    const mode = this.mode;
    const mages = this.fighters.filter((f) => !f.imp);
    this.timeLeft = this.limit > 0 ? Math.max(0, this.limit - this.matchTime) : 0;

    if (mode === "ffa") {
      const top = mages.reduce((a, b) => (b.kills > a.kills ? b : a));
      if (top.kills >= 8 || this.timeLeft <= 0) {
        const place = 1 + mages.filter((f) => f.kills > me.kills).length;
        this.finish(place === 1, place);
      }
    } else if (mode === "team") {
      if (this.scores[0] >= 12 || this.scores[1] >= 12 || this.timeLeft <= 0) this.finish(this.scores[0] > this.scores[1], this.scores[0] > this.scores[1] ? 1 : 2);
    } else if (mode === "zone") {
      let a = 0;
      let b = 0;
      for (const f of mages) {
        if (f.alive && Math.hypot(f.pos.x, f.pos.z) < 4.5) f.team === 0 ? a++ : b++;
      }
      this.zoneOwner = a > b ? 0 : b > a ? 1 : -1;
      if (this.zoneOwner >= 0) this.zonePts[this.zoneOwner] += 4 * dt;
      this.ringMesh.scale.setScalar(4.5);
      this.ringMat.color.set(this.zoneOwner === 0 ? ALLY : this.zoneOwner === 1 ? FOE : "#ffffff");
      if (this.zonePts[0] >= 100 || this.zonePts[1] >= 100 || this.timeLeft <= 0) {
        const won = this.zonePts[0] > this.zonePts[1];
        this.finish(won, won ? 1 : 2);
      }
    } else if (mode === "survival") {
      this.safeR = this.matchTime < 8 ? 36 : Math.max(5, 36 - (this.matchTime - 8) * 0.34);
      this.ringMesh.scale.setScalar(this.safeR);
      this.ringMat.color.set(FOE);
      const left = mages.filter((f) => f.alive).length;
      if (!me.alive) this.finish(false, left + 1);
      else if (left <= 1) this.finish(true, 1);
    } else if (mode === "duel") {
      if (!me.alive) this.finish(false, 2);
      else if (mages.every((f) => f === me || !f.alive)) this.finish(true, 1);
    } else if (mode === "training") {
      if (this.fighters.every((f) => !f.imp || !f.alive)) this.finish(true, 1);
    } else if (mode === "crystal") {
      const c = this.crystal!;
      const fill = c.userData.fill as THREE.Mesh;
      fill.scale.x = 3 * Math.max(0.001, this.crystalHp / this.crystalMax);
      (c.userData.big as THREE.Mesh).rotation.y += dt * 0.6;
      const impsLeft = this.fighters.filter((f) => f.imp && f.alive).length;
      if (this.crystalHp <= 0) this.finish(false, 2);
      else if (impsLeft === 0) {
        if (this.wave >= 5) this.finish(true, 1);
        else {
          this.waveT -= dt;
          if (this.waveT <= 0) {
            this.wave++;
            this.waveT = 3;
            const n = 4 + this.wave * 2;
            for (let i = 0; i < n; i++) {
              const a = (TAU * i) / n + this.wave;
              const imp = this.addImp(Math.cos(a) * 24, Math.sin(a) * 17, i, RULES.impHp + this.wave * 8);
              imp.pop = -i * 0.1;
            }
            // dead imps from earlier waves can be dropped
            this.fighters = this.fighters.filter((f) => {
              if (f.imp && !f.alive) {
                this.removeFighter(f);
                return false;
              }
              return true;
            });
          }
        }
      }
    }
  }

  private finish(won: boolean, place: number): void {
    if (this.state !== "battle") return;
    const me = this.me!;
    this.state = "end";
    this.endT = 0;
    this.fireHeld = false;
    this.aim.visible = false;
    for (const f of this.fighters) {
      f.rig.stride = 0;
      f.rig.dash = 0;
      f.rig.mood = f.team === me.team ? (won ? "win" : "lose") : won ? "idle" : "win";
    }
    if (!me.alive) me.rig.mood = "lose";
    sfx(won ? "win" : "lose");
    const cfg = this.cfg!;
    this.onEnd({
      won,
      mode: this.mode,
      priv: cfg.priv,
      place,
      players: this.fighters.filter((f) => !f.imp).length,
      kills: me.kills,
      deaths: me.deaths,
      damage: me.dmg,
      casts: me.casts,
      skills: me.skills,
      time: this.matchTime,
      scoreA: this.mode === "zone" ? Math.floor(this.zonePts[0]) : this.scores[0],
      scoreB: this.mode === "zone" ? Math.floor(this.zonePts[1]) : this.scores[1],
      wave: this.wave,
    });
  }

  private refreshInfo(): void {
    const me = this.me;
    if (!me) return;
    const mages = this.fighters.filter((f) => !f.imp);
    switch (this.mode) {
      case "ffa": {
        const top = mages.reduce((a, b) => (b.kills > a.kills ? b : a));
        this.info1 = L(`إقصاءاتك ${me.kills} / 8`, `Your KOs ${me.kills} / 8`);
        this.info2 = L(`المتصدر: ${top.name} (${top.kills})`, `Leader: ${top.name} (${top.kills})`);
        break;
      }
      case "team":
        this.info1 = `${this.scores[0]} : ${this.scores[1]}`;
        this.info2 = L("فريقك : الخصم · الهدف 12", "You : Them · first to 12");
        break;
      case "zone":
        this.info1 = `${Math.floor(this.zonePts[0])} : ${Math.floor(this.zonePts[1])}`;
        this.info2 = this.zoneOwner === 0 ? L("فريقك يسيطر", "Your team holds it") : this.zoneOwner === 1 ? L("الخصم يسيطر", "Enemy holds it") : L("المنطقة محايدة", "Zone is neutral");
        break;
      case "survival":
        this.info1 = L(`الباقون ${mages.filter((f) => f.alive).length} / 10`, `Alive ${mages.filter((f) => f.alive).length} / 10`);
        this.info2 = L("ابقَ داخل الدائرة", "Stay inside the ring");
        break;
      case "crystal":
        this.info1 = L(`الموجة ${Math.max(1, this.wave)} / 5`, `Wave ${Math.max(1, this.wave)} / 5`);
        this.info2 = L(`البلورة ${Math.ceil(this.crystalHp)}`, `Crystal ${Math.ceil(this.crystalHp)}`);
        break;
      case "duel": {
        const foe = mages.find((f) => f !== me);
        this.info1 = foe ? `${me.name}  ×  ${foe.name}` : "";
        this.info2 = L("الخاسر يُقصى", "Loser is out");
        break;
      }
      case "training":
        this.info1 = L(`الأهداف ${this.fighters.filter((f) => f.imp && f.alive).length} / 3`, `Targets ${this.fighters.filter((f) => f.imp && f.alive).length} / 3`);
        this.info2 = L("بلا مكافآت", "No rewards");
        break;
    }
  }

  private syncHud(): void {
    const me = this.me;
    if (!me) return;
    this.hp = me.hp;
    this.maxHp = me.maxHp;
    this.mana = me.mana;
    this.shield = me.shield;
    this.alive = me.alive;
    this.respawnIn = me.respawnT;
    this.cdFire = me.cdFire;
    this.cdDash = me.cdDash;
    this.cdSig = me.cdSig;
    this.cdOff = me.cdOff;
    this.cdDef = me.cdDef;
  }

  // ------------------------------------------------------------------
  // Presentation
  // ------------------------------------------------------------------

  private animate(dt: number): void {
    const t = this.time;
    if (this.state === "menu") {
      const h = this.menuRig;
      const root = h.root;
      if (this.popT < 1) {
        this.popT = Math.min(1, this.popT + dt * 3.2);
        root.scale.setScalar(Math.max(0.01, easeOutBack(this.popT)));
      }
      root.rotation.y = SHOW_YAW + Math.sin(t * 0.7) * 0.2;
      this.showT -= dt;
      if (this.showT <= 0) {
        this.showT = 3.4 + Math.random() * 2;
        this.showFlip = !this.showFlip;
        if (this.showFlip) {
          h.cast = 1;
          h.glow.getWorldPosition(this.tA);
          castFlash(this.fx, this.menuSpell, this.tA);
        } else {
          h.skill = 1;
          skillBurst(this.fx, this.menuSpell, root.position, magicOf(this.menuMagic).sig === "heal");
        }
      }
      animateRig(h, dt, t);
      this.auraT -= dt;
      if (this.auraT <= 0 && root.scale.x > 0.9) {
        this.auraT = 0.11;
        h.glow.getWorldPosition(this.tA);
        aura(this.fx, this.menuSpell, root.position, this.tA);
      }
    }

    if (this.state === "end") this.endT += dt;
    const me = this.me;
    const turn = 1 - Math.exp(-14 * dt);
    const live = this.state === "battle";
    for (const f of this.fighters) {
      const r = f.rig;
      const root = r.root;
      if (f.pop < 1) {
        f.pop = Math.min(1, f.pop + dt * 2.6);
        root.scale.setScalar(f.pop <= 0 ? 0.01 : Math.max(0.01, easeOutBack(f.pop)));
      }
      if (!f.alive) continue;
      root.rotation.y = lerpAngle(root.rotation.y, f.yaw, turn);
      if (this.state === "end" && r.mood === "lose") root.rotation.z = Math.min(1.45, root.rotation.z + dt * 4);
      animateRig(r, dt, t);
      if (f.flash > 0) {
        f.flash -= dt;
        r.lit.emissive.setHex(f.player ? 0xff2244 : 0xffffff);
        r.lit.emissiveIntensity = Math.max(0, f.flash / 0.14) * 0.8;
      } else if (f.stun > 0 || f.slow > 0) {
        r.lit.emissive.setHex(0x66ccff);
        r.lit.emissiveIntensity = 0.35;
      } else if (f.burn > 0) {
        r.lit.emissive.setHex(0xff5a1a);
        r.lit.emissiveIntensity = 0.3;
      } else if (f.poison > 0) {
        r.lit.emissive.setHex(0x55dd44);
        r.lit.emissiveIntensity = 0.3;
      } else if (f.shield > 0 || f.fortify > 0 || f.invuln > 0) {
        r.lit.emissive.setHex(0xfff2a8);
        r.lit.emissiveIntensity = 0.3 + Math.sin(t * 10) * 0.12;
      } else r.lit.emissiveIntensity = 0;

      const show = live || this.state === "end";
      f.bar.visible = show && (f.hp < f.maxHp || !f.imp);
      if (f.bar.visible) {
        f.bar.position.set(f.pos.x, 3.4, f.pos.z);
        f.fill.scale.x = (f.fill.userData.w as number) * Math.max(0.001, f.hp / f.maxHp);
      }
      if (f.plate) f.plate.position.set(f.pos.x, 4.05, f.pos.z);
    }

    if (me && live && this.countdown <= 0 && me.alive) {
      this.aim.visible = true;
      this.aim.position.set(me.pos.x, 0.05, me.pos.z);
      this.aim.rotation.y = Math.atan2(-me.aim.x, -me.aim.z);
      this.auraT -= dt;
      if (this.auraT <= 0 && me.spell) {
        this.auraT = 0.14;
        me.rig.glow.getWorldPosition(this.tA);
        aura(this.fx, me.spell, me.pos, this.tA);
      }
    } else if (live) this.aim.visible = false;

    // map ambience around the camera
    this.ambT -= dt;
    if (this.ambT <= 0 && this.settings.quality > 0) {
      this.ambT = 0.12;
      const T = this.map.theme;
      const c = this.camTarget;
      this.tA.set(c.x + (Math.random() - 0.5) * 30, T.ambientRise < 0 ? 6 : 0.3 + Math.random() * 2, c.z + (Math.random() - 0.5) * 20);
      this.tB.set((Math.random() - 0.5) * 0.6, T.ambientRise, (Math.random() - 0.5) * 0.6);
      this.fx.spawn("dot", this.tA, this.tB, T.ambient[(Math.random() * T.ambient.length) | 0], 0.07, 3);
    }
  }

  private updateCamera(dt: number): void {
    const W = this.width;
    const H = this.height;
    const aspect = W / H;
    const goal = this.tA;
    let size: number;
    let fx = 0.5;
    let fy = 0.5;
    if (this.view === "menu") {
      const r = this.menuRect ?? { x: 0, y: 0, w: W, h: H };
      let ppu = clamp(r.h * 0.17, 44, Math.max(82, r.h * 0.09));
      ppu = Math.max(30, Math.min(ppu, r.w / 6.5));
      size = H / ppu;
      goal.set(SHOW.x, 1.45, SHOW.z);
      fx = (r.x + r.w / 2) / W;
      fy = (r.y + r.h * 0.56) / H;
    } else {
      size = clamp(H / 26, 15, 24);
      const halfW = (size * aspect) / 2;
      const halfH = size / 2;
      const me = this.me;
      const p = me ? me.pos : SHOW;
      const limX = Math.max(0, ARENA_W / 2 + 3 - halfW);
      const far = Math.max(0, (ARENA_D / 2 + 3) * SIN_TILT - halfH) / SIN_TILT;
      goal.set(clamp(p.x, -limX, limX), 0, clamp(p.z, -far, far + 3));
    }
    const kMove = this.snap ? 1 : 1 - Math.exp(-dt * 6);
    const kZoom = this.snap ? 1 : 1 - Math.exp(-dt * 3.4);
    this.snap = false;
    this.camSize += (size - this.camSize) * kZoom;
    this.camFx += (fx - this.camFx) * kZoom;
    this.camFy += (fy - this.camFy) * kZoom;
    this.camTarget.lerp(goal, this.view === "menu" ? kZoom : kMove);

    const halfH = this.camSize / 2;
    const halfW = halfH * aspect;
    const cam = this.camera;
    cam.left = -halfW;
    cam.right = halfW;
    cam.top = halfH;
    cam.bottom = -halfH;
    cam.updateProjectionMatrix();
    let ox = (0.5 - this.camFx) * 2 * halfW;
    let oy = (this.camFy - 0.5) * 2 * halfH;
    this.shake = Math.max(0, this.shake - dt * 6);
    if (this.shake > 0 && !this.reducedMotion && !this.paused) {
      ox += (Math.random() - 0.5) * this.shake * 0.3;
      oy += (Math.random() - 0.5) * this.shake * 0.3;
    }
    cam.position.copy(this.camTarget).addScaledVector(CAM_DIR, -70).addScaledVector(CAM_RIGHT, ox).addScaledVector(CAM_UP, oy);
    // the sun (and its shadow box) follows the view
    const c = this.camTarget;
    this.sun.position.set(c.x - 0.329 * 60, 0.819 * 60, c.z + 0.47 * 60);
    this.sun.target.position.set(c.x, 0, c.z);
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.width = w;
    this.height = h;
    const cap = [1, 1.5, 2][this.settings.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(w, h, false);
    if (this.last > 0) {
      this.updateCamera(0);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = clamp((now - this.last) / 1000, 0, 0.1);
    this.last = now;
    if (!this.paused) {
      this.time += dt;
      let left = dt;
      while (left > 1e-6 && this.state === "battle") {
        const h = Math.min(left, 1 / 30);
        this.step(h);
        left -= h;
      }
      if (this.state === "battle") {
        this.syncHud();
        this.infoT -= dt;
        if (this.infoT <= 0) {
          this.infoT = 0.25;
          this.refreshInfo();
        }
      }
      this.animate(dt);
      this.fx.update(dt);
      this.damagePulse = Math.max(0, this.damagePulse - dt * 2.2);
    }
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  // ------------------------------------------------------------------
  // Keyboard
  // ------------------------------------------------------------------

  private onKeyDown = (e: KeyboardEvent): void => {
    const k = KEYMAP[e.code];
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.state !== "battle" || this.paused) return;
    e.preventDefault();
    if (e.repeat && k !== "fire" && k !== "up" && k !== "down" && k !== "left" && k !== "right") return;
    if (k === "dash") this.useDash();
    else if (k === "sig") this.useSig();
    else if (k === "off") this.useOff();
    else if (k === "def") this.useDef();
    else this.keys.add(k);
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    const k = KEYMAP[e.code];
    if (k) this.keys.delete(k);
  };
  private onBlur = (): void => {
    this.releaseInput();
  };
}
