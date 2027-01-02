import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { cad } from "./exactBodyChecks";
import { createSkadisGeometry, skadisCadPart, skadisCupPlateWidth, type SkadisGeometryOptions } from "@/lib/skadisGeometry";
import { skadisPartSolid } from "@/lib/skadisSolid";
import { bodyFromPositions, holder, initSkadisManifold, thickestDifference, type SkadisHolderOptions as Options } from "./helpers/skadisHolderHarness";

/*
 * The Nordic Box and the Nordic Cup as exact bodies for STEP files. Each is held against its mesh by what one has and the
 * other has not: only the slivers between chords and true arcs may be left, so a notch, a divider or a tongue in the
 * wrong place shows, which volume and outer size alone would miss.
 */
let m: ManifoldToplevel;
beforeAll(async () => {
  m = await initSkadisManifold();
});

const body = (positions: ArrayLike<number>, indices?: Uint32Array) => bodyFromPositions(m, positions, indices);

function compare(options: SkadisGeometryOptions) {
  const what = JSON.stringify(options);
  const geometry = createSkadisGeometry(options);
  const mesh = body(geometry.getAttribute("position").array);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const mark = cad.checkpoint();
  try {
    const solid = skadisPartSolid(cad, skadisCadPart(options)!);
    expect(cad.isValid(solid), what).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, what).toBe(mesh.decompose().length);
    const own = cad.getBoundingBox(solid, { precise: true });
    for (const [a, b] of [[own.xmin, box.min.x], [own.xmax, box.max.x], [own.ymin, box.min.y], [own.ymax, box.max.y], [own.zmin, box.min.z], [own.zmax, box.max.z]]) expect(Math.abs(a - b), what).toBeLessThan(0.02);
    const drawn = cad.tessellate(solid, { linearDeflection: 0.01, angularDeflection: 0.2 });
    const exact = body(drawn.positions, drawn.indices);
    expect(exact.status(), what).toBe("NoError");
    expect(thickestDifference(mesh, exact), what).toBeLessThan(0.05);
  } finally {
    cad.releaseSince(mark);
    geometry.dispose();
  }
}

const boxes: Options[] = [
  {},
  { skadisCornerRadius: 0, skadisFillet: 0 },
  { width: 24, height: 20, holder: 40, skadisCornerRadius: 20 },
  { width: 90, height: 95, skadisHookEveryRow: true, skadisWall: 6, skadisRound: 1.5, skadisClearance: 0.5 },
  { width: 110, height: 60, skadisHookMarks: "HP-/P-H", skadisNotchFront: true, skadisNotchLeft: true, skadisNotchRight: true, skadisNotchWidth: 24, skadisNotchDepth: 12 },
  { skadisDividersX: 2, skadisDividersZ: 1, skadisNotchFront: true, skadisNotchLeft: true, skadisCornerRadius: 12 },
  { skadisDividersX: 1, skadisDividersZ: 1, skadisDividerInsert: true, skadisDividerThickness: 2.4, skadisDividerHeight: 30, skadisNotchLeft: true, skadisNotchFront: true, skadisNotchDepth: 30 },
  // Compartments of different widths, each with its own notch (Discussion #3303), fixed and as a loose insert.
  { width: 150, skadisDividersX: 2, skadisCompartmentWidths: "60 90 30", skadisNotchFront: true, skadisNotchWidth: 40 },
  { width: 150, skadisDividersX: 2, skadisCompartmentWidths: "30 90 60", skadisDividerInsert: true, skadisNotchFront: true, skadisNotchDepth: 25 },
  { width: 80, skadisLabel: true, skadisLabelThickness: 1.5, skadisDividersX: 3 },
  { holder: 5, skadisWall: 6 },
  { skadisSnapLock: true },
  { skadisSnapLock: true, width: 10, height: 20, holder: 5 },
  { skadisSnapLock: true, width: 90, holder: 21, skadisCornerRadius: 12, skadisLabel: true },
  { skadisSnapLock: true, width: 60, holder: 9, skadisWall: 1.2, skadisCornerRadius: 11, skadisNotchFront: true, skadisDividersX: 1 },
  // Two hooks spread over four slots, and one in the middle of two (Discussion #3172).
  { width: 130, height: 60, skadisHookCount: 2 },
  { skadisSnapLock: true, width: 60, skadisHookCount: 1 },
];
const cups: Options[] = [
  {},
  { width: 50 },
  { width: 50, holder: 80, skadisFloor: 0 },
  { width: 110, height: 95, skadisWall: 3, skadisHookEveryRow: true, skadisRound: 1 },
  { width: 90, skadisNotchFront: true, skadisNotchLeft: true, skadisNotchRight: true, skadisNotchWidth: 16, skadisNotchDepth: 30 },
  { width: 16, holder: 12 },
  { width: 16, holder: 5, skadisWall: 0.8 },
  { width: 100, holder: 5, skadisWall: 0.8 },
  { width: 60, holder: 5, skadisWall: 8 },
  { skadisSnapLock: true, skadisNotchFront: true },
  { skadisSnapLock: true, width: 30, holder: 6, skadisNotchFront: true },
  // Its front notch takes the skin beside the plate too (skadisCupNotchBeside).
  { skadisSnapLock: true, width: 30, height: 40, holder: 5.8, skadisWall: 1.6, skadisNotchFront: true, skadisNotchWidth: 22 },
  { skadisSnapLock: true, width: 100, holder: 5, skadisWall: 1 },
  { skadisSnapLock: true, width: 100, height: 70, holder: 40, skadisHookMarks: "PH-/HPP", skadisRound: 0.6 },
  { width: 100, skadisHookCount: 1 },
  { skadisSnapLock: true, width: 100, height: 70, holder: 40, skadisHookCount: 2, skadisRound: 0.6 },
];

describe("the Nordic Box and the Nordic Cup as exact bodies", () => {
  it("builds the box as its mesh, with every setting", () => {
    for (const options of boxes) compare(holder("bin", options));
  }, 180_000);

  it("builds the cup as its mesh, with every setting", () => {
    for (const options of cups) compare(holder("cup", options));
  }, 180_000);

  it("keeps the wall of an oval cup true where a notch cuts it, in programs that draw the STEP file with this kernel", () => {
    // With each wall as one face it was drawn 100 mm³ too thick, up to 0.15 mm.
    const options = holder("cup", { width: 111.98, height: 24.69, depth: 62.83, skadisClearance: 0.05, skadisWall: 7.13, skadisFloor: 0, skadisNotchFront: true, skadisNotchWidth: 12.96, skadisNotchDepth: 11.35 });
    compare(options);
  }, 60_000);

  it("starts the front notch before the back of a shallow cup with the snap lock also where no hook has a tongue", () => {
    // Hooks set by hand with none in the top row: no tongue, but the back is as thick as with one. The notch was cut
    // up to 1.27 mm into it.
    for (const skadisHookMarks of ["P", "--", "-/H"]) for (const more of [{ width: 40, holder: 5, skadisWall: 0.8 }, { width: 30, holder: 5.8, skadisWall: 1.6 }]) {
      compare(holder("cup", { height: 40, skadisSnapLock: true, skadisNotchFront: true, skadisNotchWidth: 22, skadisHookMarks, ...more }));
    }
    // A box's loose insert stands wholly in front of that back, so its notch comes out the same either way.
    for (const skadisHookMarks of ["P", "--"]) for (const deep of [7, 12]) {
      compare(holder("bin", { holder: deep, skadisWall: 0.8, skadisSnapLock: true, skadisHookMarks, skadisNotchFront: true, skadisNotchLeft: true, skadisDividersX: 1, skadisDividerInsert: true }));
    }
  }, 120_000);

  it("builds a cup whose round wall meets the plate's side or front to a hair", () => {
    // Strips and steps of less than a hundred-thousandth of a millimetre threw, and the cup was left out of the file.
    const width = 100, skadisWall = 6;
    const half = skadisCupPlateWidth(width, 0.2) / 2;
    const meets = (2 * skadisWall) / (1 + Math.sqrt(1 - (half / (width / 2)) ** 2));
    for (const deep of [meets, meets + 5e-8, meets + 1e-7]) compare(holder("cup", { width, height: 40, skadisWall, holder: deep }));
    // The same for its inner wall, on a cup with the snap lock's 4 mm back.
    const slope = Math.sqrt(1 - (skadisCupPlateWidth(30, 0.2, true) / 2 / 13.4) ** 2);
    compare(holder("cup", { width: 30, height: 40, skadisWall: 1.6, skadisSnapLock: true, skadisHookMarks: "-", holder: (2 * (4 + 1.6 * slope)) / (1 + slope) + 1e-7 }));
    for (const hair of [5e-7, 2e-6, 1e-5]) compare(holder("cup", { width: 20 + 2 * hair, height: 40, skadisWall: 2, holder: 5 }));
  }, 120_000);

  it("keeps a part with very many hooks a mesh", () => {
    expect(skadisCadPart(holder("bin", { width: 400, height: 400, skadisHookEveryRow: true }))).toBeNull();
    expect(skadisCadPart(holder("bin", { width: 400, height: 100 }))).not.toBeNull();
  });
});
