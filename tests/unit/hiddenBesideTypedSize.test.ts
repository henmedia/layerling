import { readFileSync } from "node:fs";
import * as THREE from "three";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as viewportCode from "@/components/WorkplaneViewport";
import * as overlays from "@/components/workplane/ViewportOverlays";
import * as transformPatches from "@/components/workplane/transformPatches";
import * as resizing from "@/components/workplane/viewportResize";
import * as shapeObjects from "@/components/workplane/viewportShapeObjects";
import * as bentTubeEnds from "@/lib/bentTubeEnds";
import * as boxFrame from "@/lib/boxFrame";
import * as dimensionSides from "@/lib/dimensionSides";
import * as fieldFormulas from "@/lib/fieldFormulas";
import * as hiddenSelection from "@/lib/hiddenSelection";
import * as liftGeometry from "@/lib/liftGeometry";
import { parseLengthMm, resolveLengthMm } from "@/lib/measurementUnits";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import * as pulleyGeometry from "@/lib/pulleyGeometry";
import * as rulerDimensions from "@/lib/rulerDimensions";
import * as scaleByPercent from "@/lib/scaleByPercent";
import * as starGeometry from "@/lib/starGeometry";
import * as workplaneSettings from "@/lib/workplaneSettings";
import * as workplaneShapes from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * One visible body selected with hidden ones counted as several: a typed diameter made an oval of a screw hole or a sector, and the
 * calculation of a hidden body stood in the box. The view's own functions run here, taken out of its source.
 */
const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8").replace(/\r\n/g, "\n");
const part = (from: string, to: string) => {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  expect([start, end].every((at) => at > -1), `${from} ... ${to}`).toBe(true);
  return source.slice(start, end);
};
const modules = [
  viewportCode, overlays, transformPatches, resizing, shapeObjects, bentTubeEnds, boxFrame, dimensionSides, fieldFormulas, hiddenSelection, liftGeometry, pulleyGeometry,
  rulerDimensions, scaleByPercent, starGeometry, workplaneSettings, workplaneShapes,
] as unknown as Record<string, unknown>[];

type Mark = { key: string; axis: string; handleKey: string; label: string; labelX: number; labelY: number };
type View = {
  beginDimensionEdit: (mark: Mark) => void; beginCornerEdit: (handleKey: string) => void;
  commitDimensionEdit: (aroundCenter?: boolean, proportional?: boolean) => void; commitCornerEdit: (aroundCenter?: boolean) => void;
};
const { canonicalizeShape, shapeDepth, shapeWidth } = workplaneShapes;

/** The view's size boxes over these bodies: a number typed at a mark, as the box takes it over. */
function sizeBoxes(shapes: WorkplaneShape[], selectedIds = shapes.map((shape) => shape.id)) {
  const state = { shapes, steps: 0, dimension: null as Record<string, unknown> | null, corner: null as { entries: { axis: string; value: string }[] } | null };
  let open = 0;
  const scope: Record<string, unknown> = {
    THREE,
    useCallback: (run: unknown) => run,
    parseMeasureMm: parseLengthMm,
    resolveMeasureMm: resolveLengthMm,
    shapesRef: { get current() { return state.shapes; } },
    selectedIdsRef: { current: selectedIds },
    placementWorkplaneRef: { current: horizontalPlacementWorkplane() },
    workspaceRef: { current: workplaneSettings.DEFAULT_WORKPLANE_WORKSPACE },
    lastResizeAnchorRef: { current: null }, cornerRulerModelRef: { current: [] }, growFromCenterRef: { current: false }, proportionLockRef: { current: false },
    dimensionEditedRef: { current: true }, cornerEditedRef: { current: new Set<string>() }, suppressNextCornerEditRef: { current: false },
    transformOverlayRef: { current: { dimensions: { "near-right": ["width", "depth"].map((axis) => ({ key: axis, axis, handleKey: "near-right", label: "1", labelX: 0, labelY: 0 })) } } },
    setPinnedMeasureKey: () => {},
    setEditingDimension: (edit: Record<string, unknown> | null) => { state.dimension = edit; },
    setEditingCorner: (edit: typeof state.corner) => { state.corner = edit; },
    get editingDimension() { return state.dimension; },
    get editingCorner() { return state.corner; },
    onInteractionActiveChange: (active: boolean) => { open += active ? 1 : -1; if (active) state.steps += 1; },
    onUpdateShape: (id: string, patch: Partial<WorkplaneShape>) => {
      if (open === 0) state.steps += 1;
      state.shapes = state.shapes.map((shape) => (shape.id === id ? canonicalizeShape({ ...shape, ...patch }) : shape));
    },
  };
  const names = new Proxy(scope, {
    has: (own, name) => typeof name === "string" && (name in own || modules.some((entry) => name in entry)),
    get: (own, name) => (typeof name !== "string" ? undefined : name in own ? own[name] : modules.find((entry) => name in entry)?.[name]),
  });
  const code = ts.transpile([
    part("  const rememberResizeAnchor = useCallback(", "\n  }, []);"), "\n  }, []);",
    part("function patchWithKeptProportions(", "\n}\n"), "\n}\n",
    part("function resizeSelectionToSizes(", "\n}\n"), "\n}\n",
    part("function restHeightsOf(", "\n}\n"), "\n}\n",
    part("  const ownAxisForMark = useCallback(", "  const beginLiftEdit = useCallback("),
    part("  const dimensionSizePatchFor = useCallback(", "  /**\n   * Tab in a dimension box"),
    part("  const beginCornerEdit = useCallback(", "  // The 3D view keeps focus on pointer down"),
  ].join("\n"), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None });
  const view = new Function("names", `with (names) { return (() => { ${code}\nreturn { beginDimensionEdit, beginCornerEdit, commitDimensionEdit, commitCornerEdit }; })(); }`)(names) as View;
  return {
    state,
    body: (id: string) => state.shapes.find((shape) => shape.id === id)!,
    /** What the box opens with. */
    opened: (axis: string, label: string) => { view.beginDimensionEdit({ key: axis, axis, handleKey: "right-mid", label, labelX: 0, labelY: 0 }); return state.dimension!.value; },
    type: (axis: string, value: string, aroundCenter = false, proportional = false) => {
      view.beginDimensionEdit({ key: axis, axis, handleKey: axis === "height" ? "top-height" : axis === "depth" ? "far-mid" : "right-mid", label: "1", labelX: 0, labelY: 0 });
      state.dimension = { ...state.dimension!, value };
      (scope.dimensionEditedRef as { current: boolean }).current = true;
      view.commitDimensionEdit(aroundCenter, proportional);
    },
    typeCorner: (width: string, depth: string) => {
      view.beginCornerEdit("near-right");
      state.corner!.entries.forEach((entry) => { entry.value = entry.axis === "width" ? width : depth; });
      (scope.cornerEditedRef as { current: Set<string> }).current = new Set(["width", "depth"]);
      view.commitCornerEdit();
    },
  };
}

const body = (id: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...fields } as WorkplaneShape);
const cylinder = body("seen", { kind: "cylinder" });
const hidden = body("hidden", { x: 40, elevation: 10, width: 10, depth: 10, height: 10, size: 10, hidden: true, formulas: { width: "5*2", positionZ: "2*5" } });
const size = (shape: WorkplaneShape) => [shapeWidth(shape), shape.height, shapeDepth(shape)];
const ORDERS = [["seen", "hidden"], ["hidden", "seen"]];

describe("a size typed at one visible body with a hidden one selected", () => {
  it.each(ORDERS)("sizes it as when it is selected alone (%s first)", (...order) => {
    const lying = body("seen", { kind: "cylinder", rotationX: 90, height: 40 });
    for (const [seen, axis, value] of [[cylinder, "width", "40"], [cylinder, "height", "35"], [lying, "width", "30"], [lying, "height", "30"], [body("seen", { rotation: 30 }), "depth", "2*16"]] as const) {
      const alone = sizeBoxes([seen]);
      const beside = sizeBoxes([seen, hidden], order);
      for (const boxes of [alone, beside]) boxes.type(axis, value);
      expect(beside.body("seen"), axis).toEqual(alone.body("seen"));
      expect(beside.state.steps).toBe(1);
      expect(beside.body("hidden").hidden).toBe(true);
    }
    for (const kind of ["cylinder", "countersink", "sector"] as const) {
      const round = sizeBoxes([body("seen", { kind }), hidden], order);
      round.type("width", "40");
      expect([shapeWidth(round.body("seen")), shapeDepth(round.body("seen"))], kind).toEqual([40, 40]);
    }
  });

  it.each(ORDERS)("takes both numbers of a corner by the body's own rules (%s first)", (...order) => {
    const turned = body("seen", { rotation: 90, width: 30 });
    const alone = sizeBoxes([turned]);
    const beside = sizeBoxes([turned, hidden], order);
    for (const boxes of [alone, beside]) boxes.typeCorner("50", "24*2");
    expect(beside.body("seen")).toEqual(alone.body("seen"));
    expect(beside.state.steps).toBe(1);
  });

  it.each(ORDERS)("opens on the calculation of the visible one (%s first)", (...order) => {
    const seen = body("seen", { formulas: { width: "4*5", positionZ: "0*3" } });
    expect(sizeBoxes([seen, hidden], order).opened("width", "20")).toBe("4*5");
    expect(sizeBoxes([body("seen"), hidden], order).opened("width", "20")).toBe("20");
    expect(sizeBoxes([seen, hidden], order).opened("elevation", "0")).toBe("0*3");
    const raised = sizeBoxes([seen, hidden], order);
    raised.type("elevation", "3+4");
    expect([raised.body("seen").elevation, raised.body("seen").formulas?.positionZ]).toEqual([7, "3+4"]);
    expect([raised.body("hidden").elevation, raised.body("hidden").formulas?.positionZ]).toEqual([17, undefined]);
  });

  it("scales several visible ones as one, as before", () => {
    const boxes = sizeBoxes([body("seen"), body("other", { x: 40 }), hidden]);
    boxes.type("width", "120");
    expect(size(boxes.body("seen"))).toEqual([40, 20, 20]);
    expect(size(boxes.body("other"))).toEqual([40, 20, 20]);
    expect(boxes.state.steps).toBe(1);
  });

  it("takes the hidden one along by what became of the visible one, as at its handles", () => {
    // Visible 20 cube at 0, hidden 10 cube at x 40 with its middle at 15. The left edge, x -10, stays: 40 is 50 from it.
    const wide = sizeBoxes([body("seen"), hidden], ["hidden", "seen"]);
    wide.type("width", "40");
    expect([size(wide.body("hidden")), wide.body("hidden").x, wide.body("hidden").elevation]).toEqual([[20, 10, 10], 90, 10]);
    // One diameter: both ways, held at x -10 and round the middle in z.
    const round = sizeBoxes([cylinder, { ...hidden, z: 30 }]);
    round.type("width", "40");
    expect([size(round.body("hidden")), round.body("hidden").z]).toEqual([[20, 10, 20], 60]);
    // The height, from the bottom, the same as at the height handle.
    const tall = sizeBoxes([body("seen"), hidden]);
    tall.type("height", "40");
    const transform = { selectionFrame: shapeObjects.selectionFrameForShapes([body("seen")], ["seen"])!, companions: transformPatches.companionItems([hidden], ["hidden"]) } as resizing.TransformDragState;
    const dragged = canonicalizeShape({ ...hidden, ...resizing.companionHeights(transform, 40, false)[0].patch });
    expect(size(tall.body("hidden"))).toEqual([10, 20, 10]);
    expect([tall.body("hidden").x, tall.body("hidden").elevation]).toEqual([dragged.x, dragged.elevation]);
    // Round the middle, 10 high: 15 becomes 20, so the bottom stands at 10.
    const centred = sizeBoxes([body("seen"), hidden]);
    centred.type("height", "40", true);
    expect([centred.body("seen").elevation, centred.body("hidden").elevation]).toEqual([-10, 10]);
    for (const boxes of [wide, round, tall, centred]) expect([boxes.state.steps, boxes.body("hidden").hidden]).toEqual([1, true]);
  });

  it("takes it along with both numbers of a corner, and leaves it where the size stays", () => {
    const corner = sizeBoxes([body("seen"), { ...hidden, z: 30 }]);
    corner.typeCorner("40", "60");
    expect(size(corner.body("hidden"))).toEqual([20, 10, 30]);
    expect(corner.state.steps).toBe(1);
    const same = sizeBoxes([body("seen"), hidden]);
    same.type("width", "20");
    expect(same.body("hidden")).toEqual(hidden);
  });
});
