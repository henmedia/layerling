import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { matchingEdgeIds, sameNumberedEdgeIds, sharpAngleForEdges } from "@/lib/edgeMatching";
import { selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

function edge(id: number, angle: number, x: number, overrides: Partial<CadModifierEdge> = {}): CadModifierEdge {
  return {
    id,
    angle,
    points: [x, 0, 0, x, 10, 0],
    display: true,
    selectable: true,
    boundary: false,
    manifold: true,
    ...overrides,
  };
}

describe("Audit gp19-11: shallow-angle stored edge rematching and relaying", () => {
  it("preserves shallow (< 25 deg) selectable stored edges without lowering threshold for sharp-only or 0-deg corner edges", () => {
    const oldEdges = [
      edge(0, 19.7, 0),
      edge(1, 90, 5),
      edge(2, 0.2, 10),
    ];
    // Sharp-only and unselectable/smooth corner edges keep the 25 deg threshold unchanged.
    expect(sharpAngleForEdges(oldEdges, [1], 25)).toBe(25);
    expect(sharpAngleForEdges(oldEdges, [1, 2], 25)).toBe(25);
    expect(sharpAngleForEdges(oldEdges, [0], 25)).toBe(19);
    expect(sharpAngleForEdges(oldEdges, [1, 0], 25)).toBe(19);

    // Mixed sharp + shallow edges stretched so the shallow edge drops from 19.7 deg to 13.5 deg:
    const freshEdges = [
      edge(0, 13.5, 0),
      edge(1, 90, 5),
      edge(2, 0.2, 10),
    ];
    const oldAngle = sharpAngleForEdges(oldEdges, [1, 0], 25);
    const freshAngle = oldAngle < 25 ? 1 : 25;
    const oldSel = oldEdges.filter((e) => selectableCadModifierEdge(e, oldAngle)).map((e) => e.id);
    const freshSel = freshEdges.filter((e) => selectableCadModifierEdge(e, freshAngle)).map((e) => e.id);

    expect(sameNumberedEdgeIds(oldEdges, [1, 0], freshEdges, freshSel, oldSel)).toEqual([1, 0]);
    expect(matchingEdgeIds(oldEdges, [0], freshEdges, freshSel)).toEqual([0]);

    // Counter-proof: hardcoded sharpAngle = 25 drops edge 0 from both matchers.
    const oldSel25 = oldEdges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);
    const freshSel25 = freshEdges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);
    expect(sameNumberedEdgeIds(oldEdges, [1, 0], freshEdges, freshSel25, oldSel25)).toEqual([1]);
    expect(matchingEdgeIds(oldEdges, [0], freshEdges, freshSel25)).toBeNull();
  });

  it("wires sharpAngleForEdges into resolveEditedEdgeIds and relaidEdgeTreatment", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const rStart = src.indexOf("const resolveEditedEdgeIds = useCallback(");
    const rEnd = src.indexOf("resolveEditedEdgeIdsRef.current = ", rStart);
    expect(rStart).toBeGreaterThan(-1);
    expect(rEnd).toBeGreaterThan(rStart);
    const rBody = src.slice(rStart, rEnd);
    expect(rBody).toContain("sharpAngleForEdges(oldEdges, storedIds, sharpAngle)");
    expect(rBody).toContain("selectable(oldEdges, oldAngle)");
    expect(rBody).toContain("selectable(fresh.edges, freshAngle)");

    const lStart = src.indexOf("const relaidEdgeTreatment = useCallback(");
    const lEnd = src.indexOf("}, [edgeTreatedShape, prepareCadModifierForMcp]);", lStart);
    expect(lStart).toBeGreaterThan(-1);
    expect(lEnd).toBeGreaterThan(lStart);
    const lBody = src.slice(lStart, lEnd);
    expect(lBody).toContain("sharpAngleForEdges(oldEdges, storedIds, sharpAngle)");
    expect(lBody).toContain("sharpAngle: freshAngle");
  });
});
