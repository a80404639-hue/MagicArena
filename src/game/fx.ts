import * as THREE from "three";
import type { SpellStyle } from "./looks";

/**
 * Magic effects: a small particle system plus the per-element look of
 * projectiles, trails, impacts, skill bursts and idle auras.
 */

type Kind = "dot" | "shard" | "spark" | "leaf" | "rock" | "ring" | "spike" | "beam";

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: number;
  life: number;
  max: number;
  size: number;
  gravity: number;
  kind: Kind;
  a: number;
  b: number;
}

const GEO: Record<Kind, THREE.BufferGeometry> = {
  dot: new THREE.SphereGeometry(1, 8, 6),
  shard: new THREE.OctahedronGeometry(1),
  spark: new THREE.OctahedronGeometry(1),
  leaf: new THREE.SphereGeometry(1, 8, 5),
  rock: new THREE.DodecahedronGeometry(1),
  ring: new THREE.RingGeometry(0.84, 1, 40).rotateX(-Math.PI / 2),
  spike: new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
  beam: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
};

const TAU = Math.PI * 2;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const V = new THREE.Vector3();
const W = new THREE.Vector3();

export class Fx {
  private list: Particle[] = [];
  private mats = new Map<string, THREE.MeshBasicMaterial>();
  private parent: THREE.Object3D;

  constructor(parent: THREE.Object3D) {
    this.parent = parent;
  }

  private mat(color: string): THREE.MeshBasicMaterial {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color });
      this.mats.set(color, m);
    }
    return m;
  }

  spawn(
    kind: Kind,
    pos: THREE.Vector3,
    vel: THREE.Vector3 | null,
    color: string,
    size: number,
    life: number,
    gravity = 0,
    a = 0,
    b = 0,
  ): void {
    if (this.list.length > 460) return;
    const material =
      kind === "ring"
        ? new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        : this.mat(color);
    const mesh = new THREE.Mesh(GEO[kind], material);
    mesh.position.copy(pos);
    if (kind === "beam") mesh.rotation.z = b;
    else if (kind !== "ring" && kind !== "spike") mesh.rotation.set(rnd(3), rnd(3), rnd(3));
    this.parent.add(mesh);
    const p: Particle = {
      mesh,
      vel: vel ? vel.clone() : new THREE.Vector3(),
      spin: rnd(9),
      life,
      max: life,
      size,
      gravity,
      kind,
      a,
      b,
    };
    this.list.push(p);
    this.shape(p);
  }

  burst(
    kind: Kind,
    pos: THREE.Vector3,
    color: string,
    count: number,
    speed: number,
    size: number,
    life: number,
    gravity = -7,
  ): void {
    const origin = pos.clone();
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.set(rnd(), Math.random() * 1.3, rnd())
        .normalize()
        .multiplyScalar(speed * (0.5 + Math.random() * 0.6));
      this.spawn(kind, origin, v, color, size * (0.6 + Math.random() * 0.7), life * (0.7 + Math.random() * 0.5), gravity);
    }
  }

  /** Flat ring on the ground that grows from r0 to r1 while fading. */
  ring(pos: THREE.Vector3, color: string, r0: number, r1: number, life: number, y = 0.06): void {
    V.set(pos.x, y, pos.z);
    this.spawn("ring", V, null, color, 1, life, 0, r0, r1);
  }

  private shape(p: Particle): void {
    const k = p.life / p.max; // 1 → 0
    const m = p.mesh;
    switch (p.kind) {
      case "ring": {
        const r = p.a + (p.b - p.a) * (1 - k * k);
        m.scale.set(r, 1, r);
        (m.material as THREE.MeshBasicMaterial).opacity = k;
        break;
      }
      case "spike": {
        const h = Math.sqrt(Math.max(0, Math.sin(Math.PI * (1 - k))));
        m.scale.set(p.size * 0.5, Math.max(0.001, p.size * h), p.size * 0.5);
        break;
      }
      case "beam": {
        const w = p.size * (0.5 + Math.random());
        m.scale.set(w, p.a, w);
        break;
      }
      case "leaf": {
        const s = p.size * Math.min(1, k * 2.5);
        m.scale.set(s, s * 0.22, s * 0.55);
        break;
      }
      case "spark": {
        const s = Math.max(0.001, p.size * k);
        m.scale.set(s * 0.2, s * 0.2, s * 1.5);
        break;
      }
      case "shard": {
        const s = Math.max(0.001, p.size * Math.min(1, k * 2));
        m.scale.set(s * 0.5, s * 1.3, s * 0.5);
        break;
      }
      default:
        m.scale.setScalar(Math.max(0.001, p.size * k));
    }
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.parent.remove(p.mesh);
        if (p.kind === "ring") (p.mesh.material as THREE.Material).dispose();
        this.list.splice(i, 1);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.kind === "leaf" || p.kind === "shard" || p.kind === "rock") {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * 0.7 * dt;
      }
      this.shape(p);
    }
  }

  clear(): void {
    for (const p of this.list) {
      this.parent.remove(p.mesh);
      if (p.kind === "ring") (p.mesh.material as THREE.Material).dispose();
    }
    this.list.length = 0;
  }
}

// ---------------------------------------------------------------------
// Projectiles
// ---------------------------------------------------------------------

export interface ShotVis {
  obj: THREE.Group;
  spin: THREE.Object3D | null;
  axis: "x" | "y" | "z";
  rate: number;
  flick: THREE.Object3D[];
  mats: THREE.Material[];
  r: number;
}

const S = new THREE.SphereGeometry(1, 14, 10);
const OCT = new THREE.OctahedronGeometry(1);
const DOD = new THREE.DodecahedronGeometry(1);
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const CONE_Z = new THREE.ConeGeometry(1, 1, 8).rotateX(Math.PI / 2); // tip towards +Z (backwards)
const HOOP = new THREE.TorusGeometry(1, 0.07, 6, 20);
const ARC = new THREE.TorusGeometry(1, 0.17, 5, 12, Math.PI * 1.1).rotateX(Math.PI / 2);

const basic = (color: string, opts: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, ...opts });
const facet = (color: string, glow: number) =>
  new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow, flatShading: true });

/** Builds the projectile for a spell. The model points towards −Z. */
export function makeShot(st: SpellStyle, r: number): ShotVis {
  const obj = new THREE.Group();
  const mats: THREE.Material[] = [];
  const flick: THREE.Object3D[] = [];
  let spin: THREE.Object3D | null = null;
  let axis: "x" | "y" | "z" = "z";
  let rate = 0;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = obj) => {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    if (!mats.includes(mat)) mats.push(mat);
    return m;
  };

  switch (st.kind) {
    case "fireball": {
      const shell = basic(st.shell);
      const core = basic(st.core);
      const tail = basic(st.trail);
      add(S, shell).scale.setScalar(r);
      const c = add(S, core);
      c.scale.setScalar(r * 0.68);
      c.position.z = -r * 0.5;
      const t1 = add(CONE_Z, tail);
      t1.scale.set(r * 0.85, r * 0.85, r * 2.2);
      t1.position.z = r * 1.2;
      const t2 = add(CONE_Z, shell);
      t2.scale.set(r * 0.5, r * 0.5, r * 1.5);
      t2.position.set(r * 0.4, r * 0.3, r * 0.9);
      flick.push(t1, t2);
      break;
    }
    case "shard": {
      const ice = facet(st.shell, 0.45);
      const bright = facet(st.core, 0.6);
      const inner = new THREE.Group();
      obj.add(inner);
      add(OCT, ice, inner).scale.set(r * 0.55, r * 0.55, r * 1.9);
      for (const side of [1, -1]) {
        const m = add(OCT, bright, inner);
        m.scale.set(r * 0.26, r * 0.26, r * 1.0);
        m.position.set(r * 0.6 * side, 0, r * 0.5);
      }
      spin = inner;
      rate = 9;
      break;
    }
    case "bolt": {
      const sh = basic(st.shell);
      const core = basic(st.core);
      add(OCT, sh).scale.set(r * 0.6, r * 0.6, r * 1.7);
      const b = add(OCT, core);
      b.scale.set(r * 0.32, r * 0.32, r * 1.2);
      b.position.z = -r * 0.3;
      for (let i = 0; i < 3; i++) {
        const seg = add(CUBE, i === 1 ? core : sh);
        seg.scale.set(r * 0.24, r * 0.24, r * 1.15);
        seg.position.z = r * (1.4 + i * 0.95);
        flick.push(seg);
      }
      break;
    }
    case "orb": {
      add(S, basic(st.core)).scale.setScalar(r * 0.9);
      add(S, basic(st.shell, { side: THREE.BackSide })).scale.setScalar(r * 1.14);
      const hoop = add(HOOP, basic(st.spark));
      hoop.scale.setScalar(r * 1.5);
      hoop.rotation.x = 1.1;
      spin = hoop;
      axis = "y";
      rate = 7;
      break;
    }
    case "rock": {
      const stone = facet(st.shell, 0.05);
      const inner = new THREE.Group();
      obj.add(inner);
      add(DOD, stone, inner).scale.setScalar(r * 0.95);
      const peb = add(DOD, facet(st.core, 0.05), inner);
      peb.scale.setScalar(r * 0.4);
      peb.position.set(r * 0.8, r * 0.3, r * 0.6);
      spin = inner;
      axis = "x";
      rate = -9;
      break;
    }
    case "gust": {
      const inner = new THREE.Group();
      obj.add(inner);
      add(ARC, basic(st.shell), inner).scale.setScalar(r * 1.15);
      const b = add(ARC, basic(st.core), inner);
      b.scale.setScalar(r * 0.75);
      b.rotation.y = Math.PI;
      spin = inner;
      axis = "y";
      rate = 18;
      break;
    }
    case "leaf": {
      const green = facet(st.shell, 0.3);
      const inner = new THREE.Group();
      obj.add(inner);
      add(S, green, inner).scale.set(r * 1.3, r * 0.14, r * 0.55);
      add(S, green, inner).scale.set(r * 0.14, r * 1.3, r * 0.55);
      add(S, basic(st.core)).scale.setScalar(r * 0.42);
      spin = inner;
      rate = 10;
      break;
    }
    case "bubble": {
      const water = basic(st.shell);
      const white = basic(st.spark);
      add(S, water).scale.setScalar(r * 0.95);
      const hl = add(S, white);
      hl.scale.setScalar(r * 0.24);
      hl.position.set(-r * 0.35, r * 0.45, -r * 0.55);
      const d1 = add(S, basic(st.trail));
      d1.scale.setScalar(r * 0.4);
      d1.position.z = r * 1.3;
      const d2 = add(S, water);
      d2.scale.setScalar(r * 0.25);
      d2.position.z = r * 2.0;
      flick.push(d1, d2);
      break;
    }
  }
  const first = obj.children[0];
  first.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { obj, spin, axis, rate, flick, mats, r };
}

export function updateShot(v: ShotVis, st: SpellStyle, dt: number, t: number): void {
  if (v.spin) v.spin.rotation[v.axis] += v.rate * dt;
  const r = v.r;
  if (st.kind === "fireball") {
    v.flick[0].scale.z = r * (1.8 + Math.random() * 1.0);
    v.flick[1].scale.z = r * (1.1 + Math.random() * 0.9);
  } else if (st.kind === "bolt") {
    for (const seg of v.flick) {
      seg.position.x = rnd(r * 0.7);
      seg.position.y = rnd(r * 0.7);
      seg.rotation.set(rnd(0.6), rnd(0.6), 0);
    }
  } else if (st.kind === "bubble") {
    v.flick[0].position.y = Math.sin(t * 14) * r * 0.3;
    v.flick[1].position.y = Math.sin(t * 14 + 1.5) * r * 0.35;
  }
}

export function shotTrail(fx: Fx, st: SpellStyle, pos: THREE.Vector3, r: number): void {
  V.set(pos.x + rnd(r * 0.4), pos.y + rnd(r * 0.4), pos.z + rnd(r * 0.4));
  switch (st.kind) {
    case "fireball":
      fx.spawn("dot", V, W.set(rnd(0.4), 0.9, rnd(0.4)), Math.random() < 0.5 ? st.trail : st.spark, r * 0.6, 0.32, 1.6);
      if (Math.random() < 0.5) fx.spawn("dot", V, null, st.shell, r * 0.75, 0.2);
      break;
    case "shard":
      fx.spawn("shard", V, W.set(rnd(0.5), rnd(0.3), rnd(0.5)), Math.random() < 0.5 ? st.trail : st.shell, r * 0.36, 0.4, -2);
      break;
    case "bolt":
      fx.spawn("spark", V, W.set(rnd(2.4), rnd(2.4), rnd(2.4)), Math.random() < 0.6 ? st.shell : st.spark, r * 0.9, 0.13);
      break;
    case "orb":
      fx.spawn("dot", V, W.set(rnd(0.2), 0.25, rnd(0.2)), st.trail, r * 0.7, 0.45);
      if (Math.random() < 0.4) fx.spawn("dot", V, W.set(rnd(1), rnd(1), rnd(1)), st.spark, r * 0.22, 0.3);
      break;
    case "rock":
      fx.spawn("dot", V, W.set(rnd(0.3), 0.4, rnd(0.3)), st.trail, r * 0.45, 0.3);
      break;
    case "gust":
      fx.spawn("dot", V, null, Math.random() < 0.5 ? st.trail : st.shell, r * 0.3, 0.22);
      break;
    case "leaf":
      fx.spawn("leaf", V, W.set(rnd(0.6), 0.3, rnd(0.6)), Math.random() < 0.75 ? st.trail : st.spark, r * 0.6, 0.45, -1.5);
      break;
    case "bubble":
      fx.spawn("dot", V, W.set(rnd(0.5), 0.2, rnd(0.5)), Math.random() < 0.6 ? st.trail : st.spark, r * 0.32, 0.36, -5);
      break;
  }
}

export function shotImpact(fx: Fx, st: SpellStyle, pos: THREE.Vector3): void {
  switch (st.kind) {
    case "fireball":
      fx.burst("dot", pos, st.shell, 8, 3.4, 0.16, 0.36, -2);
      fx.burst("dot", pos, st.spark, 6, 4.4, 0.09, 0.4, -6);
      fx.ring(pos, st.trail, 0.2, 1.1, 0.3);
      break;
    case "shard":
      fx.burst("shard", pos, st.shell, 8, 3.8, 0.2, 0.45, -8);
      fx.burst("shard", pos, st.core, 4, 2.6, 0.13, 0.4, -6);
      fx.ring(pos, st.core, 0.2, 1.2, 0.4);
      break;
    case "bolt":
      fx.burst("spark", pos, st.shell, 10, 6, 0.5, 0.2, 0);
      fx.burst("spark", pos, st.spark, 5, 5, 0.4, 0.18, 0);
      strike(fx, pos.x, pos.z, st.core, 1.6);
      fx.ring(pos, st.shell, 0.2, 1.0, 0.22);
      break;
    case "orb":
      fx.burst("dot", pos, st.trail, 8, 2.6, 0.2, 0.5, 0);
      fx.burst("dot", pos, st.spark, 6, 3.6, 0.08, 0.4, 0);
      fx.ring(pos, st.shell, 0.2, 1.2, 0.4);
      break;
    case "rock":
      fx.burst("rock", pos, st.shell, 7, 3.6, 0.13, 0.5, -12);
      fx.burst("dot", pos, st.trail, 5, 2, 0.16, 0.35, -1);
      break;
    case "gust":
      fx.ring(pos, st.shell, 0.2, 1.3, 0.3);
      fx.ring(pos, st.core, 0.1, 0.8, 0.25, 0.5);
      fx.burst("dot", pos, st.trail, 7, 3.6, 0.08, 0.3, 0);
      break;
    case "leaf":
      fx.burst("leaf", pos, st.shell, 7, 3.2, 0.26, 0.55, -5);
      fx.burst("leaf", pos, st.spark, 4, 2.6, 0.2, 0.55, -4);
      break;
    case "bubble":
      fx.burst("dot", pos, st.shell, 9, 3.6, 0.11, 0.45, -10);
      fx.burst("dot", pos, st.spark, 4, 2.6, 0.07, 0.4, -8);
      fx.ring(pos, st.trail, 0.2, 1.1, 0.35);
      break;
  }
}

/** A jagged lightning strike from the ground up. */
function strike(fx: Fx, x: number, z: number, color: string, height: number): void {
  let px = x;
  let pz = z;
  const seg = height / 3;
  for (let i = 0; i < 3; i++) {
    const tilt = rnd(0.45);
    V.set(px, i * seg, pz);
    fx.spawn("beam", V, null, color, 0.07, 0.16 + Math.random() * 0.08, 0, seg * 1.12, tilt);
    px -= Math.sin(tilt) * seg;
    pz += rnd(0.08);
  }
}

/** Small flash where a spell leaves the caster. */
export function castFlash(fx: Fx, st: SpellStyle, pos: THREE.Vector3): void {
  const kind: Kind =
    st.kind === "shard" ? "shard" : st.kind === "bolt" ? "spark" : st.kind === "leaf" ? "leaf" : "dot";
  fx.burst(kind, pos, st.spark, 4, 2.2, kind === "spark" ? 0.5 : 0.1, 0.22, 0);
  fx.burst(kind, pos, st.shell, 3, 1.6, kind === "spark" ? 0.4 : 0.12, 0.2, 0);
}

/** The flourish around the caster when the skill (or heal) is used. */
export function skillBurst(fx: Fx, st: SpellStyle, p: THREE.Vector3, heal: boolean): void {
  if (heal) {
    fx.ring(p, st.shell, 0.3, 1.9, 0.6);
    fx.ring(p, st.core, 0.2, 1.2, 0.5);
    for (let i = 0; i < 20; i++) {
      const a = (TAU * i) / 20;
      V.set(p.x + Math.cos(a) * 0.9, 0.15 + Math.random() * 0.4, p.z + Math.sin(a) * 0.9);
      fx.spawn("leaf", V, W.set(0, 2.2 + Math.random() * 1.6, 0), i % 4 === 0 ? st.spark : st.shell, 0.28, 0.9, -0.4);
    }
    return;
  }
  fx.ring(p, st.shell, 0.3, 2.1, 0.5);
  const around = (n: number, radius: number, fn: (x: number, z: number, i: number, a: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n + Math.random() * 0.3;
      fn(p.x + Math.cos(a) * radius, p.z + Math.sin(a) * radius, i, a);
    }
  };
  switch (st.kind) {
    case "fireball":
      fx.ring(p, st.spark, 0.2, 1.3, 0.4);
      around(16, 1.0, (x, z, i) => {
        V.set(x, 0.1, z);
        fx.spawn("dot", V, W.set(rnd(0.3), 3 + Math.random() * 2.5, rnd(0.3)), i % 2 ? st.shell : st.spark, 0.22, 0.6, 2);
      });
      break;
    case "shard":
      fx.ring(p, st.core, 0.2, 1.5, 0.6);
      around(9, 1.25, (x, z, i) => {
        V.set(x, 0, z);
        fx.spawn("spike", V, null, i % 2 ? st.shell : st.core, 0.85 + Math.random() * 0.4, 0.75);
      });
      fx.burst("shard", V.set(p.x, 1, p.z), st.core, 8, 3, 0.14, 0.6, -3);
      break;
    case "bolt":
      around(6, 1.3, (x, z) => strike(fx, x, z, Math.random() < 0.5 ? st.core : st.shell, 2.6));
      fx.burst("spark", V.set(p.x, 1, p.z), st.spark, 12, 6, 0.5, 0.25, 0);
      break;
    case "orb":
      fx.ring(p, st.spark, 0.2, 1.4, 0.7);
      fx.ring(p, st.trail, 2.4, 0.4, 0.5);
      around(14, 1.5, (x, z, i) => {
        V.set(x, 0.15, z);
        fx.spawn("dot", V, W.set((p.x - x) * 1.6, 1.2 + Math.random(), (p.z - z) * 1.6), i % 3 ? st.trail : st.shell, 0.2, 0.7);
      });
      break;
    case "rock":
      around(9, 1.1, (x, z) => {
        V.set(x, 0.1, z);
        fx.spawn("rock", V, W.set(rnd(0.6), 4 + Math.random() * 2, rnd(0.6)), Math.random() < 0.6 ? st.shell : st.core, 0.2, 0.8, -11);
      });
      break;
    case "gust":
      fx.ring(p, st.core, 0.2, 1.5, 0.45, 0.6);
      fx.ring(p, st.shell, 0.2, 1.1, 0.4, 1.2);
      around(12, 0.9, (x, z, _i, a) => {
        V.set(x, 0.3 + Math.random(), z);
        fx.spawn("dot", V, W.set(-Math.sin(a) * 3.5, 1, Math.cos(a) * 3.5), st.trail, 0.1, 0.5);
      });
      break;
    case "leaf":
      around(14, 1.0, (x, z, i) => {
        V.set(x, 0.2, z);
        fx.spawn("leaf", V, W.set(rnd(0.6), 2.4 + Math.random() * 1.5, rnd(0.6)), i % 4 === 0 ? st.spark : st.shell, 0.28, 0.8, -1);
      });
      break;
    case "bubble":
      fx.ring(p, st.trail, 0.2, 1.5, 0.6);
      around(14, 1.0, (x, z, i) => {
        V.set(x, 0.15, z);
        fx.spawn("dot", V, W.set(rnd(0.3), 2 + Math.random() * 2, rnd(0.3)), i % 3 ? st.shell : st.trail, 0.14, 0.7, 1);
      });
      break;
  }
}

/**
 * Idle aura, called a few times a second for the player's mage.
 * `p` is the feet position, `tip` the glowing head of the staff.
 */
export function aura(fx: Fx, st: SpellStyle, p: THREE.Vector3, tip: THREE.Vector3): void {
  switch (st.kind) {
    case "fireball":
      V.set(tip.x + rnd(0.08), tip.y + 0.1, tip.z + rnd(0.08));
      fx.spawn("dot", V, W.set(rnd(0.2), 1 + Math.random() * 0.6, rnd(0.2)), Math.random() < 0.5 ? st.spark : st.shell, 0.07, 0.6, 1);
      break;
    case "shard":
      V.set(p.x + rnd(0.8), 2.1 + Math.random() * 0.4, p.z + rnd(0.8));
      fx.spawn("dot", V, W.set(rnd(0.15), -0.9, rnd(0.15)), st.core, 0.05, 1.1);
      break;
    case "bolt":
      V.set(p.x + rnd(0.5), 0.3 + Math.random() * 1.3, p.z + rnd(0.5));
      fx.spawn("spark", V, W.set(rnd(1.5), rnd(1.5), rnd(1.5)), Math.random() < 0.6 ? st.shell : st.spark, 0.45, 0.11);
      V.set(tip.x, tip.y, tip.z);
      fx.spawn("spark", V, W.set(rnd(2), rnd(2), rnd(2)), st.core, 0.35, 0.1);
      break;
    case "orb":
      V.set(p.x + rnd(0.45), 0.1, p.z + rnd(0.45));
      fx.spawn("dot", V, W.set(rnd(0.1), 0.9, rnd(0.1)), Math.random() < 0.7 ? st.trail : st.shell, 0.1, 0.9);
      break;
    case "leaf":
      V.set(tip.x + rnd(0.2), tip.y, tip.z + rnd(0.2));
      fx.spawn("leaf", V, W.set(rnd(0.3), -0.4, rnd(0.3)), Math.random() < 0.7 ? st.shell : st.spark, 0.14, 0.8);
      break;
    case "bubble":
      V.set(tip.x + rnd(0.1), tip.y, tip.z + rnd(0.1));
      fx.spawn("dot", V, W.set(rnd(0.1), 0.7, rnd(0.1)), st.trail, 0.06, 0.7);
      break;
    default:
      V.set(tip.x + rnd(0.12), tip.y + rnd(0.12), tip.z + rnd(0.12));
      fx.spawn("dot", V, W.set(rnd(0.3), 0.4, rnd(0.3)), st.spark, 0.05, 0.5);
  }
}
