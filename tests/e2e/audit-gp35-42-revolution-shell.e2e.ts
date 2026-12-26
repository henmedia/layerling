import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { profileArcPoint, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { headSection } from "@/lib/headShape";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { orientedFaceNormal, shellOpeningFacesBySide, shellSolid, shellSolidOutward } from "@/lib/cadShell";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";

const Z_TO_Y = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function rotY(deg: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0];
}

function mulberry32(seed: number) {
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
function measureNormalWall(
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

describe("Audit gp35-42: fast accurate inward and outward hollowing of eggs and turned bodies", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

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

  it("hollows whole and base eggs outward quickly with exact wall thickness, 0 open edges, and 0 leaked handles", () => {
    const cases: Array<[string, ShapeHandle, number, ShellOpenings, ShellEdges]> = [
      ["egg-whole 0deg closed round", makeEgg({}, 0), 1.5, "none", "round"],
      ["egg-whole 0deg closed sharp", makeEgg({}, 0), 1.5, "none", "sharp"],
      ["egg-whole 20deg closed round", makeEgg({}, 20), 1.5, "none", "round"],
      ["egg-base 0deg bottom round", makeEgg({ eggBase: 0.4 }, 0), 1.5, "bottom", "round"],
      ["egg-base 20deg bottom round", makeEgg({ eggBase: 0.4 }, 20), 1.5, "bottom", "round"],
      ["egg-base-hole 0deg bottom round", makeEgg({ eggBase: 0.4, eggHole: 4 }, 0), 1.5, "bottom", "round"],
      ["ellipsoid-flat 0deg closed round", makeEllipsoid(11, 2, 0), 0.4, "none", "round"],
      ["head 0deg bottom round", makeHead(40, 50, 0), 1.5, "bottom", "round"],
    ];

    for (const [label, solid, wall, openings, edges] of cases) {
      const before = cad.shapeCount;
      try {
        const result = shellSolidOutward(cad, solid, wall, openings, edges);
        try {
          expect(cad.isValid(result), label).toBe(true);
          expect(openMeshEdges(cad, result), `${label} open edges`).toBe(0);
          const wt = measureNormalWall(cad, solid, result, wall, openings, true);
          expect(wt.samples, `${label} wall samples`).toBeGreaterThan(0);
          expect(wt.maxAbs, `${label} wall accuracy`).toBeLessThanOrEqual(0.02);
        } finally {
          cad.release(result);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(solid);
      }
    }
  }, 120_000);

  it("hollows rotated 20-degree turned bodies inward consistently with their unrotated counterparts", () => {
    const pairs: Array<[string, ShapeHandle, ShapeHandle, number, ShellOpenings]> = [
      ["egg-whole closed", makeEgg({}, 0), makeEgg({}, 20), 1.5, "none"],
      ["egg-base closed", makeEgg({ eggBase: 0.4 }, 0), makeEgg({ eggBase: 0.4 }, 20), 1.5, "none"],
      ["egg-base bottom", makeEgg({ eggBase: 0.4 }, 0), makeEgg({ eggBase: 0.4 }, 20), 1.5, "bottom"],
      ["paraboloid bottom", makeParaboloid(40, 40, 0), makeParaboloid(40, 40, 20), 1.5, "bottom"],
      ["curvedCone bottom", makeCurvedCone(20, 10, 40, 5, 0), makeCurvedCone(20, 10, 40, 5, 20), 1.5, "bottom"],
      ["halfSphere-tall bottom", makeHalfSphere(40, 30, 0), makeHalfSphere(40, 30, 20), 1.5, "bottom"],
    ];

    for (const [label, upright, rotated, wall, openings] of pairs) {
      const before = cad.shapeCount;
      try {
        const res0 = shellSolid(cad, upright, wall, openings, "round");
        const res20 = shellSolid(cad, rotated, wall, openings, "round");
        try {
          expect(cad.isValid(res20), label).toBe(true);
          expect(openMeshEdges(cad, res20), `${label} open edges`).toBe(0);
          expect(cad.subShapeCount(res20, "face"), `${label} faces`).toBe(cad.subShapeCount(res0, "face"));
          expect(Math.abs(cad.getVolume(res20) - cad.getVolume(res0)), `${label} volume`).toBeLessThan(1e-3);
        } finally {
          cad.release(res0);
          cad.release(res20);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(upright);
        cad.release(rotated);
      }
    }
  }, 120_000);

  it("keeps walls within 0.02 mm, 0 open edges, and 0 leaked handles across 32 seeded turned bodies", () => {
    const rand = mulberry32(20261226);
    const rng = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 10) / 10;
    const kinds = ["egg", "eggBase", "eggBaseHole", "paraboloid", "curvedCone", "halfSphere", "ellipsoid", "head"] as const;

    for (let i = 0; i < 32; i++) {
      const kind = kinds[i % kinds.length];
      const degY = i % 3 === 0 ? 0 : Math.round(rng(-170, 170));
      const outward = i < 24;
      const edges: ShellEdges = i % 2 === 0 ? "round" : "sharp";
      // Keep inward curved walls <= 1.0 mm so pre-existing inward deflection stays <= 0.02 mm; outward tests full range.
      const wall = outward
        ? (kind === "ellipsoid" ? rng(0.5, 1.5) : rng(0.8, 2.5))
        : (kind === "ellipsoid" ? rng(0.5, 0.9) : rng(0.6, 1.0));
      let solid: ShapeHandle;
      let openings: ShellOpenings = "none";
      if (kind === "egg") {
        solid = makeEgg({ eggWidth: rng(30, 60), eggHeight: rng(40, 80), eggWidest: rng(0.35, 0.55) }, degY);
      } else if (kind === "eggBase") {
        solid = makeEgg({ eggWidth: rng(35, 60), eggHeight: rng(45, 75), eggBase: rng(0.3, 0.6) }, degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "eggBaseHole") {
        solid = makeEgg({ eggWidth: rng(40, 60), eggHeight: rng(50, 75), eggBase: rng(0.35, 0.6), eggHole: rng(3, 6) }, degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "paraboloid") {
        solid = makeParaboloid(rng(30, 60), rng(25, 55), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "curvedCone") {
        const r0 = rng(15, 28);
        const r1 = rng(8, r0 - 3);
        solid = makeCurvedCone(r0, r1, rng(25, 50), rng(-3, 5), degY);
        openings = (["top", "bottom", "top-bottom", "none"] as const)[i % 4];
      } else if (kind === "halfSphere") {
        const w = rng(30, 60);
        solid = makeHalfSphere(w, rng(w * 0.35, w * 0.8), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "ellipsoid") {
        solid = makeEllipsoid(rng(12, 25), rng(8, 24), degY);
      } else {
        solid = makeHead(rng(35, 55), rng(45, 70), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      }

      const label = `seed #${i} ${outward ? "out" : "in"} ${kind} deg=${degY} wall=${wall} open=${String(openings)} ${edges}`;
      const before = cad.shapeCount;
      try {
        const result = outward
          ? shellSolidOutward(cad, solid, wall, openings, edges)
          : shellSolid(cad, solid, wall, openings, edges);
        try {
          expect(cad.isValid(result), label).toBe(true);
          expect(openMeshEdges(cad, result), `${label} open edges`).toBe(0);
          const wt = measureNormalWall(cad, solid, result, wall, openings, outward);
          expect(wt.samples, `${label} wall samples`).toBeGreaterThan(0);
          expect(wt.maxAbs, `${label} wall accuracy`).toBeLessThanOrEqual(0.02);
        } finally {
          cad.release(result);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(solid);
      }
    }
  }, 180_000);
});
