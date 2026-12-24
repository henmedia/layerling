import { describe, expect, it } from "vitest";
import { copySketchSelection, freeSketchPasteOffset, pasteSketchClipboard } from "@/lib/sketchClipboard";
import type { SketchImage, SketchPoint, SketchProfile } from "@/types/layerling";

/** Three bows in a row, a smooth point between each two; `d` ends the chain with a handle no side uses yet. */
const at = (id: string, x: number, mode: SketchPoint["mode"], handles: Partial<SketchPoint>) => ({ id, x, z: 0, mode, ...handles }) as SketchPoint;
const chain = (kind: "bezier" | "smooth" = "bezier"): SketchProfile => ({
  points: [
    at("a", 0, "corner", { handleOut: { x: 5, z: -5 } }),
    at("b", 20, "smooth", { handleIn: { x: 15, z: -5 }, handleOut: { x: 25, z: 5 } }),
    at("c", 40, "smooth", { handleIn: { x: 35, z: 5 }, handleOut: { x: 45, z: -5 } }),
    at("d", 60, "smooth", { handleIn: { x: 55, z: -5 }, handleOut: { x: 65, z: 5 } }),
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind },
    { id: "bc", startId: "b", endId: "c", kind },
    { id: "cd", startId: "c", endId: "d", kind },
  ],
});

describe("a copied piece of a chain of curves", () => {
  it.each(["bezier", "smooth"] as const)("brings no handle that only a side left behind used (%s)", (kind) => {
    const profile = chain(kind);
    const before = structuredClone(profile);
    const copied = copySketchSelection(profile, { kind: "segment", id: "bc" })!;
    expect(profile).toEqual(before);
    const [b, c] = copied.points;
    expect([b.handleIn, b.handleOut, b.mode]).toEqual([undefined, { x: 25, z: 5 }, "split"]);
    expect([c.handleIn, c.handleOut, c.mode]).toEqual([{ x: 35, z: 5 }, undefined, "split"]);
    expect(copied.segments).toHaveLength(1);
  });
  it("keeps everything when no side is left behind, the free handle at the end of the chain too", () => {
    const profile = chain();
    expect(copySketchSelection(profile, { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["ab", "bc", "cd"] })).toEqual({ ...profile, images: [] });
    expect(copySketchSelection(profile, { kind: "segment", id: "cd" })!.points[1]).toEqual(profile.points[3]);
  });
});
