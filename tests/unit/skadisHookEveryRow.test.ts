import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  SKADIS_PART_START,
  SKADIS_PITCH,
  skadisDepthForHolder,
  skadisHookBoxes,
  skadisHookRows,
  skadisHooksInEveryRow,
  skadisLayout,
} from "@/lib/skadisGeometry";
import { SKADIS_TAB_HEIGHT } from "@/lib/shapeSettingLimits";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshPartCountOfPositions } from "@/lib/meshPartCount";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { MESSAGES_EN } from "@/lib/messages.en";

/*
 * Hooks in every row (Discussion #2533): a big, light Nordic Box or Cup hangs on its top row of hooks alone, and the
 * plain pegs below can lift out of the board. With the setting on, every row gets a hook with its lip behind the board.
 */

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  let volume = 0;
  for (let i = 0; i < position.count; i += 3) {
    const ax = position.getX(i), ay = position.getY(i), az = position.getZ(i);
    const bx = position.getX(i + 1), by = position.getY(i + 1), bz = position.getZ(i + 1);
    const cx = position.getX(i + 2), cy = position.getY(i + 2), cz = position.getZ(i + 2);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/** The furthest back the body reaches within this band of height. */
function backmostIn(geometry: THREE.BufferGeometry, y0: number, y1: number) {
  const position = geometry.getAttribute("position");
  let back = Infinity;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    if (y >= y0 && y <= y1) back = Math.min(back, position.getZ(i));
  }
  return back;
}

const binStart = SKADIS_PART_START.bin;
const cupStart = SKADIS_PART_START.cup;
// Tall enough for three rows: the hooks at the top and two rows below.
const bin = { width: binStart.width, height: 120, depth: skadisDepthForHolder(binStart.holder), skadisPart: "bin" as const };
const cup = { width: cupStart.width, height: 120, depth: skadisDepthForHolder(cupStart.holder), skadisPart: "cup" as const };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Nordic Box and Cup: hooks in every row (Discussion #2533)", () => {
  it("turns every peg row into a hook row and keeps the rows 40 mm apart", () => {
    const layout = skadisLayout(bin.width, bin.height);
    expect(layout.pegRows.length).toBeGreaterThanOrEqual(2);
    expect(skadisHookRows(layout)).toEqual({ hooks: [layout.tabBottom], pegs: layout.pegRows });
    const every = skadisHookRows(layout, true);
    expect(every.pegs).toEqual([]);
    expect(every.hooks).toEqual([layout.tabBottom, ...layout.pegRows]);
    for (let index = 1; index < every.hooks.length; index += 1) expect(every.hooks[index - 1] - every.hooks[index]).toBeCloseTo(SKADIS_PITCH, 9);
  });

  it("is only the bin's and the cup's, and only when switched on", () => {
    expect(skadisHooksInEveryRow({ skadisPart: "bin", skadisHookEveryRow: true })).toBe(true);
    expect(skadisHooksInEveryRow({ skadisPart: "cup", skadisHookEveryRow: true })).toBe(true);
    expect(skadisHooksInEveryRow({ skadisPart: "bin" })).toBe(false);
    expect(skadisHooksInEveryRow({ skadisPart: "hook", skadisHookEveryRow: true })).toBe(false);
    expect(skadisHooksInEveryRow({ skadisPart: "board", skadisHookEveryRow: true })).toBe(false);
  });

  it("adds a lip behind the board to every lower row, of the same size as the top one's", () => {
    const layout = skadisLayout(bin.width, bin.height, 0.2);
    const plain = skadisHookBoxes(bin.width, bin.height, 0, 0.2);
    const every = skadisHookBoxes(bin.width, bin.height, 0, 0.2, 0, true);
    const lipBack = Math.min(...plain.map((box) => box.z0));
    const lips = (boxes: typeof plain) => boxes.filter((box) => Math.abs(box.z0 - lipBack) < 1e-9);
    expect(lips(plain)).toHaveLength(layout.columns.length);
    expect(lips(every)).toHaveLength(layout.columns.length * (1 + layout.pegRows.length));
    const height = (box: (typeof plain)[number]) => box.y1 - box.y0;
    for (const lip of lips(every).filter((box) => box.y0 > 0)) expect(height(lip)).toBeCloseTo(height(lips(plain)[0]), 9);
  });

  for (const [name, shape] of [["bin", bin], ["cup", cup]] as const) {
    it(`builds the ${name} as one closed body that reaches behind the board at every row`, () => {
      const plain = createSkadisGeometry(shape);
      const every = createSkadisGeometry({ ...shape, skadisHookEveryRow: true });
      expect(meshPartCountOfPositions(every.getAttribute("position").array, 0.0005)).toBe(1);
      expect(signedVolume(every)).toBeGreaterThan(signedVolume(plain) + 1);
      // The same size: the lips stay within the hooks' depth behind the back.
      plain.computeBoundingBox();
      every.computeBoundingBox();
      expect(every.boundingBox!.min.z).toBeCloseTo(plain.boundingBox!.min.z, 4);
      expect(every.boundingBox!.max.y).toBeCloseTo(plain.boundingBox!.max.y, 4);
      const layout = skadisLayout(shape.width, shape.height, 0.2);
      const lowest = layout.pegRows[layout.pegRows.length - 1];
      // From the bottom up to the top of the lowest row, where the top row's lip never reaches.
      const band = [0, lowest + SKADIS_TAB_HEIGHT + 0.01] as const;
      expect(backmostIn(plain, ...band)).toBeGreaterThan(plain.boundingBox!.min.z + 0.5);
      expect(backmostIn(every, ...band)).toBeCloseTo(every.boundingBox!.min.z, 3);
    });
  }

  it("builds with rounded edges too", () => {
    const every = createSkadisGeometry({ ...bin, skadisHookEveryRow: true, skadisRound: 1, skadisFillet: 1 });
    expect(meshPartCountOfPositions(every.getAttribute("position").array, 0.0005)).toBe(1);
    expect(signedVolume(every)).toBeGreaterThan(signedVolume(createSkadisGeometry({ ...bin, skadisRound: 1, skadisFillet: 1 })));
  });

  it("is made from the library and kept as a default only for the bin and the cup", () => {
    const binAsset = libraryShapeAssets.find((item) => item.id === "skadisBin")!;
    expect(makeShapeFromAsset(binAsset, { x: 0, z: 0 }).skadisHookEveryRow).toBeUndefined();
    expect(makeShapeFromAsset(binAsset, { x: 0, z: 0 }, { skadisHookEveryRow: true }).skadisHookEveryRow).toBe(true);
    const hookAsset = libraryShapeAssets.find((item) => item.id === "skadis")!;
    expect(makeShapeFromAsset(hookAsset, { x: 0, z: 0 }, { skadisHookEveryRow: true }).skadisHookEveryRow).toBeUndefined();
    expect(normalizeShapeCustomizations({ skadis: { skadisHookEveryRow: true } }).skadis!.skadisHookEveryRow).toBe(true);
    expect(normalizeShapeCustomizations({ skadis: { skadisHookEveryRow: "yes" } as never }).skadis?.skadisHookEveryRow).toBeUndefined();
  });

  it("names the setting in English", () => {
    for (const key of ["prop.skadisHookEveryRow", "skadis.hookEveryRowHint", "skadis.layoutHintEveryRow"] as const) expect(MESSAGES_EN[key].length).toBeGreaterThan(5);
  });
});
