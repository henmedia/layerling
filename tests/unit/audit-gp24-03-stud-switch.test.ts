// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { SnapGridControl } from "@/components/workplane/ShapeInspector";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { hasBrickShape, shouldShowStudUnit } from "@/components/workplane/UnitsSwitch";
import { placeCustomShape } from "@/lib/customShapePackage";
import { WORKSPACE_UNIT_OPTIONS } from "@/lib/measurementUnits";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE, snapGridForUnits, workspaceForUnits } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeWithParametricSource } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeBrick(id = "brick-1"): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id });
}

function makeBox(id = "box-1"): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id });
}

describe("Audit gp24-03: shouldShowStudUnit / hasBrickShape edge cases", () => {
  it("recognizes bricks preserved via parametricSource so inspector and viewport switches agree", () => {
    const brick = makeBrick();
    const bakedBrick = {
      ...brick,
      kind: "mesh",
      parametricSource: {
        kind: "brick",
        width: brick.width,
        depth: brick.depth,
        height: brick.height,
        size: brick.size,
        rotation: 0,
        rotationX: 0,
        rotationZ: 0,
      },
    } as unknown as WorkplaneShape;

    // ShapeInspector resolves parametricSource before rendering; viewport must match it.
    expect(shapeWithParametricSource(bakedBrick).kind).toBe("brick");
    expect(hasBrickShape([bakedBrick])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [bakedBrick])).toBe(true);
    expect(hasBrickShape([{ kind: "group", groupedShapes: [makeBox(), bakedBrick] }])).toBe(true);
  });

  it("recognizes bricks and brick groups preserved in edgeTreatmentHistory (fillet/chamfer/shell)", () => {
    const brick = makeBrick();
    const box = makeBox();
    const chamferedBrick = {
      ...brick,
      kind: "mesh",
      edgeTreatmentHistory: [{ id: "e1", createdAt: 1, feature: { kind: "chamfer", amount: 0.5, edgeCount: 1 }, before: brick }],
    } as unknown as WorkplaneShape;
    const filletedBrickGroup = {
      ...box,
      kind: "mesh",
      edgeTreatmentHistory: [{
        id: "e2",
        createdAt: 1,
        feature: { kind: "fillet", amount: 0.5, edgeCount: 1 },
        before: { ...box, kind: "group", groupedShapes: [box, brick] },
      }],
    } as unknown as WorkplaneShape;
    const chamferedBox = {
      ...box,
      kind: "mesh",
      edgeTreatmentHistory: [{ id: "e3", createdAt: 1, feature: { kind: "chamfer", amount: 0.5, edgeCount: 1 }, before: box }],
    } as unknown as WorkplaneShape;

    expect(hasBrickShape([chamferedBrick])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [chamferedBrick])).toBe(true);
    expect(hasBrickShape([filletedBrickGroup])).toBe(true);
    expect(shouldShowStudUnit("Imperial", [filletedBrickGroup])).toBe(true);
    expect(hasBrickShape([chamferedBox])).toBe(false);
    expect(shouldShowStudUnit("Metric (Default)", [chamferedBox])).toBe(false);
  });

  it("transitions cleanly across undo, redo, paste, delete of last brick, group editing, My shapes, and settings", () => {
    const brick = makeBrick();
    const box = makeBox();

    // Empty -> add brick -> delete last brick -> undo -> redo -> paste
    expect(shouldShowStudUnit("Metric (Default)", [])).toBe(false);
    expect(shouldShowStudUnit("Metric (Default)", [box, brick])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [box])).toBe(false);
    // Deleting last brick while already in Bricks units keeps stud visible until user switches away.
    expect(shouldShowStudUnit("Bricks", [box])).toBe(true);
    const switchedToMetric = workspaceForUnits({ ...DEFAULT_WORKPLANE_WORKSPACE, units: "Bricks", scale: "1:1 (studs)" }, "Metric (Default)");
    expect(shouldShowStudUnit(switchedToMetric.units, [box])).toBe(false);

    // Group editing: brick inside group -> open group (parts in shapes) -> delete brick -> cancel restores group
    const group = { ...box, id: "g1", kind: "group", groupedShapes: [box, brick] } as WorkplaneShape;
    expect(shouldShowStudUnit("Metric (Default)", [group])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [box, brick])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [box])).toBe(false);
    expect(shouldShowStudUnit("Metric (Default)", [group])).toBe(true);

    // My shapes drop keeps kind === "brick"
    const placed = placeCustomShape({ shapes: [brick], notes: [] }, { x: 10, y: 0, z: 10 }, []);
    expect(shouldShowStudUnit("Metric (Default)", placed.shapes)).toBe(true);

    // Settings dialog always offers Bricks even on an empty design
    expect(WORKSPACE_UNIT_OPTIONS).toContain("Bricks");
    const emptyBrickWs = workspaceForUnits(DEFAULT_WORKPLANE_WORKSPACE, "Bricks");
    expect(emptyBrickWs.units).toBe("Bricks");
    expect(emptyBrickWs.scale).toBe("1:1 (studs)");
    expect(snapGridForUnits("Bricks", "1/8 in")).toBe("1.0 mm");
    expect(shouldShowStudUnit(emptyBrickWs.units, [])).toBe(true);

    // UI parity between SnapGridControl and SnapGridPointerMenu
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const labels = (selector: string) =>
      [...document.querySelectorAll<HTMLButtonElement>(`${selector} .snap-units button`)].map((btn) => btn.textContent || btn.getAttribute("aria-label"));
    try {
      const chamferedBrick = {
        ...brick,
        kind: "mesh",
        edgeTreatmentHistory: [{ id: "e1", createdAt: 1, feature: { kind: "chamfer", amount: 0.5, edgeCount: 1 }, before: brick }],
      } as unknown as WorkplaneShape;
      const show = shouldShowStudUnit("Metric (Default)", [chamferedBrick]);
      act(() => root.render([
        createElement(SnapGridControl, { key: "row", units: "Metric (Default)", scale: "1:1 (millimeters)", showStuds: show, onUnitsChange: vi.fn(), snap: "Off", snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() }),
        createElement(SnapGridPointerMenu, { key: "menu", units: "Metric (Default)", scale: "1:1 (millimeters)", showStuds: show, onUnitsChange: vi.fn(), snap: "Off", x: 20, y: 20, onSnapChange: vi.fn(), onClose: vi.fn() }),
      ]));
      expect(labels(".snap-row")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);
      expect(labels(".snap-menu-at-pointer")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
