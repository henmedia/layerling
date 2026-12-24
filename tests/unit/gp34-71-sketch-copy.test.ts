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
  // Left smooth, the next smooth line drawn anywhere bent the pasted copy anew.
  it("of a locked smooth outline too", () => {
    const profile = chain("smooth");
    const locked = { ...profile, points: profile.points.map((point) => ({ ...point, locked: true })) };
    const selection = { kind: "segment", id: "bc" } as const;
    expect(copySketchSelection(locked, selection)!.segments).toEqual(copySketchSelection(profile, selection)!.segments);
    expect(copySketchSelection(locked, selection)!.points).toEqual(copySketchSelection(profile, selection)!.points);
  });
  it("keeps everything when no side is left behind, the free handle at the end of the chain too", () => {
    const profile = chain();
    expect(copySketchSelection(profile, { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["ab", "bc", "cd"] })).toEqual({ ...profile, images: [] });
    expect(copySketchSelection(profile, { kind: "segment", id: "cd" })!.points[1]).toEqual(profile.points[3]);
  });
});

describe("a picture pasted more than once", () => {
  const picture = (size: number) => ({ id: "img", name: "ref", dataUrl: "data:", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1, x: 0, z: 0, width: size, depth: size }) as SketchImage;
  const plate = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  it.each([40, 100, 180])("never lies exactly on the copy before it (%i mm wide)", (size) => {
    let profile: SketchProfile = { points: [], segments: [], images: [picture(size)] };
    const copied = copySketchSelection(profile, { kind: "image", id: "img" })!;
    const first = freeSketchPasteOffset(profile, copied, plate);
    // The first copy goes where it always went.
    expect(first).toEqual({ x: size + 10, z: 0 });
    let count = 0;
    for (let turn = 0; turn < 12; turn += 1) {
      profile = pasteSketchClipboard(profile, copied, freeSketchPasteOffset(profile, copied, plate), (prefix) => `${prefix}-${(count += 1)}`).profile;
    }
    expect(new Set(profile.images!.map((image) => `${image.x},${image.z}`)).size).toBe(13);
  });
});
