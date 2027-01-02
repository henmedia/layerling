import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: align_objects anchorId and middleOnSide validation", () => {
  const shapes = [
    { id: "a", name: "A", locked: false },
    { id: "b", name: "B", locked: false },
    { id: "other", name: "Other", locked: false },
  ];

  function makeScope(onAlign?: (middleOnSide: boolean) => void) {
    return {
      ALIGN_PLATE_ID: "__plate__",
      mcpObjectIds: (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []),
      currentShapes: () => shapes,
      selectedIdsRef: { current: [] },
      setSelectedIds: () => {},
      placementWorkplaneRef: { current: null },
      alignAxesForWorkplane: () => null,
      effectiveAlignmentAnchorId: (_sel: unknown, req: string | null) => req,
      alignedShapesForSelection: (_all: unknown, _ids: unknown, _sel: unknown, _anchor: unknown, _axis: unknown, _target: unknown, _axes: unknown, middleOnSide: boolean) => {
        onAlign?.(middleOnSide);
        return { nextShapes: shapes, moved: 0 };
      },
      alignmentLabel: () => "left",
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
  }

  it("refuses anchorId that is neither 'plate' nor one of the aligned objects", async () => {
    const scope = makeScope();
    await expect(runMcpAction("align_objects", { ids: ["a", "b"], axis: "x", target: "min", anchorId: "missing" }, scope))
      .rejects.toThrow('align_objects anchorId must be one of the objects being aligned or "plate"');
    await expect(runMcpAction("align_objects", { ids: ["a", "b"], axis: "x", target: "min", anchorId: "other" }, scope))
      .rejects.toThrow('align_objects anchorId must be one of the objects being aligned or "plate"');
  });

  it("parses middleOnSide as a boolean switch ('true'/'false'/blank/null) and refuses invalid values", async () => {
    const seen: boolean[] = [];
    const scope = makeScope((flag) => seen.push(flag));
    await expect(runMcpAction("align_objects", { ids: ["a", "b"], axis: "x", target: "min", middleOnSide: "yes" }, scope))
      .rejects.toThrow("middleOnSide must be true or false");
    await runMcpAction("align_objects", { ids: ["a", "b"], axis: "x", target: "min", anchorId: "a", middleOnSide: "true" }, scope);
    await runMcpAction("align_objects", { ids: ["a", "b"], axis: "x", target: "min", anchorId: "a", middleOnSide: "" }, scope);
    expect(seen).toEqual([true, false]);
  });
});
