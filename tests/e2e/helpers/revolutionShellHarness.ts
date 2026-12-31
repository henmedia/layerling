import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { profileArcPoint, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { headSection } from "@/lib/headShape";
import { orientedFaceNormal, shellOpeningFacesBySide } from "@/lib/cadShell";
import type { ShellOpenings } from "@/types/layerling";

const Z_TO_Y = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function rotY(deg: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0];
}

export async function initRevolutionShellKernel(): Promise<OcctKernel> {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  return OcctKernel.init({ wasm });
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Measures true perpendicular wall thickness along face normals of closed faces of `original`. */
export function measureNormalWall(
  cad: OcctKernel,
  original: ShapeHandle,
  shelled: ShapeHandle,
  wall: number,
  openings: ShellOpenings,
  outward: boolean,
) {
  const origFaces = cad.getSubShapes(original, "face");
  const openMap = shellOpeningFacesBySide(cad, original, origFaces, openings);
  const openSet = new Set([...openMap.values()].flat());
  const dir = outward ? 1 : -1;
  const errors: number[] = [];
  try {
    for (const face of origFaces) {
      if (openSet.has(face)) continue;
      const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
      for (const s of [0.3, 0.65]) {
        for (const t of [0.35, 0.65]) {
          const p = cad.pointOnSurface(face, uMin + (uMax - uMin) * s, vMin + (vMax - vMin) * t);
          const n = orientedFaceNormal(cad, face, p);
          const at = (d: number) => ({ x: p.x + dir * n.x * d, y: p.y + dir * n.y * d, z: p.z + dir * n.z * d });
          if (!cad.containsPoint(shelled, at(Math.min(0.05, wall * 0.2)), 1e-5)) continue;
          if (cad.containsPoint(shelled, at(wall * 1.35), 1e-5)) continue;
          if (!outward && !cad.containsPoint(original, at(wall * 1.35), 1e-5)) continue;
          if (outward && cad.containsPoint(original, at(wall * 0.5), 1e-5)) continue;
          let lo = 0;
          let hi = wall * 1.35;
          for (let step = 0; step < 16; step++) {
            const mid = (lo + hi) / 2;
            if (cad.containsPoint(shelled, at(mid), 1e-5)) lo = mid;
            else hi = mid;
          }
          errors.push((lo + hi) / 2 - wall);
        }
      }
    }
    return {
      samples: errors.length,
      maxAbs: errors.length ? Math.max(...errors.map(Math.abs)) : Infinity,
    };
  } finally {
    origFaces.forEach((h) => cad.release(h));
  }
}

export function createRevolutionBuilders(cad: OcctKernel) {
  const turn = (raw: ShapeHandle, degY = 0) => {
    const up = cad.transform(raw, Z_TO_Y);
    cad.release(raw);
    if (!degY) return up;
    const turned = cad.transform(up, rotY(degY));
    cad.release(up);
    return turned;
  };

  const makeEgg = (fields: EggFields, degY = 0) => {
    const plan = eggPlan(fields);
    return turn(profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(plan))], height: plan.eggHeight }), degY);
  };
  const makeParaboloid = (w: number, h: number, degY = 0) => {
    const r = w / 2;
    return turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "line", x: r, z: 0 }, { kind: "bezier", x: 0, z: h, controls: [{ x: r / 2, z: h }] }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  };
  const makeEllipsoid = (rx: number, h: number, degY = 0) => {
    const ry = h / 2;
    return turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "arc", ...profileArcPoint({ cx: 0, cz: ry, rx, rz: ry }, Math.PI / 2), cx: 0, cz: ry, rx, rz: ry, start: -Math.PI / 2, end: Math.PI / 2 }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  };
  const makeHalfSphere = (w: number, h: number, degY = 0) => {
    const rx = w / 2;
    return turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "line", x: rx, z: 0 }, { kind: "arc", ...profileArcPoint({ cx: 0, cz: 0, rx, rz: h }, Math.PI / 2), cx: 0, cz: 0, rx, rz: h, start: 0, end: Math.PI / 2 }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  };
  const makeCurvedCone = (r0: number, r1: number, h: number, bend: number, degY = 0) =>
    turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "line", x: r0, z: 0 }, { kind: "bezier", x: r1, z: h, controls: [{ x: (r0 + r1) / 2 + bend, z: h / 2 }] }, { kind: "line", x: 0, z: h }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  const makeHead = (w: number, h: number, degY = 0) => {
    const sec = headSection(w, h, undefined, undefined, undefined, undefined, true);
    const segments = [
      { kind: "line" as const, x: sec.neckRadius, z: 0 },
      ...sec.curves.map((c) => ({ kind: "bezier" as const, x: c.to.x, z: c.to.z, controls: [c.control] })),
      { kind: "line" as const, x: 0, z: 0 },
    ];
    return turn(profileExtrusionSolid(cad, { kind: "revolution", loops: [{ x: 0, z: 0, segments }], height: h }), degY);
  };

  return { makeEgg, makeParaboloid, makeEllipsoid, makeHalfSphere, makeCurvedCone, makeHead };
}
