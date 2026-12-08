import { beforeAll, describe, expect, it } from "vitest";
import { groupLinksOf } from "@/lib/groupMarks";
import { loadTextFonts } from "@/lib/textFonts";
import { curvedTextFootprint, curvedTextPatch } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 29, editor part (LayerlingEditor.tsx).
 * #4: Done in an opened group kept the lid's link to its box, an insert's, a mold part's, a rib's and the finish only if
 * rebuildGroupFromParts carried them; it now takes them from groupLinksOf.
 * #10: "Use" in the font window gave a curved text the new font without a new box (curvedTextPatch).
 */

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "g", name: "Lid", kind: "box", color: "#888888", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 2, rotation: 0, ...overrides } as WorkplaneShape;
}

describe("groupLinksOf (#4)", () => {
  it("keeps a lid's link to its box, with its loose parts", () => {
    const lid = box({ groupOperation: "group", groupedShapes: [box({ id: "a" }), box({ id: "b", hole: true })], lidFor: { body: "box-1", options: { wall: 2 }, parts: ["pin-1"] } });
    const links = groupLinksOf(lid, 2);
    expect(links.lidFor).toEqual(lid.lidFor);
    expect(links.lidFor).not.toBe(lid.lidFor);
  });

  it("keeps insert, mold, rib, vase, gridfinity links and the finish", () => {
    const group = box({
      groupOperation: "group",
      groupedShapes: [box({ id: "a" }), box({ id: "b" })],
      insertFor: { body: "case" },
      moldOf: { master: "m", group: "mg", settings: { wall: 3 } },
      supportRibFor: "part",
      vasePartOf: "vase",
      gridfinityKeyOf: "bin",
      finish: "metal" as WorkplaneShape["finish"],
    });
    const links = groupLinksOf(group, 2);
    expect(links).toMatchObject({ insertFor: { body: "case" }, moldOf: { master: "m", group: "mg" }, supportRibFor: "part", vasePartOf: "vase", gridfinityKeyOf: "bin", finish: "metal" });
  });

  it("adds nothing a plain group has not", () => {
    expect(groupLinksOf(box({ groupOperation: "group", groupedShapes: [box({ id: "a" }), box({ id: "b" })] }), 2)).toEqual({});
  });

  it("keeps a surface pattern bundle's texture only while it has the same parts", () => {
    const texture = { pattern: "knurl", depth: 0.4 } as unknown as WorkplaneShape["surfaceTexture"];
    const history = [{ id: "h", createdAt: 1, feature: { kind: "surfaceTexture", amount: 0.4, edgeCount: 0 }, before: box({ id: "body" }) }] as unknown as WorkplaneShape["edgeTreatmentHistory"];
    const bundle = box({ groupOperation: "bundle", groupedShapes: [box({ id: "a" }), box({ id: "p" })], surfaceTexture: texture, edgeTreatmentHistory: history });
    expect(groupLinksOf(bundle, 2)).toMatchObject({ surfaceTexture: texture, edgeTreatmentHistory: history });
    const changed = groupLinksOf(bundle, 3);
    expect(changed.surfaceTexture).toBeUndefined();
    expect(changed.edgeTreatmentHistory).toBeUndefined();
  });
});

describe("a font of one's own on curved text (#10)", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("gives the curved text the box of the new letters", () => {
    const straight = { id: "t", name: "Text", kind: "text", color: "#111111", x: 0, z: 0, size: 40, width: 40, depth: 20, height: 0.6, rotation: 0, text: "WIDE LETTERS HERE", font: "Monospace" } as WorkplaneShape;
    const curved = { ...straight, ...curvedTextPatch(straight, { textCurved: true, textRadius: 40, textSize: 10 }) } as WorkplaneShape;
    const before = { width: curved.width, depth: curved.depth };
    const renamed = { ...curved, ...curvedTextPatch(curved, { font: "Script" }) } as WorkplaneShape;
    const expected = curvedTextFootprint({ ...curved, font: "Script" });
    // The box follows the new font; only the font changed, the old box was the Monospace one.
    expect(renamed.font).toBe("Script");
    expect(Math.abs(renamed.width - before.width) + Math.abs(renamed.depth - before.depth)).toBeGreaterThan(0.01);
    expect(renamed.width).toBeGreaterThan(0);
    expect(expected.width).toBeGreaterThan(0);
  });
});
