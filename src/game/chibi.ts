import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Look } from "./looks";

/**
 * Procedural chibi characters.
 *
 * Every character is sculpted from primitives that are merged per body part
 * (head, torso, arm, leg, cape, staff…) with vertex colours, so a full
 * character is a couple of dozen draw calls. Parts hang off pivots, which
 * `animateRig` drives every frame. Characters face −Z, like the Godot ones.
 */

type V3 = [number, number, number];
type EyeShape = "open" | "closed" | "happy" | "hurt";
export type Mood = "idle" | "win" | "lose";

const INK = "#2b2238";
const BONE = "#efe6d0";
const HEAD_Y = 0.4; // head centre above the neck pivot
const HIP = 0.42;
const TAU = Math.PI * 2;
/** Visual size only: positions, reach and hit tests are unchanged. */
const MODEL_SCALE = 1.2;

export const SPH = new THREE.SphereGeometry(1, 18, 12);
export const SPH_LO = new THREE.SphereGeometry(1, 8, 6);
export const CONE = new THREE.ConeGeometry(1, 1, 9);
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const OCTA = new THREE.OctahedronGeometry(1);
export const DODE = new THREE.DodecahedronGeometry(1);

export const cyl = (rt: number, rb: number, h: number, seg = 12, open = false, ts = 0, tl = TAU) =>
  new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, ts, tl);
export const torus = (r: number, tube: number, arc = TAU, seg = 16) =>
  new THREE.TorusGeometry(r, tube, 6, seg, arc);

const mix = (a: string, b: string, t: number) =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/** Collects coloured primitives and merges them into one geometry. */
export class Sculpt {
  private parts: THREE.BufferGeometry[] = [];
  private base = new THREE.Matrix4();
  private m = new THREE.Matrix4();

  /** Sets a parent transform for the following parts; no args resets it. */
  frame(p?: V3, r: V3 = [0, 0, 0]): this {
    if (!p) this.base.identity();
    else
      this.base.compose(
        new THREE.Vector3(p[0], p[1], p[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], "YXZ")),
        new THREE.Vector3(1, 1, 1),
      );
    return this;
  }

  /** Rotation is yaw (Y), then pitch (X), then roll (Z). */
  add(geo: THREE.BufferGeometry, color: string, p: V3, s: V3 | number = 1, r: V3 = [0, 0, 0]): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute("uv");
    const sc =
      typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]);
    this.m
      .compose(
        new THREE.Vector3(p[0], p[1], p[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], "YXZ")),
        sc,
      )
      .premultiply(this.base);
    g.applyMatrix4(this.m);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    return this;
  }

  get empty(): boolean {
    return this.parts.length === 0;
  }

  build(): THREE.BufferGeometry {
    const out = mergeGeometries(this.parts, false);
    for (const g of this.parts) g.dispose();
    this.parts = [];
    if (!out) throw new Error("chibi: merge failed");
    return out;
  }
}

/** Inverted-hull outline: the same shape pushed out along its normals. */
function outlineOf(geo: THREE.BufferGeometry, t = 0.02): THREE.BufferGeometry {
  const pos = geo.attributes.position.array as ArrayLike<number>;
  const nor = geo.attributes.normal.array as ArrayLike<number>;
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i++) out[i] = pos[i] + nor[i] * t;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  return g;
}

/** Point on the head surface: azimuth phi (0 = face, + = character's right). */
const surf = (phi: number, y: number, k = 1): V3 => {
  const r = Math.sqrt(Math.max(0, 1 - (y / 0.47) ** 2));
  return [0.5 * Math.sin(phi) * r * k, y + HEAD_Y, -0.48 * Math.cos(phi) * r * k];
};
const H = (x: number, y: number, z: number): V3 => [x, y + HEAD_Y, z];

/** A cone growing from `base` towards azimuth phi / elevation elev. */
function spike(
  s: Sculpt,
  base: V3,
  phi: number,
  elev: number,
  len: number,
  rad: number,
  color: string,
  tip?: string,
  flat = 1,
): void {
  const ce = Math.cos(elev);
  const d: V3 = [Math.sin(phi) * ce, Math.sin(elev), -Math.cos(phi) * ce];
  const rot: V3 = [Math.PI / 2 - elev, Math.PI - phi, 0];
  const at = (f: number): V3 => [base[0] + d[0] * len * f, base[1] + d[1] * len * f, base[2] + d[2] * len * f];
  s.add(CONE, color, at(0.5), [rad, len, rad * flat], rot);
  if (tip) s.add(CONE, tip, at(0.75), [rad * 0.62, len * 0.6, rad * flat * 0.62], rot);
}

// ---------------------------------------------------------------------
// Head: face, hair, headgear
// ---------------------------------------------------------------------

function sculptHead(L: Look): { head: Sculpt; tail: Sculpt; tailPivot: V3 } {
  const s = new Sculpt();
  const tail = new Sculpt();
  let tailPivot: V3 = H(0, 0.12, 0.34);
  const hair = L.hair;
  const tip = L.hairTip;
  const g = L.gearColor;

  // Skull, ears, blush
  s.add(SPH, L.skin, H(0, 0, 0), [0.5, 0.47, 0.48]);
  const blush = mix(L.skin, "#ff6f86", L.angry ? 0.15 : 0.5);
  for (const side of [1, -1]) {
    s.add(SPH_LO, L.skin, H(0.47 * side, -0.05, 0.03), [0.05, 0.085, 0.07]);
    s.add(SPH_LO, blush, H(0.3 * side, -0.14, -0.352), [0.078, 0.046, 0.02], [0, -0.75 * side, 0]);
    if (L.angry) s.add(CONE, "#ffffff", surf(0.17 * side, -0.245, 1.0), [0.02, 0.05, 0.02], [Math.PI, 0, 0]);
  }

  // Hair cap: sits up and back so the face shows through the front.
  s.add(SPH, hair, H(0, 0.05, 0.06), [0.53, 0.5, 0.51]);

  const bangs = (phis: number[], lens: number[] | number, w: number, tipColor?: string) => {
    phis.forEach((phi, i) => {
      const len = typeof lens === "number" ? lens : lens[i];
      const p = surf(phi, 0.33 - len / 2, 1.03);
      const rot: V3 = [Math.PI + 0.16, -phi, 0];
      s.add(CONE, hair, p, [w, len, 0.05], rot);
      if (tipColor) s.add(CONE, tipColor, [p[0], p[1] - len * 0.24, p[2] - 0.012], [w * 0.6, len * 0.56, 0.05], rot);
    });
  };
  const lock = (side: number, len: number, z: number) => {
    s.add(SPH_LO, hair, H(0.43 * side, -0.02 - len, z), [0.08, len, 0.09]);
    s.add(CONE, tip, H(0.43 * side, -0.02 - len * 2 - 0.04, z), [0.06, 0.15, 0.07], [Math.PI, 0, 0]);
  };

  switch (L.hairStyle) {
    case "flame": {
      bangs([-0.85, -0.42, 0.02, 0.45, 0.88], [0.2, 0.26, 0.18, 0.25, 0.2], 0.13, tip);
      for (const side of [1, -1]) {
        spike(s, H(0.44 * side, 0.02, 0.05), 1.75 * side, 0.35, 0.44, 0.16, hair, tip);
        spike(s, H(0.42 * side, -0.17, 0.08), 1.9 * side, -0.08, 0.38, 0.14, hair, tip);
        spike(s, H(0.36 * side, 0.1, 0.3), 2.4 * side, 0.3, 0.42, 0.16, hair, tip);
        spike(s, H(0.22 * side, -0.2, 0.42), 2.8 * side, -0.3, 0.36, 0.14, hair, tip);
      }
      spike(s, H(0, 0, 0.5), Math.PI, 0.15, 0.46, 0.18, hair, tip);
      break;
    }
    case "long": {
      bangs([-0.8, -0.4, 0, 0.4, 0.8], 0.2, 0.15);
      lock(1, 0.38, -0.1);
      lock(-1, 0.38, -0.1);
      tail.add(SPH, hair, [0, -0.5, 0.06], [0.44, 0.66, 0.15]);
      for (let i = -2; i <= 2; i++) {
        tail.add(CONE, tip, [i * 0.16, -1.12 + Math.abs(i) * 0.04, 0.06], [0.1, 0.24, 0.07], [Math.PI, 0, 0]);
      }
      break;
    }
    case "spiky": {
      bangs([-0.8, -0.35, 0.1, 0.55], [0.22, 0.16, 0.24, 0.18], 0.13, tip);
      for (let i = 0; i < 7; i++) {
        const phi = 0.45 + i * 0.9;
        const p = surf(phi, 0.3, 0.95);
        spike(s, p, phi, 0.7, 0.44, 0.17, hair, tip);
      }
      spike(s, H(0, 0.42, 0), 0, 1.45, 0.44, 0.17, hair, tip);
      spike(s, H(0.16, 0.4, 0.1), 1.2, 1.1, 0.38, 0.15, hair, tip);
      spike(s, H(-0.16, 0.4, 0.1), -1.2, 1.1, 0.38, 0.15, hair, tip);
      if (L.gear === "goggles") {
        // Lightning-bolt lock
        s.add(BOX, tip, H(0.0, 0.68, -0.22), [0.055, 0.2, 0.04], [0, 0, 0.5]);
        s.add(BOX, tip, H(0.045, 0.83, -0.22), [0.055, 0.2, 0.04], [0, 0, -0.5]);
      }
      break;
    }
    case "curtain": {
      s.add(SPH, hair, surf(0.42, 0.17, 1.03), [0.21, 0.17, 0.05], [0.1, -0.42, 0.45]);
      s.add(SPH_LO, tip, surf(0.5, 0.19, 1.08), [0.03, 0.15, 0.03], [0.1, -0.5, 0.45]);
      bangs([-0.75, -0.3], [0.2, 0.24], 0.14);
      lock(1, 0.34, -0.14);
      lock(-1, 0.34, -0.14);
      break;
    }
    case "braid": {
      bangs([-0.7, -0.25, 0.25, 0.7], 0.19, 0.15);
      for (const side of [1, -1]) {
        for (let i = 0; i < 4; i++) {
          s.add(SPH_LO, hair, H(0.46 * side, -0.2 - i * 0.14, 0.04), 0.105 - i * 0.012);
        }
        s.add(SPH_LO, L.trim, H(0.46 * side, -0.74, 0.04), 0.05);
        s.add(CONE, hair, H(0.46 * side, -0.84, 0.04), [0.06, 0.14, 0.06], [Math.PI, 0, 0]);
      }
      break;
    }
    case "pony": {
      bangs([-0.8, -0.4, 0, 0.4, 0.8], [0.2, 0.24, 0.18, 0.24, 0.2], 0.14, tip);
      for (const side of [1, -1]) {
        spike(s, H(0.45 * side, -0.05, -0.05), 1.4 * side, -1.2, 0.3, 0.09, hair);
      }
      tailPivot = H(0, 0.34, 0.36);
      s.add(SPH_LO, L.trim, tailPivot, 0.105);
      tail.add(SPH_LO, hair, [0, 0.02, 0.1], 0.13);
      tail.add(SPH, hair, [0, -0.36, 0.2], [0.15, 0.42, 0.13]);
      tail.add(CONE, tip, [0, -0.82, 0.2], [0.09, 0.22, 0.08], [Math.PI, 0, 0]);
      break;
    }
    case "bob": {
      s.add(SPH, hair, H(0, -0.1, 0.11), [0.56, 0.42, 0.52]);
      for (const phi of [-0.75, -0.38, 0, 0.38, 0.75]) {
        s.add(SPH_LO, hair, surf(phi, 0.2, 1.04), [0.13, 0.11, 0.05], [0, -phi, 0]);
      }
      for (let i = 0; i <= 8; i++) {
        const phi = 1.15 + (i * (TAU - 2.3)) / 8;
        s.add(
          SPH_LO,
          i % 2 ? tip : hair,
          [0.53 * Math.sin(phi), HEAD_Y - 0.38, 0.11 - 0.5 * Math.cos(phi)],
          0.1,
        );
      }
      break;
    }
    case "leafy": {
      s.add(SPH, hair, H(0, -0.04, 0.1), [0.55, 0.44, 0.52]);
      bangs([-0.7, -0.3, 0.1, 0.5, 0.85], 0.18, 0.14, tip);
      s.add(cyl(0.02, 0.026, 0.22, 6), "#5a9a3a", H(0, 0.62, 0));
      s.add(SPH_LO, L.trim, H(0.12, 0.75, 0), [0.14, 0.03, 0.07], [0, 0, 0.5]);
      s.add(SPH_LO, L.trim, H(-0.12, 0.75, 0), [0.14, 0.03, 0.07], [0, 0, -0.5]);
      break;
    }
  }

  const horns = () => {
    for (const side of [1, -1]) {
      spike(s, H(0.36 * side, 0.36, 0.02), 1.57 * side, 0.75, 0.3, 0.1, BONE);
      spike(s, H(0.56 * side, 0.56, 0.02), 1.57 * side, 1.35, 0.25, 0.066, BONE);
    }
  };

  switch (L.gear) {
    case "wizard": {
      s.frame(H(0, 0.33, 0.06), [0.3, 0, 0.06]);
      s.add(cyl(0.6, 0.64, 0.05, 18), g, [0, 0, 0]);
      s.add(torus(0.63, 0.026, TAU, 20), L.trim, [0, 0, 0], 1, [Math.PI / 2, 0, 0]);
      s.add(cyl(0.25, 0.43, 0.36, 14), g, [0, 0.2, 0]);
      s.add(torus(0.4, 0.04), L.metal, [0, 0.09, 0], 1, [Math.PI / 2, 0, 0]);
      s.add(BOX, L.metal, [0, 0.1, -0.42], [0.12, 0.11, 0.04]);
      s.add(BOX, g, [0, 0.1, -0.438], [0.06, 0.055, 0.03]);
      s.add(cyl(0.13, 0.25, 0.3, 12), g, [0, 0.5, 0.05], 1, [0.35, 0, 0]);
      s.add(CONE, g, [0, 0.76, 0.2], [0.13, 0.36, 0.13], [0.95, 0, 0.12]);
      s.add(SPH_LO, L.metal, [0.02, 0.87, 0.35], 0.07);
      s.add(OCTA, L.metal, [0.2, 0.27, -0.27], [0.05, 0.07, 0.03], [0, -0.6, 0]);
      s.frame();
      break;
    }
    case "tiara": {
      s.frame(H(0, 0.27, 0.03), [-0.16, 0, 0]);
      s.add(torus(0.47, 0.028, TAU, 20), L.metal, [0, 0, 0], [1.04, 1, 1], [Math.PI / 2, 0, 0]);
      const hs = [0.09, 0.12, 0.19, 0.12, 0.09];
      [-0.72, -0.36, 0, 0.36, 0.72].forEach((phi, i) => {
        s.add(OCTA, L.glow, [0.48 * Math.sin(phi), hs[i] * 0.8, -0.47 * Math.cos(phi)], [0.046, hs[i], 0.046], [0, -phi, 0]);
      });
      s.add(OCTA, "#ffffff", [0, 0, -0.5], [0.04, 0.05, 0.03]);
      s.frame();
      s.add(OCTA, L.glow, H(0.5, 0.1, -0.12), [0.03, 0.1, 0.1]);
      break;
    }
    case "goggles": {
      s.frame(H(0, 0.25, 0.03), [-0.12, 0, 0]);
      s.add(torus(0.49, 0.035, TAU, 20), g, [0, 0, 0], [1.03, 1, 1], [Math.PI / 2, 0, 0]);
      s.frame();
      for (const side of [1, -1]) {
        const phi = 0.36 * side;
        const p = surf(phi, 0.27, 1.06);
        const rot: V3 = [Math.PI / 2 - 0.3, Math.PI - phi, 0];
        s.add(cyl(0.105, 0.105, 0.07, 12), L.metal, p, 1, rot);
        s.add(cyl(0.078, 0.078, 0.086, 12), "#7fe9ff", p, 1, rot);
      }
      s.add(BOX, L.metal, surf(0, 0.27, 1.05), [0.1, 0.04, 0.04]);
      break;
    }
    case "hood": {
      s.add(SPH, g, H(0, 0.05, 0.16), [0.6, 0.57, 0.6]);
      spike(s, H(0, 0.42, 0.42), Math.PI, 0.55, 0.42, 0.22, g);
      s.add(torus(0.42, 0.035, Math.PI * 1.3, 18), L.trim, H(0, 0.03, -0.3), 1, [0, 0, -0.15 * Math.PI]);
      if (!L.horns) {
        for (const side of [1, -1]) {
          spike(s, H(0.3 * side, 0.5, 0.14), 1.2 * side, 1.15, 0.3, 0.15, g);
          spike(s, H(0.29 * side, 0.5, 0.09), 1.2 * side, 1.15, 0.21, 0.09, L.trim);
        }
      }
      break;
    }
    case "straw": {
      s.frame(H(0, 0.4, 0.05), [0.25, 0, 0]);
      s.add(CONE, g, [0, 0.13, 0], [0.8, 0.3, 0.8]);
      s.add(torus(0.42, 0.03), L.trim, [0, 0.12, 0], 1, [Math.PI / 2, 0, 0]);
      s.add(SPH_LO, L.trim, [0, 0.29, 0], 0.05);
      s.frame();
      break;
    }
    case "beret": {
      s.frame(H(-0.04, 0.42, 0.06), [0.2, 0, -0.18]);
      s.add(SPH, g, [0, 0.05, 0], [0.52, 0.17, 0.52]);
      s.add(torus(0.4, 0.035), L.trim, [0, -0.03, 0], 1, [Math.PI / 2, 0, 0]);
      s.add(SPH_LO, L.trim, [0, 0.22, 0], 0.05);
      s.add(SPH_LO, "#ffffff", [0.42, 0.3, 0.1], [0.07, 0.34, 0.025], [0.3, 0, -0.5]);
      s.add(cyl(0.01, 0.012, 0.6, 5), L.trim, [0.42, 0.3, 0.1], 1, [0.3, 0, -0.5]);
      s.frame();
      break;
    }
    case "flowers": {
      for (let i = 0; i < 7; i++) {
        const phi = (i * TAU) / 7 + 0.3;
        const p: V3 = [0.465 * Math.sin(phi), HEAD_Y + 0.34, 0.03 - 0.465 * Math.cos(phi)];
        s.add(DODE, i % 2 ? g : "#ffffff", p, [0.09, 0.055, 0.09]);
        s.add(SPH_LO, "#ffd84a", [p[0], p[1] + 0.045, p[2]], 0.036);
        const q = phi + TAU / 14;
        s.add(SPH_LO, "#5fae4a", [0.47 * Math.sin(q), HEAD_Y + 0.33, 0.03 - 0.47 * Math.cos(q)], [0.075, 0.02, 0.04], [0, -q, 0]);
      }
      break;
    }
    case "horns":
      horns();
      break;
  }
  if (L.horns) horns();

  return { head: s, tail, tailPivot };
}

function sculptFace(L: Look) {
  const open = new Sculpt();
  const closed = new Sculpt();
  const happy = new Sculpt();
  const hurt = new Sculpt();
  const irisLight = mix(L.iris, "#ffffff", 0.5);
  for (const side of [1, -1]) {
    const phi = 0.4 * side;
    const p = surf(phi, -0.03, 0.99);
    const rot: V3 = [0, -phi, 0];
    open.frame(p, rot);
    open.add(SPH_LO, "#ffffff", [0, 0, 0], [0.105, 0.135, 0.03]);
    open.add(SPH_LO, L.iris, [0, -0.012, -0.014], [0.082, 0.108, 0.028]);
    open.add(SPH_LO, irisLight, [0, -0.055, -0.02], [0.058, 0.05, 0.026]);
    open.add(SPH_LO, INK, [0, 0, -0.026], [0.046, 0.066, 0.026]);
    open.add(SPH_LO, "#ffffff", [0.034, 0.052, -0.045], [0.03, 0.034, 0.016]);
    open.add(SPH_LO, "#ffffff", [-0.032, -0.05, -0.045], [0.015, 0.016, 0.012]);
    if (L.angry) {
      open.add(BOX, INK, [0, 0.098, -0.035], [0.25, 0.06, 0.03], [0, 0, 0.42 * side]);
    } else {
      open.add(torus(0.108, 0.02, Math.PI * 0.9, 10), INK, [0, 0, -0.008], [1, 1.25, 1], [0, 0, Math.PI * 0.05]);
      open.add(CONE, INK, [0.118 * side, 0.05, -0.008], [0.02, 0.075, 0.015], [0, 0, -0.9 * side]);
    }
    closed.frame(p, rot);
    closed.add(torus(0.08, 0.02, Math.PI, 10), INK, [0, 0.03, -0.02], 1, [0, 0, Math.PI]);
    happy.frame(p, rot);
    happy.add(torus(0.08, 0.022, Math.PI, 10), INK, [0, -0.03, -0.02]);
    hurt.frame(p, rot);
    hurt.add(BOX, INK, [0.005 * side, 0.036, -0.02], [0.13, 0.026, 0.02], [0, 0, 0.5 * side]);
    hurt.add(BOX, INK, [0.005 * side, -0.036, -0.02], [0.13, 0.026, 0.02], [0, 0, -0.5 * side]);
  }
  const brow = new Sculpt().add(SPH_LO, mix(L.hair, INK, 0.55), [0, 0, 0], [0.09, L.angry ? 0.032 : 0.022, 0.02]);
  const mouth = new Sculpt().add(SPH_LO, "#8a2f3c", [0, 0, 0], 1);
  return { open, closed, happy, hurt, brow, mouth };
}

// ---------------------------------------------------------------------
// Body parts
// ---------------------------------------------------------------------

function sculptTorso(L: Look): Sculpt {
  const t = new Sculpt();
  const flat: V3 = [Math.PI / 2, 0, 0];
  // A-line robe with hem trim, belt, buckle and front placket
  t.add(cyl(0.185, 0.24, 0.4, 14), L.robe, [0, 0.26, 0]);
  t.add(cyl(0.228, 0.246, 0.1, 14), L.robeDark, [0, 0.108, 0]);
  t.add(torus(0.243, 0.03, TAU, 18), L.trim, [0, 0.06, 0], 1, flat);
  t.add(SPH, L.robe, [0, 0.43, 0], [0.235, 0.15, 0.19]);
  t.add(torus(0.214, 0.028, TAU, 18), L.legs, [0, 0.27, 0], 1, flat);
  t.add(BOX, L.metal, [0, 0.27, -0.228], [0.09, 0.08, 0.04]);
  t.add(BOX, L.trim, [0, 0.165, -0.232], [0.05, 0.13, 0.02], [0.135, 0, 0]);
  t.add(BOX, L.trim, [0, 0.36, -0.203], [0.05, 0.1, 0.02], [0.135, 0, 0]);
  t.add(OCTA, L.glow, [0, 0.4, -0.2], [0.05, 0.062, 0.03]);
  t.add(cyl(0.07, 0.085, 0.1, 8), L.skin, [0, 0.54, 0]);

  if (L.gear === "hood") t.add(SPH, L.gearColor, [0, 0.5, 0.07], [0.31, 0.11, 0.27]);
  switch (L.garb) {
    case "cape":
    case "tatter":
      t.add(torus(0.15, 0.048), L.garbColor, [0, 0.51, 0.01], [1.3, 1.1, 1], flat);
      t.add(SPH_LO, L.metal, [0, 0.49, -0.18], 0.048);
      break;
    case "longcape":
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9;
        t.add(SPH_LO, "#ffffff", [0.2 * Math.sin(a), 0.5, 0.18 * Math.cos(a)], 0.078);
      }
      t.add(OCTA, L.glow, [0, 0.48, -0.22], [0.04, 0.055, 0.03]);
      break;
    case "scarf":
      t.add(torus(0.16, 0.07), L.garbColor, [0, 0.5, 0], [1.1, 1, 1], flat);
      t.add(SPH_LO, L.garbColor, [0.14, 0.47, -0.12], 0.075);
      break;
    case "none":
      t.add(torus(0.15, 0.04), L.trim, [0, 0.51, 0], [1.25, 1.05, 1], flat);
      for (const side of [1, -1]) t.add(DODE, "#8f8a80", [0.27 * side, 0.47, 0], 0.105);
      break;
  }
  return t;
}

function sculptArm(L: Look): Sculpt {
  const a = new Sculpt();
  a.add(SPH_LO, L.robe, [0, -0.02, 0], [0.1, 0.09, 0.1]);
  a.add(cyl(0.068, 0.115, 0.3, 10), L.robe, [0, -0.16, 0]);
  a.add(torus(0.113, 0.026, TAU, 12), L.trim, [0, -0.31, 0], 1, [Math.PI / 2, 0, 0]);
  a.add(SPH_LO, L.skin, [0, -0.37, 0], 0.09);
  a.add(SPH_LO, L.skin, [0, -0.36, -0.075], 0.04);
  return a;
}

function sculptLeg(L: Look): Sculpt {
  const g = new Sculpt();
  g.add(cyl(0.095, 0.085, 0.26, 10), L.legs, [0, -0.13, 0]);
  g.add(torus(0.088, 0.02, TAU, 10), L.trim, [0, -0.13, 0], 1, [Math.PI / 2, 0, 0]);
  g.add(cyl(0.12, 0.105, 0.075, 10), L.trim, [0, -0.25, 0]);
  g.add(cyl(0.1, 0.115, 0.1, 10), L.boots, [0, -0.31, 0]);
  g.add(SPH_LO, L.boots, [0, -0.35, -0.06], [0.12, 0.088, 0.2]);
  g.add(CONE, L.boots, [0, -0.3, -0.26], [0.058, 0.14, 0.058], [-1.0, 0, 0]);
  g.add(SPH_LO, mix(L.boots, INK, 0.5), [0, -0.412, -0.06], [0.125, 0.03, 0.205]);
  return g;
}

function sculptCape(L: Look): Sculpt {
  const c = new Sculpt();
  if (L.garb === "none") return c;
  if (L.garb === "scarf") {
    c.add(SPH_LO, L.garbColor, [0.09, -0.3, 0.07], [0.09, 0.34, 0.03], [0, 0, -0.1]);
    c.add(SPH_LO, L.garbInner, [0.11, -0.6, 0.07], [0.07, 0.06, 0.032]);
    c.add(SPH_LO, L.garbColor, [-0.07, -0.24, 0.09], [0.08, 0.27, 0.03], [0, 0, 0.12]);
    c.add(SPH_LO, L.garbInner, [-0.1, -0.48, 0.09], [0.06, 0.05, 0.032]);
    return c;
  }
  const len = L.garb === "cape" ? 0.5 : L.garb === "longcape" ? 0.7 : 0.76;
  const rb = L.garb === "cape" ? 0.4 : 0.45;
  const z = -0.1;
  c.add(cyl(0.22, rb, len, 12, true, -1.7, 3.4), L.garbColor, [0, 0.02 - len / 2, z]);
  c.add(cyl(0.205, rb - 0.016, len, 12, true, -1.7, 3.4), L.garbInner, [0, 0.02 - len / 2, z]);
  for (let i = 0; i <= 8; i++) {
    const a = -1.6 + (i * 3.2) / 8;
    const p: V3 = [rb * Math.sin(a), 0.02 - len, z + rb * Math.cos(a)];
    if (L.garb === "tatter") {
      c.add(CONE, L.garbColor, [p[0], p[1] - 0.06 - (i % 2) * 0.03, p[2]], [0.075, 0.2, 0.03], [Math.PI, -a, 0]);
    } else if (L.garb === "longcape") {
      c.add(SPH_LO, "#ffffff", p, 0.058);
    } else if (i % 2 === 0) {
      c.add(SPH_LO, L.trim, p, 0.03);
    }
  }
  return c;
}

function sculptStaff(L: Look): { staff: Sculpt; glow: Sculpt; glowPos: V3 } {
  const w = new Sculpt();
  const glow = new Sculpt();
  const flat: V3 = [Math.PI / 2, 0, 0];
  const club = L.staff === "club";
  const wood =
    L.staff === "crystal" ? "#e3edf7" : L.staff === "moon" ? "#3d3152" : club ? "#5a4636" : "#8a5a30";
  const top = club ? 0.5 : 1.02;
  const hot = mix(L.glow, "#ffffff", 0.55);
  let glowPos: V3 = [0, top + 0.2, 0];

  w.add(cyl(0.026, 0.032, top + 0.44, 8), wood, [0, (top - 0.44) / 2, 0]);
  w.add(torus(0.038, 0.014, TAU, 10), L.trim, [0, 0.03, 0], 1, flat);
  w.add(torus(0.038, 0.014, TAU, 10), L.trim, [0, 0.11, 0], 1, flat);

  switch (L.staff) {
    case "orb": {
      w.add(cyl(0.12, 0.04, 0.1, 10), L.metal, [0, top + 0.03, 0]);
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        w.add(CONE, L.metal, [0.13 * Math.sin(a), top + 0.16, 0.13 * Math.cos(a)], [0.03, 0.2, 0.03]);
      }
      glow.add(SPH, L.glow, [0, 0, 0], 0.13);
      glow.add(CONE, hot, [0, 0.17, 0], [0.08, 0.2, 0.08]);
      glow.add(CONE, hot, [0.07, 0.1, 0], [0.04, 0.12, 0.04], [0, 0, -0.5]);
      glow.add(CONE, hot, [-0.07, 0.1, 0], [0.04, 0.12, 0.04], [0, 0, 0.5]);
      glowPos = [0, top + 0.21, 0];
      break;
    }
    case "crystal": {
      w.add(torus(0.07, 0.022, TAU, 10), L.metal, [0, top, 0], 1, flat);
      glow.add(OCTA, L.glow, [0, 0, 0], [0.11, 0.27, 0.11]);
      glow.add(OCTA, hot, [0.15, -0.06, 0], [0.045, 0.11, 0.045], [0, 0, -0.35]);
      glow.add(OCTA, hot, [-0.15, -0.06, 0], [0.045, 0.11, 0.045], [0, 0, 0.35]);
      glowPos = [0, top + 0.29, 0];
      break;
    }
    case "bolt": {
      w.add(cyl(0.055, 0.03, 0.08, 8), L.metal, [0, top, 0]);
      for (const side of [1, -1]) {
        w.add(BOX, L.metal, [0.13 * side, top + 0.17, 0], [0.03, 0.28, 0.03], [0, 0, -0.32 * side]);
      }
      glow.add(BOX, L.glow, [0.03, 0.12, 0], [0.075, 0.18, 0.04], [0, 0, -0.55]);
      glow.add(BOX, L.glow, [-0.015, 0, 0], [0.075, 0.18, 0.04], [0, 0, 0.55]);
      glow.add(BOX, L.glow, [0.03, -0.12, 0], [0.075, 0.18, 0.04], [0, 0, -0.55]);
      glowPos = [0, top + 0.24, 0];
      break;
    }
    case "moon": {
      w.add(torus(0.17, 0.035, Math.PI * 1.35, 16), L.metal, [0, top + 0.2, 0], 1, [0, 0, -1.175 * Math.PI]);
      glow.add(SPH, L.glow, [0, 0, 0], 0.085);
      glowPos = [0, top + 0.23, 0];
      break;
    }
    case "rock": {
      w.add(DODE, "#8f8a80", [0, top + 0.12, 0], 0.14);
      w.add(SPH_LO, L.trim, [0.11, top + 0.02, 0], [0.09, 0.025, 0.045], [0, 0, 0.5]);
      glow.add(OCTA, L.glow, [0, 0, 0], [0.05, 0.075, 0.05]);
      glowPos = [0, top + 0.31, 0];
      break;
    }
    case "fan": {
      for (const k of [-1, 0, 1]) {
        w.add(SPH_LO, "#ffffff", [k * 0.1, top + 0.2 - Math.abs(k) * 0.03, 0], [0.06, 0.24, 0.02], [0, 0, -0.45 * k]);
      }
      glow.add(SPH_LO, L.glow, [0, 0, 0], 0.055);
      glowPos = [0, top + 0.02, 0];
      break;
    }
    case "sprout": {
      w.add(torus(0.09, 0.028, Math.PI * 1.5, 12), wood, [0.09, top, 0]);
      w.add(SPH_LO, L.trim, [-0.08, top - 0.06, 0], [0.1, 0.025, 0.05], [0, 0, 0.6]);
      w.add(SPH_LO, L.trim, [0.02, top - 0.16, 0], [0.09, 0.025, 0.045], [0, 0, -0.6]);
      glow.add(SPH_LO, L.glow, [0, 0, 0], 0.075);
      glowPos = [0.09, top, 0];
      break;
    }
    case "drop": {
      w.add(torus(0.12, 0.022, TAU, 14), L.metal, [0, top + 0.15, 0]);
      glow.add(SPH, L.glow, [0, 0, 0], 0.09);
      glow.add(CONE, L.glow, [0, 0.12, 0], [0.066, 0.15, 0.066]);
      glowPos = [0, top + 0.13, 0];
      break;
    }
    case "club": {
      w.add(DODE, "#4a4458", [0, top + 0.1, 0], 0.15);
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5;
        spike(w, [0.1 * Math.sin(a), top + 0.1, -0.1 * Math.cos(a)], a, 0.2, 0.14, 0.045, BONE);
      }
      spike(w, [0, top + 0.2, 0], 0, 1.57, 0.14, 0.045, BONE);
      glow.add(OCTA, L.glow, [0, 0, 0], [0.04, 0.05, 0.04]);
      glowPos = [0, top - 0.08, 0];
      break;
    }
  }
  return { staff: w, glow, glowPos };
}

// ---------------------------------------------------------------------
// Blueprints (geometry is built once per look and shared)
// ---------------------------------------------------------------------

interface Blueprint {
  head: THREE.BufferGeometry;
  headLine: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  torsoLine: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  armLine: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  legLine: THREE.BufferGeometry;
  cape: THREE.BufferGeometry | null;
  tail: THREE.BufferGeometry | null;
  tailPivot: V3;
  staff: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  glowPos: V3;
  eyes: Record<EyeShape, THREE.BufferGeometry>;
  brow: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
}

const blueprints = new Map<string, Blueprint>();

function blueprint(L: Look): Blueprint {
  const cached = blueprints.get(L.key);
  if (cached) return cached;
  const h = sculptHead(L);
  const face = sculptFace(L);
  const cape = sculptCape(L);
  const st = sculptStaff(L);
  const head = h.head.build();
  const torso = sculptTorso(L).build();
  const arm = sculptArm(L).build();
  const leg = sculptLeg(L).build();
  const bp: Blueprint = {
    head,
    headLine: outlineOf(head, 0.022),
    torso,
    torsoLine: outlineOf(torso, 0.02),
    arm,
    armLine: outlineOf(arm, 0.018),
    leg,
    legLine: outlineOf(leg, 0.018),
    cape: cape.empty ? null : cape.build(),
    tail: h.tail.empty ? null : h.tail.build(),
    tailPivot: h.tailPivot,
    staff: st.staff.build(),
    glow: st.glow.build(),
    glowPos: st.glowPos,
    eyes: {
      open: face.open.build(),
      closed: face.closed.build(),
      happy: face.happy.build(),
      hurt: face.hurt.build(),
    },
    brow: face.brow.build(),
    mouth: face.mouth.build(),
  };
  blueprints.set(L.key, bp);
  return bp;
}

// ---------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------

export interface Rig {
  look: Look;
  root: THREE.Group;
  hips: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  cape: THREE.Group | null;
  tail: THREE.Group | null;
  weapon: THREE.Group;
  glow: THREE.Mesh;
  eyes: Record<EyeShape, THREE.Mesh>;
  browP: THREE.Mesh;
  browM: THREE.Mesh;
  mouth: THREE.Mesh;
  lit: THREE.MeshToonMaterial;
  // animation state — the game sets stride/dash/mood and fires the triggers
  phase: number;
  walk: number;
  gait: number;
  dashK: number;
  stride: number;
  dash: number;
  squash: number;
  cast: number;
  skill: number;
  hurt: number;
  attack: number;
  blink: number;
  blinkIn: number;
  mood: Mood;
}

const GRADIENT = (() => {
  const t = new THREE.DataTexture(new Uint8Array([98, 140, 174, 194]), 4, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const UNLIT = new THREE.MeshBasicMaterial({ vertexColors: true });
const LINE = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** `lite` rigs (enemies) skip the limb outlines to save draw calls. */
export function makeRig(L: Look, lite = false): Rig {
  const bp = blueprint(L);
  const lit = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: GRADIENT,
    side: THREE.DoubleSide,
  });

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const part = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    line?: THREE.BufferGeometry | null,
    shadow = false,
  ) => {
    const m = new THREE.Mesh(geo, lit);
    m.castShadow = shadow;
    parent.add(m);
    if (line) parent.add(new THREE.Mesh(line, LINE));
    return m;
  };
  const limbLine = (g: THREE.BufferGeometry) => (lite ? null : g);
  const flatPart = (parent: THREE.Object3D, geo: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(geo, UNLIT);
    parent.add(m);
    return m;
  };

  const root = new THREE.Group();
  const model = group(root);
  model.scale.setScalar((L.scale ?? 1) * MODEL_SCALE);
  const hips = group(model);
  const legR = group(hips, 0.135, HIP, 0);
  const legL = group(hips, -0.135, HIP, 0);
  part(legR, bp.leg, limbLine(bp.legLine));
  part(legL, bp.leg, limbLine(bp.legLine));

  const body = group(hips, 0, HIP, 0);
  part(body, bp.torso, bp.torsoLine, true);
  const armR = group(body, 0.25, 0.42, 0);
  const armL = group(body, -0.25, 0.42, 0);
  part(armR, bp.arm, limbLine(bp.armLine));
  part(armL, bp.arm, limbLine(bp.armLine));

  const weapon = group(armR, 0, -0.37, -0.03);
  part(weapon, bp.staff);
  const glow = flatPart(weapon, bp.glow);
  glow.position.set(bp.glowPos[0], bp.glowPos[1], bp.glowPos[2]);

  let cape: THREE.Group | null = null;
  if (bp.cape) {
    cape = group(body, 0, 0.5, 0.1);
    part(cape, bp.cape, null, true);
  }

  const head = group(body, 0, 0.56, 0);
  part(head, bp.head, bp.headLine, true);
  let tail: THREE.Group | null = null;
  if (bp.tail) {
    tail = group(head, bp.tailPivot[0], bp.tailPivot[1], bp.tailPivot[2]);
    part(tail, bp.tail, null, true);
  }
  const eyes = {
    open: flatPart(head, bp.eyes.open),
    closed: flatPart(head, bp.eyes.closed),
    happy: flatPart(head, bp.eyes.happy),
    hurt: flatPart(head, bp.eyes.hurt),
  };
  eyes.closed.visible = eyes.happy.visible = eyes.hurt.visible = false;
  const brow = (side: number) => {
    const m = flatPart(head, bp.brow);
    const p = surf(0.4 * side, 0.17, 1.0);
    m.position.set(p[0], p[1], p[2]);
    m.rotation.order = "YXZ";
    m.rotation.y = -0.4 * side;
    return m;
  };
  const browP = brow(1);
  const browM = brow(-1);
  const mouth = flatPart(head, bp.mouth);
  mouth.position.set(0, HEAD_Y - 0.21, -0.432);

  return {
    look: L,
    root,
    hips,
    body,
    head,
    armL,
    armR,
    legL,
    legR,
    cape,
    tail,
    weapon,
    glow,
    eyes,
    browP,
    browM,
    mouth,
    lit,
    phase: Math.random() * TAU,
    walk: Math.random() * TAU,
    gait: 0,
    dashK: 0,
    stride: 0,
    dash: 0,
    squash: 0,
    cast: 0,
    skill: 0,
    hurt: 0,
    attack: 0,
    blink: 0,
    blinkIn: 1 + Math.random() * 3,
    mood: "idle",
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Drives every joint, the face and the glow from the rig's state. */
export function animateRig(r: Rig, dt: number, t: number): void {
  const ease = (k: number) => 1 - Math.exp(-k * dt);
  r.gait += (r.stride - r.gait) * ease(12);
  r.dashK += (r.dash - r.dashK) * ease(20);
  r.squash = Math.max(0, r.squash - dt * 5);
  r.cast = Math.max(0, r.cast - dt / 0.3);
  r.skill = Math.max(0, r.skill - dt / 0.75);
  r.hurt = Math.max(0, r.hurt - dt / 0.4);
  r.attack = Math.max(0, r.attack - dt / 0.42);
  r.walk += dt * (10 + r.dashK * 6);

  const g = r.gait;
  const d = r.dashK;
  const s = Math.sin(r.walk);
  const c = Math.cos(r.walk);
  const breathe = Math.sin(t * 2.3 + r.phase);
  const win = r.mood === "win";
  const lose = r.mood === "lose";
  const ck = r.cast;
  const sp = r.skill > 0 ? 1 - r.skill : 0; // skill progress 0 → 1
  const up = r.skill > 0 ? Math.sin(Math.PI * Math.min(1, sp * 1.5)) : 0; // arms raised
  const jump = r.skill > 0 ? Math.sin(Math.PI * sp) * 0.34 : 0;
  const hop = win ? Math.abs(Math.sin(t * 7 + r.phase)) * 0.36 : 0;
  const at = r.attack > 0 ? 1 - r.attack : 0; // enemy swing progress
  const lunge = r.attack > 0 ? Math.sin(Math.PI * at) : 0;

  // Hips: bounce, jumps, squash and stretch
  r.hips.position.y = breathe * 0.012 + Math.abs(s) * 0.05 * g + jump + hop - r.squash * 0.04;
  r.hips.position.z = -lunge * 0.26;
  r.hips.scale.set(1 + r.squash * 0.13, 1 - r.squash * 0.15, 1 + r.squash * 0.13);

  // Torso: lean into the run, twist with the steps, twirl on the skill
  r.body.rotation.x = -(0.1 * g + 0.5 * d) + r.hurt * 0.28 - lunge * 0.3;
  r.body.rotation.y = s * 0.1 * g + ck * 0.3 + (r.skill > 0 ? sp * TAU : 0);
  r.body.rotation.z = c * 0.04 * g;

  // Legs
  const swing = s * 0.85 * g * (1 - d);
  r.legR.rotation.x = swing - d * 0.75 + hop * 0.5;
  r.legL.rotation.x = -swing + d * 0.95 - hop * 0.3;

  // Arms: the right hand holds the staff
  let rx = -s * 0.32 * g - d * 0.5 + 0.22;
  let rz = 0.55 + breathe * 0.02;
  let lx = s * 0.7 * g - d * 1.1 - 0.05;
  let lz = -0.28 - breathe * 0.02;
  let tilt = -0.12; // staff lean (negative = forwards)
  rx = lerp(rx, 1.55, ck);
  rz = lerp(rz, 0.05, ck);
  lx = lerp(lx, -0.55, ck * 0.7);
  tilt = lerp(tilt, -1.0, ck);
  rx = lerp(rx, 2.9, up);
  lx = lerp(lx, 2.9, up);
  rz = lerp(rz, 0.38, up);
  lz = lerp(lz, -0.38, up);
  tilt = lerp(tilt, 0, up);
  if (r.attack > 0) {
    rx = at < 0.4 ? lerp(rx, 2.8, at / 0.4) : lerp(2.8, 0.8, (at - 0.4) / 0.6);
    tilt = at < 0.4 ? lerp(tilt, 0.3, at / 0.4) : lerp(0.3, -1.3, (at - 0.4) / 0.6);
  }
  rx = lerp(rx, -0.7, r.hurt * 0.6);
  lx = lerp(lx, -0.7, r.hurt * 0.6);
  if (win) {
    rx = 2.75 + Math.sin(t * 9) * 0.22;
    lx = 2.75 - Math.sin(t * 9) * 0.22;
    rz = 0.42;
    lz = -0.42;
    tilt = 0;
  } else if (lose) {
    rx = 0.3;
    lx = 0.3;
    rz = 1.1;
    lz = -1.1;
  }
  r.armR.rotation.set(rx, 0, rz);
  r.armL.rotation.set(lx, 0, lz);
  r.weapon.rotation.set(tilt - rx, 0, -rz - 0.3);

  // Head: tilted up towards the camera, nods and looks around
  r.head.rotation.x = 0.16 + 0.1 * g + 0.38 * d - r.hurt * 0.3 + (win ? 0.18 : 0) + lunge * 0.2;
  r.head.rotation.y = Math.sin(t * 0.7 + r.phase) * 0.14 * (1 - g) * (r.skill > 0 || lose ? 0 : 1);
  r.head.rotation.z = -c * 0.05 * g + Math.sin(t * 1.1 + r.phase) * 0.03;

  // Secondary motion: cape and hair trail behind
  if (r.cape) {
    r.cape.rotation.x = -(0.1 + 0.5 * g + 0.6 * d + jump * 1.4 + hop * 0.8 + Math.sin(t * 5.5 + r.phase) * 0.05 * (0.4 + g));
    r.cape.rotation.z = c * 0.06 * g;
  }
  if (r.tail) {
    r.tail.rotation.x = -(0.04 + 0.34 * g + 0.5 * d + jump + hop * 0.6) + Math.sin(t * 4.2 + r.phase) * 0.04;
    r.tail.rotation.z = s * 0.08 * g;
  }

  // Face
  r.blinkIn -= dt;
  if (r.blinkIn <= 0) {
    r.blink = 0.13;
    r.blinkIn = 2 + Math.random() * 3.5;
  }
  r.blink = Math.max(0, r.blink - dt);
  let eye: EyeShape = "open";
  if (lose) eye = "closed";
  else if (win) eye = "happy";
  else if (r.hurt > 0.25) eye = "hurt";
  else if (r.blink > 0) eye = "closed";
  r.eyes.open.visible = eye === "open";
  r.eyes.closed.visible = eye === "closed";
  r.eyes.happy.visible = eye === "happy";
  r.eyes.hurt.visible = eye === "hurt";

  const effort = Math.max(ck, up, lunge);
  const frown = (r.look.angry ? 0.45 : 0) + effort * 0.32 - r.hurt * 0.5 - (win ? 0.25 : 0);
  const lift = r.hurt * 0.03 + (win ? 0.03 : 0);
  r.browP.rotation.z = frown;
  r.browM.rotation.z = -frown;
  r.browP.position.y = r.browM.position.y = HEAD_Y + 0.17 + lift;

  const open = lose ? 0.15 : Math.max(effort, r.hurt, win ? 0.85 : 0);
  r.mouth.scale.set(lerp(0.052, win ? 0.08 : 0.044, open), lerp(0.017, 0.062, open), 0.02);

  // Staff glow pulses and flares when casting
  r.glow.scale.setScalar(1 + Math.sin(t * 4 + r.phase) * 0.07 + ck * 0.3 + up * 0.5);
  r.glow.rotation.y = t * 1.5 + r.phase;
}
