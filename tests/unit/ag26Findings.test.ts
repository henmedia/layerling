import { describe, expect, it } from "vitest";
import { pasteSketchClipboard } from "@/lib/sketchClipboard";
import { applySketchFillet } from "@/lib/sketchFilletChamfer";
import { cropImage, uncropImage } from "@/lib/sketchImageTransform";
import { mirrorSketchSelection } from "@/lib/sketchMirror";
import { withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
import type { SketchImage, SketchProfile } from "@/types/layerling";

// Antigravity round 26.

let counter = 0;
const createId = (prefix: string) => `${prefix}-${++counter}`;

const square = (locked = false): SketchProfile => ({
  points: [
    { id: "p1", x: 0, z: 0, mode: "corner", ...(locked ? { locked: true } : {}) },
    { id: "p2", x: 20, z: 0, mode: "corner", ...(locked ? { locked: true } : {}) },
    { id: "p3", x: 20, z: 20, mode: "corner", ...(locked ? { locked: true } : {}) },
    { id: "p4", x: 0, z: 20, mode: "corner", ...(locked ? { locked: true } : {}) },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
});

describe("smooth handles leave locked points alone (finding 12)", () => {
  it("keeps the handles and kind of a locked point on a smooth curve", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", locked: true, handleOut: { x: 1, z: 5 } },
        { id: "b", x: 10, z: 5, mode: "corner", locked: true, handleIn: { x: 9, z: 0 } },
        { id: "c", x: 20, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "smooth" },
        { id: "s2", startId: "b", endId: "c", kind: "smooth" },
      ],
    };
    const next = withSmoothSketchHandles(profile);
    const byId = new Map(next.points.map((point) => [point.id, point]));
    expect(byId.get("a")).toEqual(profile.points[0]);
    expect(byId.get("b")).toEqual(profile.points[1]);
    expect(byId.get("c")?.mode).toBe("smooth");
  });
});

describe("cropping a large picture far in (finding 13)", () => {
  const image: SketchImage = {
    id: "img", name: "photo.png", dataUrl: "data:,", mimeType: "image/png", pixelWidth: 1000, pixelHeight: 1000,
    x: 0, z: 0, width: 100, depth: 100,
  };
  it("keeps at least the share normalizeImageCrop keeps, and uncrop gives the whole picture back", () => {
    const cropped = cropImage(image, "e", { x: -200, z: 0 });
    // 2 % of 100 mm, not 0.5 mm.
    expect(cropped.width).toBeCloseTo(2, 6);
    const shownShare = 1 - (cropped.crop?.left ?? 0) - (cropped.crop?.right ?? 0);
    expect(cropped.width / shownShare).toBeCloseTo(100, 4);
    const back = uncropImage({ ...image, ...cropped });
    expect(back.width).toBeCloseTo(100, 4);
    expect(back.depth).toBeCloseTo(100, 4);
    expect(back.x).toBeCloseTo(0, 4);
  });
  it("still stops at 0.5 mm for a small picture", () => {
    const small = { ...image, width: 10, depth: 10 };
    expect(cropImage(small, "w", { x: 200, z: 0 }).width).toBeCloseTo(0.5, 6);
  });
});

describe("pasted and mirrored copies of a locked outline (finding 14)", () => {
  it("pastes the points unlocked", () => {
    const original = square(true);
    const pasted = pasteSketchClipboard(original, { points: original.points, segments: original.segments, images: [] }, { x: 30, z: 0 }, createId);
    const copies = pasted.profile.points.filter((point) => !original.points.some((own) => own.id === point.id));
    expect(copies).toHaveLength(4);
    expect(copies.every((point) => !point.locked)).toBe(true);
    expect(pasted.profile.points.filter((point) => original.points.some((own) => own.id === point.id)).every((point) => point.locked)).toBe(true);
  });
  it("mirrors the points unlocked", () => {
    const original = square(true);
    const mirrored = mirrorSketchSelection(original, { kind: "multiple", pointIds: ["p1", "p2", "p3", "p4"], segmentIds: ["s1", "s2", "s3", "s4"] }, { point: { x: 40, z: 0 }, direction: { x: 0, z: 1 } }, createId);
    expect(mirrored).not.toBeNull();
    const copies = mirrored!.profile.points.filter((point) => !original.points.some((own) => own.id === point.id));
    expect(copies).toHaveLength(4);
    expect(copies.every((point) => !point.locked)).toBe(true);
  });
});

describe("a corner kept for a construction line stays locked (finding 15)", () => {
  it("keeps the lock on the corner point after a fillet", () => {
    const profile = square();
    profile.points[1] = { ...profile.points[1], locked: true };
    profile.points.push({ id: "c", x: 40, z: -20 });
    profile.segments.push({ id: "guide", startId: "p2", endId: "c", kind: "line", construction: true });
    const result = applySketchFillet(profile, "p2", 3, createId);
    expect(result).not.toBeNull();
    expect(result!.profile.points.find((point) => point.id === "p2")?.locked).toBe(true);
  });
});
