import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JoinType, OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid, shellSolidOutward, shellOpeningFacesBySide } from "@/lib/cadShell";
import { shellFloorSolid } from "@/lib/cadShellFloor";
import { shellDividersSolid } from "@/lib/cadShellGrid";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { MESSAGES_EN } from "@/lib/messages.en";
import { shellOpenSides } from "@/lib/shellLimits";
import { shellFloorApplies } from "@/lib/shellFloor";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";
import type { ShellDividers } from "@/lib/shellGridLimits";

const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

const KNOWN_EN_MESSAGES = new Set(Object.values(MESSAGES_EN));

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

describe("audit gp15-23: hollowing and shell walls under random settings", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function yUp(shape: ShapeHandle) {
    const turned = kernel.transform(shape, ROTATE_Z_TO_Y);
    kernel.release(shape);
    return turned;
  }

  function releaseSafe(handles: ShapeHandle[]) {
    for (const h of handles) {
      try {
        kernel.release(h);
      } catch {
        // ignore
      }
    }
  }

  it("hollows a non-uniformly scaled cylinder (planar bspline caps) quickly and accurately", () => {
    const base = yUp(kernel.makeCylinder(20, 30));
    const scaled = kernel.generalTransform(base, [0.8, 0, 0, 0, 0, 1.2, 0, 0, 0, 0, 1.4, 0]);
    kernel.release(base);
    const volOrig = kernel.getVolume(scaled);
    const before = kernel.shapeCount;

    try {
      for (const edges of ["round", "sharp"] as const) {
        for (const openings of ["top", "top-bottom", "none"] as const) {
          const t0 = performance.now();
          const result = shellSolid(kernel, scaled, 2, openings, edges);
          const ms = performance.now() - t0;
          expect(ms, `${edges} ${openings}`).toBeLessThan(10_000);
          expect(kernel.isValid(result), `${edges} ${openings}`).toBe(true);
          const solids = kernel.isSolid(result) ? [result] : kernel.getSubShapes(result, "solid");
          expect(solids, `${edges} ${openings}`).toHaveLength(1);
          if (solids[0] !== result) releaseSafe(solids);

          const volShell = kernel.getVolume(result);
          const cav = kernel.cut(scaled, result);
          const volCav = kernel.getVolume(cav);
          kernel.release(cav);
          expect(volShell).toBeGreaterThan(0);
          expect(volCav).toBeGreaterThan(0);
          expect(Math.abs(volShell + volCav - volOrig) / volOrig).toBeLessThan(0.005);

          // Wall thickness on the side (+X at mid-height) and bottom (when closed)
          const box = kernel.getBoundingBox(scaled, false);
          const midY = (box.ymin + box.ymax) / 2;
          expect(kernel.containsPoint(result, { x: box.xmax - 1.95, y: midY, z: 0 }, 1e-4)).toBe(true);
          expect(kernel.containsPoint(result, { x: box.xmax - 2.05, y: midY, z: 0 }, 1e-4)).toBe(false);
          if (openings !== "top-bottom") {
            expect(kernel.containsPoint(result, { x: 0, y: box.ymin + 1.95, z: 0 }, 1e-4)).toBe(true);
            expect(kernel.containsPoint(result, { x: 0, y: box.ymin + 2.05, z: 0 }, 1e-4)).toBe(false);
          }

          kernel.release(result);
          expect(kernel.shapeCount).toBe(before);
        }
      }
    } finally {
      kernel.release(scaled);
    }
  });

  it("satisfies shell laws across a seeded 24-case random suite of body kinds and settings", () => {
    const rand = mulberry32(20261219);
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
    const range = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 10) / 10;
    const kinds = [
      "box",
      "roundedBox",
      "cylinder",
      "cone",
      "meshExact",
      "extrudedWithHole",
      "rotated",
      "scaledNonUniform",
    ] as const;
    const openingChoices: ShellOpenings[] = ["top", "top", "bottom", "top-bottom", "none", ["front"], ["top", "back"]];

    let passed = 0;
    let refused = 0;

    for (let i = 0; i < 24; i++) {
      const kind = kinds[i % kinds.length];
      const w = range(28, 56);
      const d = range(28, 56);
      const h = range(18, 40);
      const fillet = range(2, 4.5);
      const wall = i === 23 ? 18 : range(1.4, 3.2);
      const outward = rand() < 0.25;
      const edges: ShellEdges = rand() < 0.5 ? "round" : "sharp";
      const openings = pick(openingChoices);

      let solid: ShapeHandle;
      if (kind === "box") {
        solid = yUp(kernel.makeBox(w, d, h));
      } else if (kind === "roundedBox") {
        const b = yUp(kernel.makeBox(w, d, h));
        const es = kernel.getSubShapes(b, "edge");
        const vert = es.filter((e) => {
          const eb = kernel.getBoundingBox(e, false);
          return eb.ymax - eb.ymin > h * 0.5 && eb.xmax - eb.xmin < 1e-3 && eb.zmax - eb.zmin < 1e-3;
        });
        solid = kernel.fillet(b, vert, fillet);
        kernel.release(b);
        releaseSafe(es);
      } else if (kind === "cylinder") {
        solid = yUp(kernel.makeCylinder(range(14, 28), h));
      } else if (kind === "cone") {
        const r1 = range(16, 28);
        solid = yUp(kernel.makeCone(r1, range(6, r1 - 4), h));
      } else if (kind === "meshExact") {
        const base = yUp(kernel.makeCylinder(range(14, 24), h));
        const mesh = kernel.meshShape(base, { linearDeflection: 0.05, angularDeflection: 0.4 });
        kernel.release(base);
        const rebuilt = exactSolidFromMesh(kernel, mesh.positions, mesh.indices, { budgetMs: 3000 });
        expect(rebuilt).not.toBeNull();
        solid = rebuilt!.solid;
      } else if (kind === "extrudedWithHole") {
        const outer = yUp(kernel.makeBox(w, d, h));
        const hole = kernel.translate(yUp(kernel.makeCylinder(range(4, Math.min(w, d) * 0.2), h + 4)), w / 2, -2, -d / 2);
        const cut = kernel.cut(outer, hole);
        kernel.release(outer);
        kernel.release(hole);
        const [body] = kernel.getSubShapes(cut, "solid");
        kernel.release(cut);
        solid = body;
      } else if (kind === "rotated") {
        const b = yUp(kernel.makeBox(w, d, h));
        const rad = (range(15, 70) * Math.PI) / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        solid = kernel.transform(b, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0]);
        kernel.release(b);
      } else {
        const base = yUp(kernel.makeCylinder(range(14, 24), h));
        solid = kernel.generalTransform(base, [range(0.75, 1.35), 0, 0, 0, 0, range(0.8, 1.3), 0, 0, 0, 0, range(0.75, 1.35), 0]);
        kernel.release(base);
      }

      const floor = !outward && shellFloorApplies(openings) && rand() < 0.35 ? Math.round(wall * 1.5 * 10) / 10 : null;
      const openArr = shellOpenSides(openings);
      const dividers: ShellDividers | null = !outward && openArr.length === 1 && openArr[0] === "top" && rand() < 0.6
        ? (rand() < 0.5
          ? { x: 1, z: 1, thickness: 1.5, scoops: [{ x: 6, z: 6, side: "front" }], scoopRadius: 4 }
          : { x: 0, z: 0, manual: true, walls: [{ dir: "x", at: 10, from: 0, to: 20, slant: 2 }], thickness: 1.5 })
        : null;

      const before = kernel.shapeCount;
      let shelled: ShapeHandle | null = null;
      let floored: ShapeHandle | null = null;
      let finalBody: ShapeHandle | null = null;
      const t0 = performance.now();

      try {
        shelled = outward
          ? shellSolidOutward(kernel, solid, wall, openings, edges)
          : shellSolid(kernel, solid, wall, openings, edges, kind === "meshExact" ? { meshRebuilt: true } : undefined);
        finalBody = shelled;
        if (floor !== null) {
          floored = shellFloorSolid(kernel, solid, finalBody, wall, floor, openings, edges);
          finalBody = floored;
        }
        if (dividers) {
          finalBody = shellDividersSolid(kernel, solid, finalBody, dividers, null, null, 0);
        }

        expect(performance.now() - t0, `case ${i} ${kind}`).toBeLessThan(10_000);
        expect(kernel.isValid(finalBody), `case ${i} ${kind}`).toBe(true);

        const solids = kernel.isSolid(finalBody) ? [finalBody] : kernel.getSubShapes(finalBody, "solid");
        const allowTwo = kind === "extrudedWithHole" && !outward && openings === "top-bottom";
        expect(solids.length, `case ${i} ${kind}`).toBeGreaterThanOrEqual(1);
        expect(solids.length, `case ${i} ${kind}`).toBeLessThanOrEqual(allowTwo ? 2 : 1);
        if (solids[0] !== finalBody) releaseSafe(solids);

        const volOrig = kernel.getVolume(solid);
        if (!outward) {
          const volShell = kernel.getVolume(shelled);
          const cav = kernel.cut(solid, shelled);
          const volCav = kernel.getVolume(cav);
          kernel.release(cav);
          expect(Math.abs(volShell + volCav - volOrig) / volOrig, `case ${i} ${kind}`).toBeLessThan(0.005);
        } else {
          const overlap = kernel.common(shelled, solid);
          const volOverlap = kernel.getVolume(overlap);
          kernel.release(overlap);
          expect(volOverlap, `case ${i} ${kind}`).toBeLessThan(volOrig * 0.005);
        }

        if (dividers && finalBody !== (floored ?? shelled)) {
          const baseBody = floored ?? shelled;
          const outside = kernel.cut(finalBody, solid);
          expect(kernel.getVolume(outside), `case ${i} ${kind}`).toBeLessThan(1e-2);
          kernel.release(outside);
          const eroded = kernel.cut(baseBody, finalBody);
          expect(kernel.getVolume(eroded), `case ${i} ${kind}`).toBeLessThan(1e-2);
          kernel.release(eroded);
        }

        // Wall thickness check on planar non-open faces (skip curved fillet diagonals where wall > fillet)
        const faces = kernel.getSubShapes(solid, "face");
        const openMap = shellOpeningFacesBySide(kernel, solid, faces, openings);
        const openSet = new Set([...openMap.values()].flat());
        const dir = outward ? 1 : -1;
        for (const face of faces) {
          if (openSet.has(face) || kernel.surfaceType(face) !== "plane") continue;
          const uvb = kernel.uvBounds(face);
          const u = (uvb.uMin + uvb.uMax) / 2;
          const v = (uvb.vMin + uvb.vMax) / 2;
          const p = kernel.pointOnSurface(face, u, v);
          const rawN = kernel.surfaceNormal(face, u, v);
          const len = Math.hypot(rawN.x, rawN.y, rawN.z) || 1;
          const n = { x: rawN.x / len, y: rawN.y / len, z: rawN.z / len };
          const hairIn = { x: p.x - n.x * 0.02, y: p.y - n.y * 0.02, z: p.z - n.z * 0.02 };
          const probeIn = { x: p.x + dir * n.x * (wall - 0.05), y: p.y + dir * n.y * (wall - 0.05), z: p.z + dir * n.z * (wall - 0.05) };
          const probeOut = { x: p.x + dir * n.x * (wall + 0.05), y: p.y + dir * n.y * (wall + 0.05), z: p.z + dir * n.z * (wall + 0.05) };
          const farIn = { x: p.x - n.x * (wall * 2 + 0.5), y: p.y - n.y * (wall * 2 + 0.5), z: p.z - n.z * (wall * 2 + 0.5) };
          if (!outward && kernel.containsPoint(solid, hairIn, 1e-4) && kernel.containsPoint(solid, farIn, 1e-4)) {
            expect(kernel.containsPoint(shelled, probeIn, 1e-4), `case ${i} wall in`).toBe(true);
            expect(kernel.containsPoint(shelled, probeOut, 1e-4), `case ${i} wall out`).toBe(false);
            break;
          }
        }
        releaseSafe(faces);

        // Determinism on every 4th case
        if (i % 4 === 0) {
          const copy = kernel.copy(solid);
          const s2 = outward
            ? shellSolidOutward(kernel, copy, wall, openings, edges)
            : shellSolid(kernel, copy, wall, openings, edges, kind === "meshExact" ? { meshRebuilt: true } : undefined);
          expect(Math.abs(kernel.getVolume(s2) - kernel.getVolume(shelled))).toBeLessThan(1e-5);
          kernel.release(s2);
          kernel.release(copy);
        }

        passed++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const translated = cadModifierUserErrorMessage(msg);
        expect(translated && KNOWN_EN_MESSAGES.has(translated), `case ${i} raw error: ${msg}`).toBe(true);
        refused++;
      } finally {
        const toFree = new Set<ShapeHandle>();
        if (finalBody) toFree.add(finalBody);
        if (floored) toFree.add(floored);
        if (shelled) toFree.add(shelled);
        releaseSafe([...toFree]);
        expect(kernel.shapeCount, `case ${i} handle leak`).toBe(before);
        kernel.release(solid);
      }
    }

    expect(passed).toBeGreaterThan(12);
    expect(passed + refused).toBe(24);
  });

  it("keeps stretched boxes identical to main's thick-solid/offset path (edge order and boxes)", async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    const refKernel = await OcctKernel.init({ wasm });
    const testKernel = await OcctKernel.init({ wasm });

    const makeStretchedBox = (cad: OcctKernel, sx: number, sy: number, sz: number) => {
      const box = cad.makeBox(20, 10, 15);
      const upright = cad.transform(box, ROTATE_Z_TO_Y);
      cad.release(box);
      const stretched = cad.generalTransform(upright, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0]);
      cad.release(upright);
      return stretched;
    };

    const mainCodePath = (cad: OcctKernel, solid: ShapeHandle, wall: number, openings: ShellOpenings, edges: ShellEdges) => {
      const join = edges === "sharp" ? JoinType.Intersection : JoinType.Arc;
      if (openings === "none") {
        const rawCavity = cad.offset(solid, -wall, 1e-6, join);
        const cavity = cad.getShapeType(rawCavity) === "shell" ? cad.makeSolid(rawCavity) : rawCavity;
        if (cavity !== rawCavity) cad.release(rawCavity);
        try {
          return cad.cut(solid, cavity);
        } finally {
          cad.release(cavity);
        }
      }
      const unified = cad.unifySameDomain(solid);
      const faces = cad.getSubShapes(unified, "face");
      try {
        const open = [...shellOpeningFacesBySide(cad, unified, faces, openings).values()].flat();
        return cad.shell(unified, open, wall, 1e-6, join);
      } finally {
        faces.forEach((f) => cad.release(f));
        cad.release(unified);
      }
    };

    const scales: Array<[number, number, number]> = [
      [2, 1, 1],
      [1.3, 0.8, 1.1],
    ];
    const openingsList = ["top", "bottom", "top-bottom", "none"] as const;
    const edgesList = ["round", "sharp"] as const;

    for (const [sx, sy, sz] of scales) {
      const refSolid = makeStretchedBox(refKernel, sx, sy, sz);
      const testSolid = makeStretchedBox(testKernel, sx, sy, sz);
      try {
        for (const openings of openingsList) {
          for (const edges of edgesList) {
            const label = `scale=[${sx},${sy},${sz}] ${openings} ${edges}`;
            const expected = mainCodePath(refKernel, refSolid, 1.5, openings, edges);
            const actual = shellSolid(testKernel, testSolid, 1.5, openings, edges);
            try {
              expect(Math.abs(testKernel.getVolume(actual) - refKernel.getVolume(expected)), `${label} volume`).toBeLessThanOrEqual(1e-9);
              expect(testKernel.subShapeCount(actual, "face"), `${label} faces`).toBe(refKernel.subShapeCount(expected, "face"));

              const refEdges = refKernel.getSubShapes(expected, "edge");
              const testEdges = testKernel.getSubShapes(actual, "edge");
              try {
                expect(testEdges.length, `${label} edges`).toBe(refEdges.length);
                const boxKey = (b: { xmin: number; ymin: number; zmin: number; xmax: number; ymax: number; zmax: number }) =>
                  [b.xmin, b.ymin, b.zmin, b.xmax, b.ymax, b.zmax];
                const refBoxes = refEdges.map((e) => boxKey(refKernel.getBoundingBox(e, false)));
                const testBoxes = testEdges.map((e) => boxKey(testKernel.getBoundingBox(e, false)));
                // Open cases go through cad.shell (deterministic index order); closed ("none") goes through
                // cad.cut whose internal hash map order depends on prior heap allocations, so compare sorted boxes.
                const cmp = (a: number[], b: number[]) => {
                  for (let c = 0; c < 6; c++) {
                    if (Math.abs(a[c] - b[c]) > 1e-6) return a[c] - b[c];
                  }
                  return 0;
                };
                const rList = openings === "none" ? [...refBoxes].sort(cmp) : refBoxes;
                const tList = openings === "none" ? [...testBoxes].sort(cmp) : testBoxes;
                for (let i = 0; i < rList.length; i++) {
                  for (let c = 0; c < 6; c++) {
                    expect(Math.abs(tList[i][c] - rList[i][c]), `${label} edge ${i} coord ${c}`).toBeLessThanOrEqual(1e-9);
                  }
                }
              } finally {
                refEdges.forEach((h) => refKernel.release(h));
                testEdges.forEach((h) => testKernel.release(h));
              }
            } finally {
              refKernel.release(expected);
              testKernel.release(actual);
            }
          }
        }
      } finally {
        refKernel.release(refSolid);
        testKernel.release(testSolid);
      }
    }
  });
});
