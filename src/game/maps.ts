import * as THREE from "three";
import { BOX, CONE, DODE, OCTA, SPH_LO, Sculpt, cyl } from "./chibi";
import type { MapId } from "./config";

/**
 * Battle maps. Each map paints its own ground (paths, plaza, patches)
 * and scatters themed props; rocks, trees, carts, crystals and pillars
 * get circular colliders that block movement and shots.
 */

export const ARENA_W = 56;
export const ARENA_D = 40;
const GW = 64;
const GD = 48;
const TAU = Math.PI * 2;

export interface Collider {
  x: number;
  z: number;
  r: number;
}

export interface MapTheme {
  sky: string;
  sun: number;
  sunI: number;
  hemiSky: number;
  hemiGround: number;
  hemiI: number;
  ground: string;
  dark: string;
  light: string;
  path: string;
  pathEdge: string;
  side: string;
  rock: string;
  rock2: string;
  trunk: string;
  leaf: string[];
  bush: string[];
  crystal: string;
  hot: string;
  wood: string;
  cloth: string;
  lamp: string;
  ambient: string[];
  ambientRise: number;
}

export interface BuiltMap {
  id: MapId;
  group: THREE.Group;
  colliders: Collider[];
  theme: MapTheme;
  dispose(): void;
}

const THEMES: Record<MapId, MapTheme> = {
  grove: {
    sky: "linear-gradient(180deg,#9cd1ff 0%,#b2dcff 45%,#def0ff 100%)",
    sun: 0xffffff,
    sunI: 2.75,
    hemiSky: 0xffffff,
    hemiGround: 0x8f97ad,
    hemiI: 1.25,
    ground: "#609b58",
    dark: "#4d8a4b",
    light: "#78b066",
    path: "#cdb283",
    pathEdge: "#a48a62",
    side: "#4e8648",
    rock: "#82758e",
    rock2: "#6f647a",
    trunk: "#7a5230",
    leaf: ["#3f9a48", "#4fb055", "#6cc264"],
    bush: ["#4a9c50", "#5db35a"],
    crystal: "#b36aff",
    hot: "#e0bdff",
    wood: "#9a6a3c",
    cloth: "#e8d9b8",
    lamp: "#ffd27a",
    ambient: ["#eaffb0", "#fff6c2"],
    ambientRise: 0.35,
  },
  oasis: {
    sky: "linear-gradient(180deg,#ffd49a 0%,#ffe6bf 50%,#fff5e4 100%)",
    sun: 0xfff1d6,
    sunI: 3.0,
    hemiSky: 0xfff4e0,
    hemiGround: 0xc9a070,
    hemiI: 1.2,
    ground: "#e2b56a",
    dark: "#cd9d52",
    light: "#f0cb8c",
    path: "#f5e0b4",
    pathEdge: "#c7a064",
    side: "#b8894a",
    rock: "#b98f62",
    rock2: "#9a744c",
    trunk: "#8a6238",
    leaf: ["#4fa85a", "#63bb62", "#3d9450"],
    bush: ["#7fae4e", "#9cc25c"],
    crystal: "#ffb347",
    hot: "#ffe3ab",
    wood: "#8a5a30",
    cloth: "#d9534a",
    lamp: "#ffd27a",
    ambient: ["#fff0c8"],
    ambientRise: 0.15,
  },
  frost: {
    sky: "linear-gradient(180deg,#b8d6ff 0%,#dbeaff 50%,#f4f9ff 100%)",
    sun: 0xe8f2ff,
    sunI: 2.6,
    hemiSky: 0xffffff,
    hemiGround: 0xa9bfe0,
    hemiI: 1.45,
    ground: "#e4eff9",
    dark: "#cbdcee",
    light: "#f8fcff",
    path: "#b7cbe4",
    pathEdge: "#98b1d2",
    side: "#a9c1dd",
    rock: "#8f9db8",
    rock2: "#74839f",
    trunk: "#6a4a34",
    leaf: ["#2f6f5a", "#3a8068", "#2a6350"],
    bush: ["#eef5fc", "#cfdff0"],
    crystal: "#5fd3ff",
    hot: "#d9f7ff",
    wood: "#7a5a40",
    cloth: "#3f7fcc",
    lamp: "#bfeaff",
    ambient: ["#ffffff"],
    ambientRise: -0.9,
  },
  volcano: {
    sky: "linear-gradient(180deg,#43263a 0%,#86403c 55%,#d7774a 100%)",
    sun: 0xffc9a0,
    sunI: 2.4,
    hemiSky: 0xffb48a,
    hemiGround: 0x3a2030,
    hemiI: 1.2,
    ground: "#4d424b",
    dark: "#3a3038",
    light: "#5e5159",
    path: "#75636a",
    pathEdge: "#2f2630",
    side: "#2e2530",
    rock: "#3d3644",
    rock2: "#2a242e",
    trunk: "#2f2428",
    leaf: ["#6a3234", "#84403a"],
    bush: ["#7a3a34", "#96483c"],
    crystal: "#ff5a3c",
    hot: "#ffc48f",
    wood: "#5a4038",
    cloth: "#8f2a45",
    lamp: "#ff8a3c",
    ambient: ["#ff8a3c", "#ffd27a"],
    ambientRise: 1.2,
  },
};

const SEEDS: Record<MapId, number> = { grove: 11, oasis: 23, frost: 37, volcano: 53 };

type Pt = [number, number];
const PATHS: Record<MapId, Pt[][]> = {
  grove: [
    [[-32, 6], [-17, 3], [-7, -1], [0, 0], [8, 1], [18, -3], [32, -6]],
    [[-4, -24], [-2, -11], [0, 0], [2, 10], [6, 24]],
    [[-18, 3], [-16, 11], [-8, 15], [2, 10]],
  ],
  oasis: [
    [[-32, -4], [-16, -2], [-6, 1], [0, 0], [9, -1], [19, 3], [32, 5]],
    [[5, -24], [2, -11], [0, 0], [-2, 10], [-6, 24]],
    [[19, 3], [15, 11], [6, 14], [-2, 10]],
  ],
  frost: [
    [[-32, 0], [-18, -3], [-7, 0], [0, 0], [8, 0], [18, 3], [32, 0]],
    [[0, -24], [-3, -12], [0, 0], [3, 12], [0, 24]],
    [[-18, -3], [-13, -12], [-3, -12]],
  ],
  volcano: [
    [[-32, 7], [-18, 2], [-8, 2], [0, 0], [8, -2], [18, -2], [32, -7]],
    [[-7, -24], [-3, -10], [0, 0], [3, 10], [7, 24]],
    [[18, -2], [14, -12], [4, -15], [-3, -10]],
  ],
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spawn ring used by the engine; props keep clear of it. */
export function spawnRing(n: number, i: number): Pt {
  const a = (TAU * i) / n + 0.3;
  return [Math.cos(a) * 20, Math.sin(a) * 12.5];
}

function paintGround(id: MapId, T: MapTheme, rand: () => number, paths: Pt[][]): THREE.CanvasTexture {
  const S = 32;
  const c = document.createElement("canvas");
  c.width = GW * S;
  c.height = GD * S;
  const g = c.getContext("2d")!;
  const X = (x: number) => (x + GW / 2) * S;
  const Z = (z: number) => (z + GD / 2) * S;
  g.fillStyle = T.ground;
  g.fillRect(0, 0, c.width, c.height);

  // Organic patches instead of tiles
  for (let i = 0; i < 520; i++) {
    g.globalAlpha = 0.08 + rand() * 0.14;
    g.fillStyle = rand() < 0.5 ? T.dark : T.light;
    g.beginPath();
    g.ellipse(rand() * c.width, rand() * c.height, 20 + rand() * 110, 14 + rand() * 70, rand() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  if (id === "oasis" || id === "frost") {
    const [px, pz] = id === "oasis" ? [-12, -10] : [13, 11];
    const grad = g.createRadialGradient(X(px), Z(pz), 10, X(px), Z(pz), 5.2 * S);
    grad.addColorStop(0, id === "oasis" ? "#3fb6d9" : "#cfeeff");
    grad.addColorStop(0.8, id === "oasis" ? "#6fd0e6" : "#a9d8f5");
    grad.addColorStop(1, id === "oasis" ? "#bfa26a" : "#ffffff");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(X(px), Z(pz), 5.2 * S, 3.6 * S, 0.3, 0, TAU);
    g.fill();
  }
  if (id === "volcano") {
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let i = 0; i < 16; i++) {
      let x = rand() * c.width;
      let y = rand() * c.height;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rand() - 0.5) * 220;
        y += (rand() - 0.5) * 220;
        g.lineTo(x, y);
      }
      g.strokeStyle = "#2a1c22";
      g.lineWidth = 26;
      g.stroke();
      g.strokeStyle = "#ff6a2a";
      g.lineWidth = 11;
      g.stroke();
      g.strokeStyle = "#ffd27a";
      g.lineWidth = 4;
      g.stroke();
    }
  }
  if (id === "grove") {
    const flowers = ["#ffffff", "#ffe07a", "#ff9ec4", "#c9b6ff"];
    for (let i = 0; i < 420; i++) {
      g.fillStyle = flowers[(rand() * flowers.length) | 0];
      g.beginPath();
      g.arc(rand() * c.width, rand() * c.height, 2 + rand() * 3, 0, TAU);
      g.fill();
    }
  }

  // Paths
  g.lineCap = "round";
  g.lineJoin = "round";
  const trace = (p: Pt[]) => {
    g.beginPath();
    g.moveTo(X(p[0][0]), Z(p[0][1]));
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2;
      const mz = (p[i][1] + p[i + 1][1]) / 2;
      g.quadraticCurveTo(X(p[i][0]), Z(p[i][1]), X(mx), Z(mz));
    }
    const l = p[p.length - 1];
    g.lineTo(X(l[0]), Z(l[1]));
  };
  for (const p of paths) {
    trace(p);
    g.strokeStyle = T.pathEdge;
    g.lineWidth = 2.7 * S;
    g.stroke();
  }
  for (const p of paths) {
    trace(p);
    g.strokeStyle = T.path;
    g.lineWidth = 2.1 * S;
    g.stroke();
  }

  // Central plaza with rings
  g.fillStyle = T.path;
  g.beginPath();
  g.arc(X(0), Z(0), 6.4 * S, 0, TAU);
  g.fill();
  g.strokeStyle = T.pathEdge;
  g.lineWidth = 10;
  g.stroke();
  g.lineWidth = 6;
  g.beginPath();
  g.arc(X(0), Z(0), 4.5 * S, 0, TAU);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    g.beginPath();
    g.moveTo(X(Math.cos(a) * 4.5), Z(Math.sin(a) * 4.5));
    g.lineTo(X(Math.cos(a) * 6.4), Z(Math.sin(a) * 6.4));
    g.stroke();
  }
  // Pebbles and wear on the paths
  for (let i = 0; i < 700; i++) {
    const p = paths[(rand() * paths.length) | 0];
    const k = (rand() * (p.length - 1)) | 0;
    const t = rand();
    const x = p[k][0] + (p[k + 1][0] - p[k][0]) * t + (rand() - 0.5) * 1.8;
    const z = p[k][1] + (p[k + 1][1] - p[k][1]) * t + (rand() - 0.5) * 1.8;
    g.globalAlpha = 0.35;
    g.fillStyle = rand() < 0.5 ? T.pathEdge : T.light;
    g.beginPath();
    g.ellipse(X(x), Z(z), 3 + rand() * 6, 2 + rand() * 4, rand() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildMap(id: MapId): BuiltMap {
  const T = THEMES[id];
  const rand = rng(SEEDS[id]);
  const paths = PATHS[id];
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const lit = new Sculpt();
  const glow = new Sculpt();
  const pick = <V>(arr: V[]) => arr[(rand() * arr.length) | 0];
  const flatX: [number, number, number] = [Math.PI / 2, 0, 0];

  // ---- ground ----
  const tex = paintGround(id, T, rand, paths);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  const side = new THREE.MeshStandardMaterial({ color: T.side, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(GW, 2, GD), [side, side, top, side, side, side]);
  ground.position.y = -1;
  ground.receiveShadow = true;
  group.add(ground);

  // ---- placement helpers ----
  const samples: Pt[] = [];
  for (const p of paths) {
    for (let i = 0; i < p.length - 1; i++) {
      for (let t = 0; t < 1; t += 0.12) {
        samples.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]);
      }
    }
  }
  const keep: Collider[] = [{ x: 0, z: 0, r: 8.5 }];
  for (let i = 0; i < 10; i++) {
    const [sx, sz] = spawnRing(10, i);
    keep.push({ x: sx, z: sz, r: 2.6 });
  }
  for (const sx of [-21, 21]) keep.push({ x: sx, z: 0, r: 4.5 });
  const used: Collider[] = [];
  const free = (x: number, z: number, r: number, pathGap = 2.4): boolean => {
    for (const s of samples) if (Math.hypot(s[0] - x, s[1] - z) < pathGap + r * 0.4) return false;
    for (const k of keep) if (Math.hypot(k.x - x, k.z - z) < k.r + r) return false;
    for (const u of used) if (Math.hypot(u.x - x, u.z - z) < u.r + r + 1.1) return false;
    return true;
  };
  const place = (r: number, fn: (x: number, z: number) => void, solid = true, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const x = (rand() * 2 - 1) * (ARENA_W / 2 - 1.5);
      const z = (rand() * 2 - 1) * (ARENA_D / 2 - 1.5);
      if (!free(x, z, r)) continue;
      used.push({ x, z, r });
      if (solid) colliders.push({ x, z, r });
      fn(x, z);
      return;
    }
  };

  // ---- props ----
  const tree = (x: number, z: number, s: number) => {
    lit.frame([x, 0, z], [0, rand() * TAU, 0]);
    if (id === "oasis") {
      lit.add(cyl(0.13 * s, 0.17 * s, 1.0 * s, 6), T.trunk, [0, 0.5 * s, 0]);
      lit.add(cyl(0.11 * s, 0.13 * s, 1.0 * s, 6), T.trunk, [0.1 * s, 1.4 * s, 0], 1, [0, 0, -0.12]);
      lit.add(cyl(0.09 * s, 0.11 * s, 0.9 * s, 6), T.trunk, [0.26 * s, 2.25 * s, 0], 1, [0, 0, -0.22]);
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6;
        lit.add(
          SPH_LO,
          T.leaf[i % T.leaf.length],
          [0.36 * s + Math.cos(a) * 0.6 * s, 2.62 * s, Math.sin(a) * 0.6 * s],
          [0.78 * s, 0.07 * s, 0.22 * s],
          [0, -a, -0.38],
        );
      }
      lit.add(SPH_LO, "#6b4a2a", [0.36 * s, 2.6 * s, 0.1 * s], 0.1 * s);
    } else if (id === "frost") {
      lit.add(cyl(0.12 * s, 0.16 * s, 0.7 * s, 6), T.trunk, [0, 0.35 * s, 0]);
      const tiers: [number, number, number][] = [[0.95, 1.0, 1.0], [0.72, 0.9, 1.6], [0.5, 0.8, 2.15]];
      tiers.forEach(([r, h, y], i) => {
        lit.add(CONE, T.leaf[i % T.leaf.length], [0, y * s, 0], [r * s, h * s, r * s]);
        lit.add(CONE, "#ffffff", [0, (y + h * 0.3) * s, 0], [r * 0.62 * s, h * 0.42 * s, r * 0.62 * s]);
      });
    } else if (id === "volcano") {
      lit.add(cyl(0.09 * s, 0.2 * s, 1.7 * s, 6), T.trunk, [0, 0.85 * s, 0]);
      for (let i = 0; i < 3; i++) {
        const a = (TAU * i) / 3;
        lit.add(cyl(0.035 * s, 0.06 * s, 0.9 * s, 5), T.trunk, [Math.cos(a) * 0.3 * s, 1.75 * s, Math.sin(a) * 0.3 * s], 1, [0.7, -a, 0]);
        lit.add(DODE, pick(T.leaf), [Math.cos(a) * 0.55 * s, 2.1 * s, Math.sin(a) * 0.55 * s], 0.2 * s);
      }
    } else {
      lit.add(cyl(0.14 * s, 0.2 * s, 1.3 * s, 7), T.trunk, [0, 0.65 * s, 0]);
      lit.add(DODE, T.leaf[0], [0, 1.75 * s, 0], [0.98 * s, 0.82 * s, 0.98 * s]);
      lit.add(DODE, T.leaf[1], [0.55 * s, 1.5 * s, 0.25 * s], 0.6 * s);
      lit.add(DODE, T.leaf[2], [-0.5 * s, 1.55 * s, -0.3 * s], 0.56 * s);
      lit.add(DODE, T.leaf[1], [0.05 * s, 2.3 * s, 0.05 * s], 0.5 * s);
    }
    lit.frame();
  };
  const rock = (x: number, z: number, s: number) => {
    lit.frame([x, 0, z], [0, rand() * TAU, 0]);
    lit.add(DODE, T.rock, [0, 0.38 * s, 0], [s, 0.72 * s, 0.86 * s], [0.2, 0, 0.1]);
    lit.add(DODE, T.rock2, [0.7 * s, 0.2 * s, 0.3 * s], 0.42 * s);
    if (id === "frost") lit.add(SPH_LO, "#ffffff", [0, 0.82 * s, 0], [0.62 * s, 0.16 * s, 0.52 * s]);
    if (id === "grove") lit.add(SPH_LO, T.leaf[2], [-0.3 * s, 0.74 * s, 0.1 * s], [0.4 * s, 0.1 * s, 0.34 * s]);
    lit.frame();
  };
  const bush = (x: number, z: number, s: number) => {
    lit.frame([x, 0, z], [0, rand() * TAU, 0]);
    if (id === "oasis" && rand() < 0.5) {
      lit.add(cyl(0.17 * s, 0.2 * s, 1.1 * s, 7), "#5fa052", [0, 0.55 * s, 0]);
      lit.add(SPH_LO, "#5fa052", [0, 1.1 * s, 0], 0.17 * s);
      lit.add(cyl(0.09 * s, 0.09 * s, 0.4 * s, 6), "#5fa052", [0.3 * s, 0.75 * s, 0]);
      lit.add(cyl(0.09 * s, 0.09 * s, 0.24 * s, 6), "#5fa052", [0.2 * s, 0.56 * s, 0], 1, [0, 0, Math.PI / 2]);
    } else if (id === "volcano") {
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5;
        lit.add(CONE, T.bush[i % 2], [Math.cos(a) * 0.22 * s, 0.32 * s, Math.sin(a) * 0.22 * s], [0.14 * s, 0.7 * s, 0.14 * s], [0.5, -a, 0]);
      }
    } else {
      lit.add(SPH_LO, T.bush[0], [0, 0.34 * s, 0], [0.62 * s, 0.46 * s, 0.6 * s]);
      lit.add(SPH_LO, T.bush[1], [0.45 * s, 0.26 * s, 0.15 * s], 0.38 * s);
      lit.add(SPH_LO, T.bush[1], [-0.4 * s, 0.24 * s, -0.2 * s], 0.34 * s);
      if (id === "grove") {
        for (let i = 0; i < 4; i++) lit.add(SPH_LO, "#e0455a", [(rand() - 0.5) * 0.8 * s, 0.5 * s, (rand() - 0.5) * 0.8 * s], 0.06 * s);
      }
    }
    lit.frame();
  };
  const crystal = (x: number, z: number, s: number) => {
    lit.frame([x, 0, z], [0, rand() * TAU, 0]);
    lit.add(DODE, T.rock2, [0, 0.14 * s, 0], [0.6 * s, 0.26 * s, 0.6 * s]);
    lit.frame();
    glow.frame([x, 0, z], [0, rand() * TAU, 0]);
    glow.add(OCTA, T.crystal, [0, 0.95 * s, 0], [0.32 * s, 1.1 * s, 0.32 * s], [0, 0, 0.14]);
    glow.add(OCTA, T.hot, [0.42 * s, 0.55 * s, 0.1 * s], [0.2 * s, 0.66 * s, 0.2 * s], [0, 0, -0.5]);
    glow.add(OCTA, T.hot, [-0.38 * s, 0.5 * s, -0.1 * s], [0.18 * s, 0.56 * s, 0.18 * s], [0, 0, 0.55]);
    glow.frame();
  };
  const cart = (x: number, z: number, yaw: number) => {
    lit.frame([x, 0, z], [0, yaw, 0]);
    lit.add(BOX, T.wood, [0, 0.62, 0], [1.9, 0.16, 1.1]);
    for (const sz of [0.52, -0.52]) lit.add(BOX, T.wood, [0, 0.86, sz], [1.9, 0.34, 0.08]);
    for (const sx of [0.92, -0.92]) lit.add(BOX, T.wood, [sx, 0.86, 0], [0.08, 0.34, 1.1]);
    for (const sx of [0.62, -0.62]) {
      for (const sz of [0.64, -0.64]) {
        lit.add(cyl(0.36, 0.36, 0.12, 10), "#4a3526", [sx, 0.36, sz], 1, flatX);
        lit.add(cyl(0.1, 0.1, 0.16, 6), T.lamp, [sx, 0.36, sz], 1, flatX);
      }
    }
    for (const sz of [0.36, -0.36]) lit.add(BOX, T.wood, [1.5, 0.52, sz], [1.2, 0.07, 0.07], [0, 0, -0.2]);
    if (id === "grove") {
      lit.add(SPH_LO, "#e6c75a", [-0.2, 1.05, 0], [0.75, 0.4, 0.46]);
      lit.add(cyl(0.22, 0.22, 0.5, 8), "#7a4f2a", [0.6, 0.95, 0.1]);
    } else if (id === "oasis") {
      lit.add(BOX, T.cloth, [-0.3, 1.0, 0], [0.9, 0.5, 0.8]);
      lit.add(BOX, "#f0e2c0", [0.5, 0.92, 0.1], [0.5, 0.4, 0.5], [0, 0.4, 0]);
    } else if (id === "frost") {
      for (const k of [-0.3, 0, 0.3]) lit.add(cyl(0.14, 0.14, 1.5, 7), "#8a6a4a", [0, 0.86 + Math.abs(k) * 0.1, k], 1, [0, 0, Math.PI / 2]);
      lit.add(SPH_LO, "#ffffff", [0, 1.08, 0], [0.8, 0.12, 0.44]);
    } else {
      lit.add(DODE, T.rock, [-0.3, 0.98, 0], [0.5, 0.36, 0.42]);
      lit.add(DODE, T.rock2, [0.45, 0.92, 0.1], 0.3);
      glow.frame([x, 0, z], [0, yaw, 0]);
      glow.add(OCTA, T.crystal, [-0.2, 1.3, 0.1], [0.12, 0.3, 0.12]);
      glow.add(OCTA, T.hot, [0.4, 1.15, 0], [0.09, 0.22, 0.09]);
      glow.frame();
    }
    lit.frame();
  };
  const lantern = (x: number, z: number) => {
    lit.frame([x, 0, z]);
    lit.add(cyl(0.05, 0.07, 1.5, 6), "#3a3040", [0, 0.75, 0]);
    lit.add(cyl(0.2, 0.05, 0.12, 6), "#3a3040", [0, 1.76, 0]);
    lit.add(cyl(0.1, 0.16, 0.08, 6), "#3a3040", [0, 1.42, 0]);
    lit.frame();
    glow.frame([x, 0, z]);
    glow.add(SPH_LO, T.lamp, [0, 1.58, 0], 0.15);
    glow.frame();
  };

  const N = { tree: 34, rock: 24, bush: 34, crystal: 12 };
  for (let i = 0; i < N.rock; i++) {
    const s = 0.8 + rand() * 0.7;
    place(0.85 * s, (x, z) => rock(x, z, s));
  }
  for (let i = 0; i < N.tree; i++) {
    const s = 0.9 + rand() * 0.5;
    place(0.42 * s, (x, z) => tree(x, z, s));
  }
  for (let i = 0; i < N.crystal; i++) {
    const s = 0.8 + rand() * 0.6;
    place(0.62 * s, (x, z) => crystal(x, z, s));
  }
  for (let i = 0; i < N.bush; i++) {
    const s = 0.8 + rand() * 0.6;
    place(0.5, (x, z) => bush(x, z, s), false);
  }

  // Carts and lanterns sit beside the paths
  let carts = 0;
  let lamps = 0;
  for (let i = 6; i < samples.length && (carts < 5 || lamps < 12); i += 7) {
    const [sx, sz] = samples[i];
    const [nx, nz] = samples[Math.min(samples.length - 1, i + 1)];
    const dx = nx - sx;
    const dz = nz - sz;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;
    const sideSign = i % 2 ? 1 : -1;
    if (Math.abs(sx) > 26 || Math.abs(sz) > 18 || Math.hypot(sx, sz) < 9) continue;
    if (carts < 5 && i % 3 === 0) {
      const x = sx + px * 3.3 * sideSign;
      const z = sz + pz * 3.3 * sideSign;
      if (free(x, z, 1.25, 1.9)) {
        used.push({ x, z, r: 1.25 });
        colliders.push({ x, z, r: 1.25 });
        cart(x, z, Math.atan2(-dz, dx) + (rand() - 0.5) * 0.5);
        carts++;
        continue;
      }
    }
    if (lamps < 12) {
      const x = sx + px * 1.9 * sideSign;
      const z = sz + pz * 1.9 * sideSign;
      used.push({ x, z, r: 0.3 });
      colliders.push({ x, z, r: 0.25 });
      lantern(x, z);
      lamps++;
    }
  }

  // Map-specific landmarks
  if (id === "oasis") {
    for (let i = 0; i < 4; i++) {
      place(1.25, (x, z) => {
        lit.frame([x, 0, z], [0, rand() * TAU, 0]);
        lit.add(new THREE.ConeGeometry(1, 1, 6), i % 2 ? T.cloth : "#f0e2c0", [0, 0.8, 0], [1.35, 1.6, 1.35]);
        lit.add(new THREE.ConeGeometry(1, 1, 6), i % 2 ? "#f0e2c0" : T.cloth, [0, 1.38, 0], [0.5, 0.5, 0.5]);
        lit.add(cyl(0.03, 0.03, 0.5, 5), "#4a3526", [0, 1.8, 0]);
        lit.frame();
      });
    }
  } else if (id === "volcano") {
    for (let i = 0; i < 12; i++) {
      const h = 1.2 + rand() * 2;
      place(0.6, (x, z) => {
        lit.frame([x, 0, z], [0, rand() * TAU, 0]);
        lit.add(cyl(0.42, 0.5, h, 8), "#6b5f66", [0, h / 2, 0]);
        lit.add(cyl(0.56, 0.56, 0.16, 8), "#554a52", [0, 0.08, 0]);
        lit.add(DODE, "#554a52", [0.1, h + 0.1, 0], [0.4, 0.22, 0.36], [0.3, 0, 0.2]);
        lit.frame();
      });
    }
  } else if (id === "frost") {
    for (let i = 0; i < 10; i++) {
      const s = 0.8 + rand() * 0.8;
      place(0.45 * s, (x, z) => {
        glow.frame([x, 0, z], [0, rand() * TAU, 0]);
        glow.add(new THREE.ConeGeometry(1, 1, 5), T.crystal, [0, 0.8 * s, 0], [0.4 * s, 1.6 * s, 0.4 * s], [0, 0, 0.12]);
        glow.add(new THREE.ConeGeometry(1, 1, 5), T.hot, [0.35 * s, 0.4 * s, 0.1 * s], [0.22 * s, 0.8 * s, 0.22 * s], [0, 0, -0.3]);
        glow.frame();
      });
    }
  } else {
    for (let i = 0; i < 8; i++) {
      place(0.42, (x, z) => {
        lit.frame([x, 0, z], [0, rand() * TAU, 0]);
        lit.add(cyl(0.3, 0.36, 0.42, 8), T.trunk, [0, 0.21, 0]);
        lit.add(cyl(0.26, 0.26, 0.02, 8), "#c9a06a", [0, 0.43, 0]);
        lit.add(SPH_LO, "#e0455a", [0.2, 0.52, 0.05], [0.14, 0.09, 0.14]);
        lit.add(cyl(0.035, 0.04, 0.12, 5), "#f0e2c0", [0.2, 0.45, 0.05]);
        lit.frame();
      });
    }
  }

  // Scenery beyond the play area (no colliders needed)
  const hw = ARENA_W / 2 + 1.6;
  const hd = ARENA_D / 2 + 1.6;
  const border = (x: number, z: number) => {
    const jx = x + (rand() - 0.5) * 1.2;
    const jz = z + (rand() - 0.5) * 1.2;
    if (samples.some((s) => Math.hypot(s[0] - jx, s[1] - jz) < 2.4)) return;
    if (rand() < 0.45) rock(jx, jz, 1.1 + rand() * 0.9);
    else tree(jx, jz, 1.1 + rand() * 0.6);
  };
  for (let x = -hw; x <= hw; x += 2.7) {
    border(x, -hd);
    border(x, hd);
  }
  for (let z = -hd + 2.7; z < hd; z += 2.7) {
    border(-hw, z);
    border(hw, z);
  }

  const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const litMesh = new THREE.Mesh(lit.build(), litMat);
  litMesh.castShadow = true;
  group.add(litMesh);
  const glowMesh = new THREE.Mesh(glow.build(), glowMat);
  glowMesh.castShadow = true;
  group.add(glowMesh);

  return {
    id,
    group,
    colliders,
    theme: T,
    dispose() {
      tex.dispose();
      top.dispose();
      side.dispose();
      ground.geometry.dispose();
      litMesh.geometry.dispose();
      glowMesh.geometry.dispose();
      litMat.dispose();
      glowMat.dispose();
    },
  };
}
