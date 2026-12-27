import { describe, expect, it } from "vitest";
import { mcpPickedEdgeIds } from "@/components/LayerlingEditor";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

const sampleEdges: CadModifierEdge[] = [
  { id: 1, points: [0, 0, 0, 10, 0, 0], display: true, selectable: true, angle: 90, boundary: false, manifold: true },
  { id: 2, points: [10, 0, 0, 10, 10, 0], display: true, selectable: true, angle: 90, boundary: false, manifold: true },
  { id: 3, points: [0, 0, 0, 0, 0, 10], display: false, selectable: false, angle: 10, boundary: false, manifold: true },
];

describe("Audit gp39-12: mcpPickedEdgeIds with allEdges and empty edgeIds", () => {
  it("accepts edgeIds: [] when allEdges is true (as required by the apply_edge_treatment schema)", () => {
    const picked = mcpPickedEdgeIds({ edgeIds: [], allEdges: true }, sampleEdges, 25);
    expect(picked.selectedEdgeIds).toEqual([1, 2]);
    expect(picked.selectableIds).toEqual([1, 2]);
  });

  it("still accepts omitted edgeIds when allEdges is true, and still refuses empty or malformed edgeIds otherwise", () => {
    expect(mcpPickedEdgeIds({ allEdges: true }, sampleEdges, 25).selectedEdgeIds).toEqual([1, 2]);
    expect(() => mcpPickedEdgeIds({ edgeIds: [] }, sampleEdges, 25)).toThrow(/edgeIds/);
    expect(() => mcpPickedEdgeIds({ edgeIds: ["bogus"], allEdges: true }, sampleEdges, 25)).toThrow(/edgeIds/);
    expect(() => mcpPickedEdgeIds({ edgeIds: "nope", allEdges: true }, sampleEdges, 25)).toThrow(/edgeIds/);
  });
});
