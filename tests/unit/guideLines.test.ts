import { describe, expect, it } from "vitest";
import {
  activePlateSpan,
  GUIDE_LINE_FALLBACK_HALF_LENGTH,
  GUIDE_LINE_OVERHANG,
  guideLineAxisTargets,
  guideLineForEdge,
  guideLineIntersections,
  guideLinesForBox,
  nearestPointOnSegment2D,
  newGuideLines,
  noteToGuideLine,
  sameGuideLine,
} from "@/lib/guideLines";
import { boxEdgeTargets, objectSnapOffset, type SnapBox } from "@/lib/objectSnap";
import { guideLines, isGuideLine, normalizeNotes, notesSignature, translateNotes } from "@/lib/workplaneNotes";

const box = { minX: -20, maxX: 40, minY: 0, maxY: 12, minZ: 10, maxZ: 30 };
const plate = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

describe("guide line geometry", () => {
  it("places a guide line along each edge with positive inward, negative outward and zero offsets", () => {
    // Left edge: x = -20; positive moves inwards (+x), negative outwards (-x)
    expect(guideLineForEdge(box, "left", 0, plate)).toEqual({ x: -20, y: 12, z: -100, x2: -20, y2: 12, z2: 100 });
    expect(guideLineForEdge(box, "left", 5, plate)).toEqual({ x: -15, y: 12, z: -100, x2: -15, y2: 12, z2: 100 });
    expect(guideLineForEdge(box, "left", -4, plate)).toEqual({ x: -24, y: 12, z: -100, x2: -24, y2: 12, z2: 100 });

    // Right edge: x = 40; positive moves inwards (-x), negative outwards (+x)
    expect(guideLineForEdge(box, "right", 5, plate)).toEqual({ x: 35, y: 12, z: -100, x2: 35, y2: 12, z2: 100 });
    expect(guideLineForEdge(box, "right", -3, plate)).toEqual({ x: 43, y: 12, z: -100, x2: 43, y2: 12, z2: 100 });

    // Back edge: z = 10; positive moves inwards (+z), negative outwards (-z)
    expect(guideLineForEdge(box, "back", 2, plate)).toEqual({ x: -100, y: 12, z: 12, x2: 100, y2: 12, z2: 12 });
    expect(guideLineForEdge(box, "back", -5, plate)).toEqual({ x: -100, y: 12, z: 5, x2: 100, y2: 12, z2: 5 });

    // Front edge: z = 30; positive moves inwards (-z), negative outwards (+z)
    expect(guideLineForEdge(box, "front", 6, plate)).toEqual({ x: -100, y: 12, z: 24, x2: 100, y2: 12, z2: 24 });
    expect(guideLineForEdge(box, "front", -2, plate)).toEqual({ x: -100, y: 12, z: 32, x2: 100, y2: 12, z2: 32 });
  });

  it("uses a generous fixed length when there is no plate, and overhangs when a body crosses the plate", () => {
    const noPlate = guideLineForEdge(box, "left", 0, null);
    // Box Z middle is 20, fallback half-length is 150 -> [-130, 170]
    expect(noPlate.z).toBe(20 - GUIDE_LINE_FALLBACK_HALF_LENGTH);
    expect(noPlate.z2).toBe(20 + GUIDE_LINE_FALLBACK_HALF_LENGTH);

    const wideBox = { minX: -120, maxX: 110, minY: 0, maxY: 5, minZ: -10, maxZ: 10 };
    const overPlate = guideLineForEdge(wideBox, "front", 0, plate);
    expect(overPlate.x).toBe(-120 - GUIDE_LINE_OVERHANG);
    expect(overPlate.x2).toBe(110 + GUIDE_LINE_OVERHANG);
  });

  it("computes active plate span for single and second plates, or null when missing", () => {
    expect(activePlateSpan(null)).toBeNull();
    expect(activePlateSpan({ width: 200, depth: 180 }, 0)).toEqual({ minX: -100, maxX: 100, minZ: -90, maxZ: 90 });
    expect(activePlateSpan({ width: 200, depth: 180, plates: ["A", "B"] }, 1)).toEqual({ minX: 120, maxX: 320, minZ: -90, maxZ: 90 });
  });

  it("deduplicates edges and existing guide lines regardless of endpoint order", () => {
    const lines = guideLinesForBox(box, ["left", "left", "front"], 5, plate);
    expect(lines).toHaveLength(2);
    const reversed = { x: lines[0].x2, y: lines[0].y2, z: lines[0].z2, x2: lines[0].x, y2: lines[0].y, z2: lines[0].z };
    expect(sameGuideLine(lines[0], reversed)).toBe(true);
    const existing = [{ kind: "line" as const, ...lines[0] }];
    expect(newGuideLines(existing, [reversed, lines[1], lines[1]])).toEqual([lines[1]]);
  });

  it("finds crossings of perpendicular and diagonal guide lines and ignores parallel ones", () => {
    const l1 = { x: -15, y: 12, z: -100, x2: -15, y2: 12, z2: 100 };
    const l2 = { x: -100, y: 12, z: 24, x2: 100, y2: 12, z2: 24 };
    const l3 = { x: 10, y: 12, z: -100, x2: 10, y2: 12, z2: 100 }; // parallel to l1
    const crossings = guideLineIntersections([l1, l2, l3]);
    expect(crossings).toEqual([
      { x: -15, y: 12, z: 24 },
      { x: 10, y: 12, z: 24 },
    ]);

    // Diagonal crossing at (0, 5, 0)
    const d1 = { x: -10, y: 5, z: -10, x2: 10, y2: 5, z2: 10 };
    const d2 = { x: -10, y: 5, z: 10, x2: 10, y2: 5, z2: -10 };
    expect(guideLineIntersections([d1, d2])).toEqual([{ x: 0, y: 5, z: 0 }]);
  });
});

describe("guide line notes normalisation and persistence", () => {
  it("normalises guide lines, rejects degenerate zero-length ones, and keeps old notes intact", () => {
    const notes = normalizeNotes([
      { id: "n1", text: "plain note", x: 1, y: 2, z: 3 },
      { id: "p1", text: "", x: 4, y: 5, z: 6, kind: "point", collapsed: true },
      { id: "g1", text: "ignored", x: -15, y: 12, z: -100, x2: -15, y2: 12, z2: 100, kind: "line", collapsed: true, anchor: { shapeId: "s", normalized: [0, 0, 0] } },
      { id: "bad", text: "", x: 5, y: 5, z: 5, x2: 5, y2: 5, z2: 5, kind: "line" },
    ]);
    expect(notes).toHaveLength(3);
    expect(notes[2]).toEqual({ id: "g1", text: "", x: -15, y: 12, z: -100, x2: -15, y2: 12, z2: 100, kind: "line", collapsed: true });
    expect(isGuideLine(notes[2])).toBe(true);
    expect(guideLines(notes).map((n) => n.id)).toEqual(["g1"]);
    expect(noteToGuideLine(notes[2])).toEqual({ x: -15, y: 12, z: -100, x2: -15, y2: 12, z2: 100 });

    const shifted = translateNotes(notes, 10, 0, -5);
    expect(shifted[2]).toMatchObject({ x: -5, y: 12, z: -105, x2: -5, y2: 12, z2: 95 });

    const otherLine = normalizeNotes([{ id: "g1", text: "", x: -15, y: 12, z: -100, x2: -10, y2: 12, z2: 100, kind: "line", collapsed: true }]);
    expect(notesSignature([notes[2]])).not.toBe(notesSignature(otherLine));
  });
});

describe("snapping onto guide lines", () => {
  it("snaps dragged edges and centre onto an axis-aligned guide line without spurious snapping on the other axis", () => {
    const xLine = { x: 25, y: 10, z: -100, x2: 25, y2: 10, z2: 100 };
    const { x, z } = guideLineAxisTargets([xLine]);
    expect(x).toEqual([{ value: 25, from: -100, to: 100 }]);
    expect(z).toEqual([]);

    const targets: SnapBox[] = [{ minX: 25, maxX: 25, minZ: -100, maxZ: 100, onlyAxis: "x" }];
    // Left edge near 25 -> snaps dx = -0.4; Z near 0 (midpoint of -100..100) must NOT snap
    const edgeSnap = objectSnapOffset({ minX: 25.4, maxX: 45.4, minZ: -9.7, maxZ: 10.3 }, targets, 1);
    expect(edgeSnap.dx).toBeCloseTo(-0.4, 6);
    expect(edgeSnap.dz).toBeNull();
    expect(edgeSnap.guides).toHaveLength(1);
    expect(edgeSnap.guides[0]).toMatchObject({ axis: "x", value: 25 });

    // Centre near 25 -> snaps dx = +0.5
    const centreSnap = objectSnapOffset({ minX: 14.5, maxX: 34.5, minZ: 5, maxZ: 15 }, targets, 1);
    expect(centreSnap.dx).toBeCloseTo(0.5, 6);
    expect(centreSnap.dz).toBeNull();

    // Resize targets only include X, not Z
    expect(boxEdgeTargets(targets, "x").map((t) => t.value)).toEqual([25, 25, 25]);
    expect(boxEdgeTargets(targets, "z")).toEqual([]);
  });

  it("snaps onto a diagonal guide line segment in XZ", () => {
    const diag = { x: 0, y: 0, z: 0, x2: 100, y2: 0, z2: 100 };
    const nearest = nearestPointOnSegment2D(diag, 20, 22);
    expect(nearest.x).toBeCloseTo(21, 6);
    expect(nearest.z).toBeCloseTo(21, 6);

    const targets: SnapBox[] = [{ minX: 0, maxX: 100, minZ: 0, maxZ: 100, segment: { x: 0, z: 0, x2: 100, z2: 100 } }];
    // Box with corner (20, 20.6) near diagonal x=z -> snaps to (20.3, 20.3)
    const snap = objectSnapOffset({ minX: 20, maxX: 40, minZ: 20.6, maxZ: 40.6 }, targets, 1);
    expect(snap.dx).toBeCloseTo(0.3, 6);
    expect(snap.dz).toBeCloseTo(-0.3, 6);
  });
});
