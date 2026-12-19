import { describe, expect, it } from "vitest";
import { copySketchSelection, freeSketchPasteOffset, pasteSketchClipboard } from "@/lib/sketchClipboard";
import type { SketchProfile } from "@/types/layerling";

function idFactory() {
  let next = 0;
  return (prefix: string) => `${prefix}-${(next += 1)}`;
}

describe("audit gp18-06: sketchClipboard selection on pre-existing crossings", () => {
  it("does not include unrelated crossing points from existing lines in pasted pointIds", () => {
    // Two existing lines crossing at (5, 5) without a shared vertex (e.g. after moving a shape over another,
    // where onlyMovesPoints skips addLineIntersectionPoints).
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 0, z: 10 },
        { id: "d", x: 10, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
    };
    const copied = copySketchSelection(profile, { kind: "segment", id: "s1" })!;
    const pasted = pasteSketchClipboard(profile, copied, { x: 50, z: 0 }, idFactory());

    // The pasted line sits at x in [50, 60] and crosses nothing; only its 2 endpoints belong to the selection.
    expect(pasted.segmentIds).toHaveLength(1);
    expect(pasted.pointIds).toHaveLength(2);
    for (const id of pasted.pointIds) {
      const pt = pasted.profile.points.find((p) => p.id === id)!;
      expect(pt.x).toBeGreaterThanOrEqual(50);
    }
  });

  it("still includes crossing points created on pasted segments", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 5 },
        { id: "b", x: 20, z: 5 },
        { id: "c", x: 5, z: 0 },
        { id: "d", x: 5, z: 10 },
      ],
      segments: [
        { id: "h", startId: "a", endId: "b", kind: "line" },
        { id: "v", startId: "c", endId: "d", kind: "line" },
      ],
    };
    // Copy vertical line v and paste it at x = 15 so it crosses existing horizontal line h at (15, 5),
    // while existing h and v also cross at (5, 5).
    const copied = copySketchSelection(profile, { kind: "segment", id: "v" })!;
    const pasted = pasteSketchClipboard(profile, copied, { x: 10, z: 0 }, idFactory());

    // Pasted vertical line at x = 15 is split into 2 segments with 3 points (x = 15); the existing crossing at (5, 5) is excluded.
    expect(pasted.segmentIds).toHaveLength(2);
    expect(pasted.pointIds).toHaveLength(3);
    for (const id of pasted.pointIds) {
      const pt = pasted.profile.points.find((p) => p.id === id)!;
      expect(pt.x).toBeCloseTo(15, 9);
    }
  });

  it("finds a free paste offset across blockers with curved and straight segments", () => {
    const ring = (prefix: string, ox: number, oz: number): SketchProfile => ({
      points: [
        { id: `${prefix}a`, x: ox, z: oz, handleIn: { x: ox - 2, z: oz + 2 }, handleOut: { x: ox + 2, z: oz - 2 }, mode: "smooth" },
        { id: `${prefix}b`, x: ox + 20, z: oz, handleIn: { x: ox + 18, z: oz - 2 }, handleOut: { x: ox + 22, z: oz + 2 }, mode: "smooth" },
        { id: `${prefix}c`, x: ox + 20, z: oz + 20 },
        { id: `${prefix}d`, x: ox, z: oz + 20 },
      ],
      segments: [
        { id: `${prefix}ab`, startId: `${prefix}a`, endId: `${prefix}b`, kind: "bezier" },
        { id: `${prefix}bc`, startId: `${prefix}b`, endId: `${prefix}c`, kind: "line" },
        { id: `${prefix}cd`, startId: `${prefix}c`, endId: `${prefix}d`, kind: "line" },
        { id: `${prefix}da`, startId: `${prefix}d`, endId: `${prefix}a`, kind: "line" },
      ],
    });
    const base = ring("", 0, 0);
    const rightBlocker = ring("r", 30, 0);
    const belowBlocker = ring("b", 0, 40);
    const profile: SketchProfile = {
      points: [...base.points, ...rightBlocker.points, ...belowBlocker.points],
      segments: [...base.segments, ...rightBlocker.segments, ...belowBlocker.segments],
    };
    const copied = copySketchSelection(profile, {
      kind: "multiple",
      pointIds: base.points.map((p) => p.id),
      segmentIds: base.segments.map((s) => s.id),
    })!;
    const offset = freeSketchPasteOffset(profile, copied, { minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
    expect(offset).toEqual({ x: 30, z: 40 });
  });
});
