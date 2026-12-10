import { describe, expect, it } from "vitest";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { faceSharpEdgeIds, pickFaceEdgesSelection } from "@/lib/cadFaceEdges";

function edge(id: number, faceIds: number[], points: number[], angle = 90, extra: Partial<CadModifierEdge> = {}): CadModifierEdge {
  return {
    id,
    faceIds,
    points,
    display: true,
    selectable: true,
    angle,
    boundary: false,
    manifold: true,
    ...extra,
  };
}

describe("faceSharpEdgeIds and pickFaceEdgesSelection (#2554)", () => {
  // Face 0 (floor): 4 outer edges (0..3) + 1 hole edge (4), plus 1 smooth seam edge (5, angle 5°).
  // Face 1 (top): 2 edges (10, 11).
  const edges: CadModifierEdge[] = [
    edge(0, [0, 2], [0, 0, 0, 10, 0, 0]),
    edge(1, [0, 3], [10, 0, 0, 10, 0, 10]),
    edge(2, [0, 4], [10, 0, 10, 0, 0, 10]),
    edge(3, [0, 5], [0, 0, 10, 0, 0, 0]),
    edge(4, [0, 6], [4, 0, 4, 6, 0, 4, 6, 0, 6, 4, 0, 6, 4, 0, 4]),
    edge(5, [0, 7], [2, 0, 2, 3, 0, 2], 5),
    edge(10, [1, 2], [0, 10, 0, 10, 10, 0]),
    edge(11, [1, 3], [10, 10, 0, 10, 10, 10]),
  ];

  it("picks all sharp edges of a face (outer boundary and hole) and skips smooth edges", () => {
    expect(faceSharpEdgeIds(edges, 0, 25, false)).toEqual([0, 1, 2, 3, 4]);
    expect(faceSharpEdgeIds(edges, 0, 3, false)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(faceSharpEdgeIds(edges, 1, 25, false)).toEqual([10, 11]);
  });

  it("plain click replaces the current selection; Shift/Ctrl adds and toggles off when all are already picked", () => {
    const first = pickFaceEdgesSelection(edges, [10], 0, 25, false, false);
    expect(first).toEqual({ edgeIds: [0, 1, 2, 3, 4], changed: true, matchedCount: 5 });

    const added = pickFaceEdgesSelection(edges, first.edgeIds, 1, 25, false, true);
    expect(added).toEqual({ edgeIds: [0, 1, 2, 3, 4, 10, 11], changed: true, matchedCount: 2 });

    // Clicking face 1 again with Shift/Ctrl removes its edges while keeping face 0's edges.
    const removed = pickFaceEdgesSelection(edges, added.edgeIds, 1, 25, false, true);
    expect(removed).toEqual({ edgeIds: [0, 1, 2, 3, 4], changed: true, matchedCount: 2 });

    // If only part of face 1 is selected, Shift/Ctrl+click adds the rest instead of removing.
    const partial = pickFaceEdgesSelection(edges, [0, 10], 1, 25, false, true);
    expect(partial).toEqual({ edgeIds: [0, 10, 11], changed: true, matchedCount: 2 });
  });

  it("returns unchanged selection when no edge of the clicked face meets the sharp threshold", () => {
    const smoothOnly = [
      edge(20, [8, 9], [0, 0, 0, 5, 0, 0], 10),
      edge(21, [8, 10], [5, 0, 0, 5, 0, 5], 12),
    ];
    const result = pickFaceEdgesSelection(smoothOnly, [0, 1], 8, 25, false, false);
    expect(result).toEqual({ edgeIds: [0, 1], changed: false, matchedCount: 0 });
  });

  it("follows tangent chains when tangentChain is enabled", () => {
    // Edge 30 borders face 0 along +X; edge 31 continues smoothly along +X on another face (face 9).
    const chainEdges = [
      edge(30, [0, 2], [0, 0, 0, 5, 0, 0], 90),
      edge(31, [9, 2], [5, 0, 0, 10, 0, 0], 90),
      // Edge 32 meets at 90° (not tangent).
      edge(32, [9, 3], [10, 0, 0, 10, 0, 5], 90),
    ];
    expect(faceSharpEdgeIds(chainEdges, 0, 25, false)).toEqual([30]);
    expect(faceSharpEdgeIds(chainEdges, 0, 25, true)).toEqual([30, 31]);
  });
});
