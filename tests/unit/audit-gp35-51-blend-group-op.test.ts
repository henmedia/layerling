// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const part = (id: string, x: number): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color: "#e64b3c", x, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
} as WorkplaneShape);

const blendGroup = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...part("blend", 0), kind: "group", groupOperation: "blend", blendRadius: 4, blendDetail: "fine", width: 40, size: 40,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [part("a", -10), part("b", 10)], ...over,
} as WorkplaneShape);

const hullGroup = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...part("hull", 0), kind: "group", groupOperation: "hull", hullKeepHoles: true, width: 40, size: 40,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [part("a", -10), part("b", 10)], ...over,
} as WorkplaneShape);

function hullToggleCount(shape: WorkplaneShape) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onHullKeepHolesChange: () => {},
  })));
  const count = [...container.querySelectorAll("label.check-property > span")].filter((el) => el.textContent?.trim() === "Keep the parts' holes").length;
  act(() => root!.unmount());
  container.remove();
  root = null;
  return count;
}

describe("audit gp35-51: groupOperation cleared when parts are dropped, guarded in MCP and Hull inspector", () => {
  it("strips groupOperation and blend/hull fields in withGroupColorsAsPaint for single-colour groups", () => {
    const blend = blendGroup();
    const blendAfter = withGroupColorsAsPaint(blend, { ...blend, id: "blend-rounded" });
    expect(blendAfter.groupedShapes).toBeUndefined();
    expect(blendAfter.groupOperation).toBeUndefined();
    expect(blendAfter.blendRadius).toBeUndefined();
    expect(blendAfter.blendDetail).toBeUndefined();
    const blendSummary = mcpShapeSummary(blendAfter);
    expect("blendRadius" in blendSummary).toBe(false);
    expect("blendDetail" in blendSummary).toBe(false);

    const hull = hullGroup();
    const hullAfter = withGroupColorsAsPaint(hull, { ...hull, id: "hull-rounded" });
    expect(hullAfter.groupedShapes).toBeUndefined();
    expect(hullAfter.groupOperation).toBeUndefined();
    expect(hullAfter.hullKeepHoles).toBeUndefined();
    const hullSummary = mcpShapeSummary(hullAfter);
    expect("keepHoles" in hullSummary).toBe(false);
  });

  it("hides blend/hull MCP fields and the Hull keep-holes toggle on legacy saved shapes without groupedShapes", () => {
    const legacyBlend = blendGroup({ groupedShapes: undefined });
    const legacyBlendSummary = mcpShapeSummary(legacyBlend);
    expect("blendRadius" in legacyBlendSummary).toBe(false);
    expect("blendDetail" in legacyBlendSummary).toBe(false);

    const legacyHull = hullGroup({ groupedShapes: undefined });
    const legacyHullSummary = mcpShapeSummary(legacyHull);
    expect("keepHoles" in legacyHullSummary).toBe(false);
    expect(hullToggleCount(legacyHull)).toBe(0);

    // Control: a real hull with parts still shows its toggle and MCP keepHoles field.
    expect(mcpShapeSummary(hullGroup())).toMatchObject({ keepHoles: true });
    expect(hullToggleCount(hullGroup())).toBe(1);
  });
});
