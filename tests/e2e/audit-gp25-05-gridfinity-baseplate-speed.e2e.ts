import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { BooleanGlue, BooleanOp, OcctKernel } from "occt-wasm";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { GRIDFINITY_LIP_HEIGHT, GRIDFINITY_MAGNET_DEPTH } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";

let rawCad: OcctKernel;

interface LoggedBooleanOp {
  op: BooleanOp;
  glue: BooleanGlue | undefined;
}

function instrumentedCad(cad: OcctKernel) {
  const counts = new Map<string, number>();
  const booleanOps: LoggedBooleanOp[] = [];
  const cylinderHeights: number[] = [];
  const proxy = new Proxy(cad, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      const name = String(prop);
      return (...args: unknown[]) => {
        counts.set(name, (counts.get(name) ?? 0) + 1);
        if (name === "booleanOp") {
          const opts = args[3] as { glue?: BooleanGlue } | undefined;
          booleanOps.push({ op: args[0] as BooleanOp, glue: opts?.glue });
        } else if (name === "makeCylinder") {
          cylinderHeights.push(args[1] as number);
        }
        return value.apply(target, args);
      };
    },
  });
  return {
    cad: proxy,
    count: (name: string) => counts.get(name) ?? 0,
    booleanOps,
    cylinderHeights,
  };
}

function plate(extra: Partial<CadModifierGridfinityPart> = {}): CadModifierGridfinityPart {
  return {
    width: 84,
    depth: 84,
    height: extra.gridfinityMagnets ? 8.6 : extra.gridfinitySwallowtail ? 7.4 : 5,
    gridfinityType: "baseplate",
    gridfinityLip: false,
    gridfinityMagnets: false,
    ...extra,
  };
}

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  rawCad = await OcctKernel.init({ wasm });
}, 60_000);

describe("audit gp25-05: Gridfinity baseplate and bin feet Shift-glued booleans", () => {
  it("uses BooleanGlue.Shift and flush 5-step sockets on plain and magnet baseplates without leaking handles", () => {
    const mark = rawCad.checkpoint();
    try {
      // 1. Plain 4x4 baseplate: Shift-glued cut, 5 wires per socket (1 slab + 16*5 = 81, was 113).
      {
        const before = rawCad.shapeCount;
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, plate({ width: 168, depth: 168 }));
        expect(rawCad.shapeCount - before).toBe(1);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(rawCad.subShapeCount(solid, "face")).toBe(542);
        expect(rawCad.subShapeCount(solid, "edge")).toBe(1156);
        expect(count("cutAll")).toBe(0);
        expect(booleanOps).toEqual([{ op: BooleanOp.Cut, glue: BooleanGlue.Shift }]);
        expect(count("makeWire")).toBe(81);
      }

      // 2. Magnet 4x4 baseplate: Shift-glued cut, 5 wires per socket (81, was 97), flush magnet cylinder.
      {
        const before = rawCad.shapeCount;
        const { cad, count, booleanOps, cylinderHeights } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, plate({ width: 168, depth: 168, gridfinityMagnets: true }));
        expect(rawCad.shapeCount - before).toBe(1);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(rawCad.subShapeCount(solid, "face")).toBe(686);
        expect(rawCad.subShapeCount(solid, "edge")).toBe(1348);
        expect(count("cutAll")).toBe(0);
        expect(booleanOps).toEqual([{ op: BooleanOp.Cut, glue: BooleanGlue.Shift }]);
        expect(count("makeWire")).toBe(81);
        expect(cylinderHeights).toEqual([GRIDFINITY_MAGNET_DEPTH]);
      }

      // 3. Odd asymmetric 5x3 plain plate: keeps exact face/edge counts (no socket-template translation drift).
      {
        const before = rawCad.shapeCount;
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, plate({ width: 210, depth: 126 }));
        expect(rawCad.shapeCount - before).toBe(1);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(rawCad.subShapeCount(solid, "face")).toBe(509);
        expect(rawCad.subShapeCount(solid, "edge")).toBe(1086);
        expect(count("cutAll")).toBe(0);
        expect(booleanOps).toEqual([{ op: BooleanOp.Cut, glue: BooleanGlue.Shift }]);
      }

      // 4. Swallowtail 3x2 plate: Shift-glued sockets first, then cutAll for pockets, preserving exact topology.
      {
        const before = rawCad.shapeCount;
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, plate({ width: 126, depth: 84, gridfinitySwallowtail: true }));
        expect(rawCad.shapeCount - before).toBe(1);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(rawCad.subShapeCount(solid, "face")).toBe(355);
        expect(rawCad.subShapeCount(solid, "edge")).toBe(827);
        expect(booleanOps).toEqual([{ op: BooleanOp.Cut, glue: BooleanGlue.Shift }]);
        expect(count("cutAll")).toBe(1);
      }
    } finally {
      rawCad.releaseSince(mark);
    }
  });

  it("keeps full cutAll for outline (with 0.005 mm cell overhang), clip notches, puzzle, and padding strips", () => {
    const mark = rawCad.checkpoint();
    try {
      // 1. Outline plate where OUTLINE_KEPT (0.01 mm) lets cells protrude 0.005 mm past the outer wall:
      // BooleanGlue.Shift would skip the transverse wall cut and leave the slab nearly solid (~35,000 mm³).
      {
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(
          cad,
          plate({
            width: 83.99,
            depth: 83.99,
            gridfinityOutline: [
              { x: -42, z: -42 },
              { x: 42, z: -42 },
              { x: 42, z: 42 },
              { x: -42, z: 42 },
            ],
          }),
        );
        expect(rawCad.isValid(solid)).toBe(true);
        expect(Math.abs(rawCad.getVolume(solid))).toBeLessThan(7_000);
        expect(booleanOps).toEqual([]);
        expect(count("cutAll")).toBe(1);
      }

      // 2. Clip notches cut into socket slopes, so they must stay in the single cutAll pass.
      {
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, plate({ gridfinityClipNotches: true }));
        expect(rawCad.isValid(solid)).toBe(true);
        expect(booleanOps).toEqual([]);
        expect(count("cutAll")).toBe(1);
      }

      // 3. GridFlock puzzle plate stays on cutAll.
      {
        const { cad, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(
          cad,
          plate({ width: 85.77, depth: 85.77, gridfinityPuzzle: true, gridfinityPuzzleSides: ["back", "front", "left", "right"], gridfinityPuzzleFit: 1 }),
        );
        expect(rawCad.isValid(solid)).toBe(true);
        expect(booleanOps).toEqual([]);
      }

      // 4. Padding strip (0 cells) stays on cutAll.
      {
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(
          cad,
          plate({ width: 252, depth: 20, gridfinityStrip: { back: [-105, -63, -21, 21, 63, 105] }, gridfinitySwallowtail: true }),
        );
        expect(rawCad.isValid(solid)).toBe(true);
        expect(booleanOps).toEqual([]);
        expect(count("cutAll")).toBe(1);
      }
    } finally {
      rawCad.releaseSince(mark);
    }
  });

  it("uses BooleanGlue.Shift for bin and rim-tray feet fusion without leaking handles", () => {
    const mark = rawCad.checkpoint();
    try {
      for (const part of [
        { width: 83.5, depth: 83.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true },
        { width: 41.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityHalfGrid: true, gridfinityLip: true },
        { width: 83.5, depth: 83.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "tray" as const, gridfinityTrayRim: true, gridfinityOpenLeft: true },
      ]) {
        const before = rawCad.shapeCount;
        const { cad, count, booleanOps } = instrumentedCad(rawCad);
        const solid = gridfinityPartSolid(cad, part);
        expect(rawCad.shapeCount - before).toBe(1);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(count("fuseAll")).toBe(0);
        expect(booleanOps).toEqual([{ op: BooleanOp.Fuse, glue: BooleanGlue.Shift }]);
      }
    } finally {
      rawCad.releaseSince(mark);
    }
  });
});
