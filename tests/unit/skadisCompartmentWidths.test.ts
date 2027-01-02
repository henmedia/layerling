import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import { createSkadisGeometry, SKADIS_PART_START, skadisCompartmentWidthsSetting, skadisDepthForHolder, skadisDividerPlan, skadisNotches } from "@/lib/skadisGeometry";
import { normalizeSkadisCompartmentWidths } from "@/lib/shapeSettingLimits";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshPartCountOfPositions } from "@/lib/meshPartCount";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The Nordic Box's compartments with widths of their own (Discussion #3303): boxes of different sizes side by side on
 * one mount, each with its own grip notch.
 */

function volume(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array;
  let sum = 0;
  for (let i = 0; i < p.length; i += 9) {
    sum += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  return sum / 6;
}

const start = SKADIS_PART_START.bin;
// 180 mm clear between the dividers: 186.4 less two 2 mm walls and two 1.2 mm dividers.
const row = { width: 186.4, height: start.height, depth: skadisDepthForHolder(start.holder), skadisPart: "bin" as const, skadisDividersX: 2, skadisCompartmentWidths: "60 90 30" };
const shape = (fields: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(libraryShapeAssets.find((item) => item.id === "skadisBin")!, { x: 0, z: 0 }), ...fields });

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Nordic Box compartment widths (Discussion #3303)", () => {
  it("reads the numbers as people type them and refuses what is none", () => {
    for (const typed of ["60 90 30", " 60, 90, 30 ", "60,90,30", "60;90;30", "60, 90,30", "60 90 30,", "60，90，30"]) expect(normalizeSkadisCompartmentWidths(typed), typed).toBe("60 90 30");
    expect(normalizeSkadisCompartmentWidths("12,5 30")).toBe("12.5 30");
    expect(normalizeSkadisCompartmentWidths("12,5; 30")).toBe("12.5 30");
    expect(normalizeSkadisCompartmentWidths("1000 .5")).toBe("1000 0.5");
    for (const none of ["", "  ", "60", undefined, null]) expect(normalizeSkadisCompartmentWidths(none)).toBeUndefined();
    for (const wrong of ["60 a", "60 -5", "0 60", "60 0.001", "1001 5", "1e3 5", 60, Array(32).fill("1").join(" ")]) expect(normalizeSkadisCompartmentWidths(wrong), String(wrong)).toBeNull();
    expect(normalizeSkadisCompartmentWidths(Array(31).fill("1").join(" "))!.split(" ")).toHaveLength(31);
    for (const wrong of ["wide narrow", "60", ",", 60]) expect(() => skadisCompartmentWidthsSetting(wrong, "bin"), String(wrong)).toThrow(/skadisCompartmentWidths must be/);
    for (const none of ["", "  "]) expect(skadisCompartmentWidthsSetting(none, "bin")).toBeUndefined();
    expect(skadisCompartmentWidthsSetting("60 30", "cup")).toBeUndefined();
  });

  it("gives every compartment its width, exactly where they add up", () => {
    const plan = skadisDividerPlan(row)!;
    [60, 90, 30].forEach((width, index) => expect(plan.compartmentWidths[index]).toBeCloseTo(width, 9));
    expect(plan.xs[0]).toBeCloseTo(-91.2 + 60 + 0.6, 9);
    expect(plan.xs[1]).toBeCloseTo(91.2 - 30 - 0.6, 9);
    // In another box, and as a loose insert, the same ratio.
    for (const other of [{ ...row, width: 100 }, { ...row, skadisDividerInsert: true }]) {
      const widths = skadisDividerPlan(other)!.compartmentWidths;
      expect(widths[0] / widths[2]).toBeCloseTo(2, 9);
      expect(widths[1] / widths[2]).toBeCloseTo(3, 9);
    }
    // Widths for another number of compartments do not count, and one under a millimetre leaves no room.
    expect(skadisDividerPlan({ ...row, skadisDividersX: 3 })!.compartmentWidths).toHaveLength(4);
    expect(skadisDividerPlan({ ...row, skadisDividersX: 3 })!.xs[1]).toBeCloseTo(0, 9);
    expect(skadisDividerPlan({ ...row, skadisDividersX: 1, skadisCompartmentWidths: "1000 1" })).toBeNull();
  });

  it("puts a front notch before each of them, held to its compartment", () => {
    const notches = skadisNotches({ ...row, skadisNotchFront: true, skadisNotchWidth: 50 });
    const plan = skadisDividerPlan(row)!;
    expect(notches).toHaveLength(3);
    expect(notches.map((notch) => notch.width).slice(0, 2)).toEqual([50, 50]);
    expect(notches[1].centre).toBeCloseTo((plan.xs[0] + plan.xs[1]) / 2, 9);
    let left = plan.x0;
    notches.forEach((notch, index) => {
      expect(notch.centre - notch.width / 2).toBeGreaterThanOrEqual(left + 1 - 1e-9);
      left += plan.compartmentWidths[index];
      expect(notch.centre + notch.width / 2).toBeLessThanOrEqual(left - 1 + 1e-9);
      left += plan.thickness;
    });
    // Even dividers keep the one notch in the middle that they had, and a compartment too narrow for a notch has none.
    expect(skadisNotches({ ...row, skadisCompartmentWidths: undefined, skadisNotchFront: true })).toMatchObject([{ centre: 0, width: 20 }]);
    expect(skadisNotches({ ...row, skadisCompartmentWidths: "100 74 6", skadisNotchFront: true })).toHaveLength(2);
    expect(skadisNotches({ ...row, skadisLabel: true, skadisNotchFront: true })).toHaveLength(0);
  });

  it("builds one closed body, and the loose insert as a second one", () => {
    const parts = (options: Parameters<typeof createSkadisGeometry>[0]) => meshPartCountOfPositions(createSkadisGeometry(options).getAttribute("position").array, 0.0005);
    const notched = { ...row, skadisNotchFront: true, skadisNotchWidth: 22 };
    expect(parts(notched)).toBe(1);
    expect(parts({ ...notched, skadisDividerInsert: true })).toBe(2);
    // Three notches take three times what one takes out of the same wall.
    const plain = volume(createSkadisGeometry(row));
    const one = volume(createSkadisGeometry({ ...row, skadisCompartmentWidths: undefined, skadisDividersX: undefined })) - volume(createSkadisGeometry({ ...notched, skadisCompartmentWidths: undefined, skadisDividersX: undefined }));
    expect(plain - volume(createSkadisGeometry(notched))).toBeCloseTo(3 * one, 0);
  });

  it("is kept by the library and the saved settings, with as many dividers as it needs", () => {
    const saved = normalizeShapeCustomizations({ skadis: { skadisCompartmentWidths: "60, 90, 30" } }).skadis!;
    expect(saved).toMatchObject({ skadisCompartmentWidths: "60 90 30", skadisDividersX: 2 });
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBin")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, saved)).toMatchObject({ skadisCompartmentWidths: "60 90 30", skadisDividersX: 2 });
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...saved, skadisDividersX: 4 }).skadisCompartmentWidths).toBeUndefined();
  });

  it("brings its dividers along when only the widths are given", () => {
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBin")!;
    const fields = { skadisCompartmentWidths: "60 90 30", skadisDividerThickness: 2, skadisDividerHeight: 20, skadisDividerInsert: true };
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, fields)).toMatchObject({ ...fields, skadisDividersX: 2 });
  });

  it("follows the AI interface: widths set the dividers, a number of dividers spaces them evenly again", () => {
    expect(mcpSkadisUpdatePatch(shape(), {}, { skadisCompartmentWidths: "60, 90, 30" })).toMatchObject({ skadisCompartmentWidths: "60 90 30", skadisDividersX: 2 });
    const set = shape({ skadisCompartmentWidths: "60 90 30", skadisDividersX: 2 });
    const even = mcpSkadisUpdatePatch(set, { skadisDividersX: 4 }, { skadisDividersX: 4 });
    expect("skadisCompartmentWidths" in even && even.skadisCompartmentWidths === undefined).toBe(true);
    const empty = mcpSkadisUpdatePatch(set, {}, { skadisCompartmentWidths: "" });
    expect("skadisCompartmentWidths" in empty && empty.skadisCompartmentWidths === undefined).toBe(true);
    expect("skadisDividersX" in empty).toBe(false);
    const cup = mcpSkadisUpdatePatch(set, { skadisPart: "cup" }, { skadisPart: "cup" });
    expect("skadisCompartmentWidths" in cup && cup.skadisCompartmentWidths === undefined).toBe(true);
    expect("skadisCompartmentWidths" in mcpSkadisUpdatePatch(set, { skadisWall: 3 }, { skadisWall: 3 })).toBe(false);
    expect(() => mcpSkadisUpdatePatch(set, {}, { skadisCompartmentWidths: "a b" })).toThrow();
  });

  it("says over the AI interface when compartment widths have no effect", () => {
    const note = (action: "create_shape" | "update_object", target: WorkplaneShape, params: Record<string, unknown>) =>
      idleSettingNote(action, params, { object: { id: target.id } }, [target]);

    // Valid bin with fitting widths or explicit reset produces no note.
    const valid = canonicalizeShape(shape({ ...row }));
    expect(note("create_shape", valid, { skadisCompartmentWidths: "60 90 30" })).toBeNull();
    expect(note("update_object", valid, { skadisCompartmentWidths: "" })).toBeNull();

    // Non-bin parts report that compartment widths need skadisPart bin.
    for (const part of ["board", "cup", "hook"] as const) {
      const other = canonicalizeShape(shape({ skadisPart: part, skadisDividersX: undefined, skadisCompartmentWidths: undefined }));
      for (const action of ["create_shape", "update_object"] as const) {
        const message = note(action, other, { skadisCompartmentWidths: "60 90 30" });
        expect(message, `${action} ${part}`).toContain("skadisCompartmentWidths had no effect");
        expect(message, `${action} ${part}`).toContain("skadisPart bin");
      }
    }

    // Tight bin where a compartment falls under 1 mm reports that dividers do not fit.
    const tight = canonicalizeShape(shape({ width: 50, skadisDividersX: 2, skadisCompartmentWidths: "1 100 1" }));
    for (const action of ["create_shape", "update_object"] as const) {
      const message = note(action, tight, { skadisCompartmentWidths: "1 100 1" });
      expect(message, action).toContain("skadisCompartmentWidths had no effect");
    }
  });
});
