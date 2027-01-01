import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ALL_MATE_AXES, pointMotion, pointTurnAboutAxis, pointTurnAboutPivot } from "@/lib/mateFaces";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

const piece = editorSource("const applyMateFaces = useCallback(", "// The thread insert tool (PR #1828):");

function createStage(targetShapeId: string | null) {
  let shapes = [box("a", 0), box("b", 50)];
  let selectedIds = ["a"];
  let mateTool: Record<string, unknown> | null = {
    sourceId: "a",
    step: "ready",
    mode: "point",
    source: null,
    target: null,
    sourcePoint: { shapeId: "a", point: { x: 10, y: 0, z: 0 } },
    targetPoint: { shapeId: targetShapeId, point: { x: 40, y: 0, z: 0 } },
    gap: 0,
    center: false,
    axes: ALL_MATE_AXES,
    pair: 1,
    pivot: null,
    axisPoint: null,
  };
  const committed: WorkplaneShape[][] = [];

  const render = editorPiece<() => void>(
    piece,
    () => ({
      THREE,
      shapes,
      selectedIds,
      mateTool,
      setMateTool: (next: Record<string, unknown> | null) => { mateTool = next; },
      setNotice: () => undefined,
      t: (k: string) => k,
      pointMotion,
      pointTurnAboutPivot,
      pointTurnAboutAxis,
      pointMatedShapes: (list: WorkplaneShape[]) => list.map((s) => (s.id === "a" ? { ...s, x: 30 } : s)),
      pointTurnedShapes: (list: WorkplaneShape[]) => list,
      mateFaceCentres: () => null,
      matedShapes: (list: WorkplaneShape[]) => list,
      matePrints: () => ({}),
      commitShapes: (next: WorkplaneShape[]) => { committed.push(next); },
      layFlatPickMode: false,
      alignMode: false,
      mirrorMode: false,
      pivotPickMode: false,
      alignFramePickMode: false,
      arrayTool: null,
      scalePercentTool: null,
      shellTool: null,
      lidTool: null,
      moldTool: null,
      cookieCutterTool: null,
      adapterTool: null,
      cableTool: null,
      flexiTool: null,
      jigsawTool: null,
      cutOutTool: null,
      punchTool: null,
      deleteFaceTool: null,
      edgeModifier: null,
      splitSession: null,
      simplifyToolId: null,
      holePatternTool: null,
      faceTool: null,
      supportRibTool: null,
      stencilBridgeTool: null,
      paintTool: null,
      threadInsertTool: null,
    }),
    "applyMateFaces",
  );

  let applyMateFaces = render();
  return {
    get mateTool() { return mateTool; },
    get committed() { return committed; },
    apply: () => applyMateFaces(),
    setShapes: (next: WorkplaneShape[]) => {
      shapes = next;
      applyMateFaces = render();
    },
    setSelectedIds: (next: string[]) => {
      selectedIds = next;
      applyMateFaces = render();
    },
  };
}

describe("audit gp35-49: Point to point closes when its target body is deleted or hidden (gp35-27 follow-up 4)", () => {
  it("closes Point to point when targetPoint's body is deleted while source stays selected", () => {
    const s = createStage("b");
    expect(s.mateTool).not.toBeNull();
    // Delete body B (e.g. MCP delete_objects) while A stays selected
    s.setShapes([box("a", 0)]);
    expect(s.mateTool).toBeNull();
  });

  it("closes Point to point when targetPoint's body is hidden", () => {
    const s = createStage("b");
    s.setShapes([box("a", 0), box("b", 50, { hidden: true })]);
    expect(s.mateTool).toBeNull();
  });

  it("keeps Point to point ready when targetPoint is a reference point (shapeId: null) and another body is deleted", () => {
    const s = createStage(null);
    s.setShapes([box("a", 0)]);
    expect(s.mateTool).not.toBeNull();
    expect(s.mateTool?.step).toBe("ready");
    s.apply();
    expect(s.committed).toHaveLength(1);
  });
});
