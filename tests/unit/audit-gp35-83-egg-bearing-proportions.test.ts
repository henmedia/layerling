// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import {
  resizeAnchorPointForFrame,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { bearingMeasures, MAX_BEARING_OUTER_DIAMETER, MAX_BEARING_WIDTH, MIN_BEARING_OUTER_DIAMETER, MIN_BEARING_WIDTH } from "@/lib/bearingGeometry";
import { EGG_PARTS, eggFootprint, eggSize, MIN_EGG_HALVES_HEIGHT, type EggParts } from "@/lib/eggPlan";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

let root: Root | null = null;
let host: HTMLElement | null = null;
let latest: WorkplaneShape;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function unmountInspector() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

function makeShape(kind: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = ALL_ASSETS.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `${kind}-1`,
    ...overrides,
  } as WorkplaneShape);
}

function openInspector(start: WorkplaneShape, keepProportions: boolean) {
  unmountInspector();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    const [locked, setLocked] = useState(keepProportions);
    latest = shape;
    return createElement(ShapeInspector, {
      shape,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      proportionLock: locked,
      onProportionLockChange: setLocked,
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) =>
        setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, locked, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
}

function typeField(id: string, value: string, { shiftEnter = false } = {}) {
  const input = host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`)!;
  expect(input, `missing field ${id}`).not.toBeNull();
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  if (shiftEnter) {
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true }));
    });
  } else {
    act(() => input.blur());
  }
}

function dragHandle(
  shape: WorkplaneShape,
  handleKey: string,
  delta: { x?: number; z?: number },
  { shift = false, keepOnSides = true } = {},
) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone()
    .add(frame.xAxis.clone().multiplyScalar((signs.x * frame.width) / 2))
    .add(frame.zAxis.clone().multiplyScalar((signs.z * frame.depth) / 2));
  const target = start.clone()
    .add(frame.xAxis.clone().multiplyScalar(delta.x ?? 0))
    .add(frame.zAxis.clone().multiplyScalar(delta.z ?? 0));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = resizeShapeFromFrameHandle(transform, target, handleKey, shift, false, 0, 1000, [], keepOnSides);
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

describe("Audit gp35-83: split egg right handle and egg/bearing inspector Keep proportions", () => {
  it.each(["screw", "slip", "click", "broken"] as EggParts[])(
    "keeps egg proportions exact when dragging %s egg halves by the right or left handle with Keep proportions on",
    (eggParts) => {
      const start = makeShape("egg", { eggParts });
      const startOwn = eggSize(start);
      const startRatio = startOwn.height / startOwn.width;

      // Drag right handle by +50% of total box width: right edge tracks pointer and eggWidth/eggHeight scale equally.
      const frame = selectionFrameForShapes([start], [start.id])!;
      const grown = dragHandle(start, "right", { x: frame.width * 0.5 });
      const grownOwn = eggSize(grown);
      expect(grownOwn.height / grownOwn.width).toBeCloseTo(startRatio, 4);
      expect(grown.width).toBeCloseTo(frame.width * 1.5, 2);
      expect(grown.width).toBeCloseTo(eggFootprint(grown).width, 6);
      // Left edge remains anchored.
      expect(grown.x - grown.width! / 2).toBeCloseTo(start.x - start.width! / 2, 3);
      expect(grown.elevation ?? 0).toBeCloseTo(0, 4);

      // Drag left handle by +50% of the halves' own span (width - 6): both eggWidth and eggHeight grow exactly 1.5x.
      const leftGrown = dragHandle(start, "left", { x: -(frame.width - 6) * 0.5 });
      const leftOwn = eggSize(leftGrown);
      expect(leftOwn.width / startOwn.width).toBeCloseTo(1.5, 4);
      expect(leftOwn.height / startOwn.height).toBeCloseTo(1.5, 4);
      expect(leftGrown.x + leftGrown.width! / 2).toBeCloseTo(start.x + start.width! / 2, 3);

      // Control: Keep proportions OFF keeps eggHeight unchanged.
      const free = dragHandle(start, "right", { x: frame.width * 0.5 }, { keepOnSides: false });
      expect(eggSize(free).height).toBeCloseTo(startOwn.height, 4);
      expect(eggSize(free).width).toBeGreaterThan(startOwn.width * 1.5);
    },
  );

  it("keeps egg proportions when neck drives split-egg height and stops at halves minimum limit", () => {
    const neckTall = makeShape("egg", { eggParts: "screw", eggWidest: 0.55, eggNeck: 8 });
    const startOwn = eggSize(neckTall);
    const grown = dragHandle(neckTall, "right", { x: 48 });
    expect(eggSize(grown).height / eggSize(grown).width).toBeCloseTo(startOwn.height / startOwn.width, 4);

    // Shrinking a default screw egg past its 30 mm height limit stops eggWidth proportionally at 22.5 mm.
    const start = makeShape("egg", { eggParts: "screw" });
    const shrunk = dragHandle(start, "right", { x: -60 });
    const shrunkOwn = eggSize(shrunk);
    expect(shrunkOwn.height).toBeCloseTo(MIN_EGG_HALVES_HEIGHT, 4);
    expect(shrunkOwn.width).toBeCloseTo(45 * (MIN_EGG_HALVES_HEIGHT / 60), 4);
  });

  it.each(EGG_PARTS)("scales eggWidth and eggHeight together in the inspector with Keep proportions on (%s)", (eggParts) => {
    const start = makeShape("egg", { eggParts });
    const startOwn = eggSize(start);

    openInspector(start, true);
    expect(host!.textContent).toContain("Keep proportions");
    typeField("eggWidth", String(startOwn.width * 1.5));
    expect(eggSize(latest).width).toBeCloseTo(startOwn.width * 1.5, 4);
    expect(eggSize(latest).height).toBeCloseTo(startOwn.height * 1.5, 4);
    expect({ width: latest.width, depth: latest.depth, height: latest.height }).toEqual(eggFootprint(latest));

    openInspector(start, true);
    typeField("eggHeight", String(startOwn.height * 1.5));
    expect(eggSize(latest).width).toBeCloseTo(startOwn.width * 1.5, 4);
    expect(eggSize(latest).height).toBeCloseTo(startOwn.height * 1.5, 4);

    // Shift+Enter keeps proportions for one edit even when the toggle is off.
    openInspector(start, false);
    typeField("eggWidth", String(startOwn.width * 2), { shiftEnter: true });
    expect(eggSize(latest).width).toBeCloseTo(startOwn.width * 2, 4);
    expect(eggSize(latest).height).toBeCloseTo(startOwn.height * 2, 4);

    // Control: Keep proportions OFF edits only the changed field.
    openInspector(start, false);
    typeField("eggWidth", String(startOwn.width * 1.5));
    expect(eggSize(latest).width).toBeCloseTo(startOwn.width * 1.5, 4);
    expect(eggSize(latest).height).toBeCloseTo(startOwn.height, 4);
  });

  it("clamps egg inspector proportional edits where the companion hits halves limits", () => {
    const start = makeShape("egg", { eggParts: "screw" }); // 45 x 60, min 20 x 30
    openInspector(start, true);
    typeField("eggWidth", "20");
    expect(eggSize(latest)).toEqual({ width: 22.5, height: MIN_EGG_HALVES_HEIGHT });
  });

  it("scales bearingOuterDiameter and bearingWidth together in the inspector with Keep proportions on", () => {
    const start = makeShape("bearing"); // 608: bore 8, OD 22, width 7
    const startM = bearingMeasures(start);

    openInspector(start, true);
    expect(host!.textContent).toContain("Keep proportions");
    typeField("bearingOuterDiameter", "44");
    expect(latest.bearingOuterDiameter).toBeCloseTo(44, 4);
    expect(latest.bearingWidth).toBeCloseTo(14, 4);
    expect(latest.width).toBeCloseTo(44, 4);
    expect(latest.height).toBeCloseTo(14, 4);
    expect(latest.bearingBore).toBeCloseTo(startM.bore, 4);

    openInspector(start, true);
    typeField("bearingWidth", "14");
    expect(latest.bearingOuterDiameter).toBeCloseTo(44, 4);
    expect(latest.bearingWidth).toBeCloseTo(14, 4);

    // Shift+Enter works with Keep proportions OFF.
    openInspector(start, false);
    typeField("bearingWidth", "10.5", { shiftEnter: true });
    expect(latest.bearingOuterDiameter).toBeCloseTo(33, 4);
    expect(latest.bearingWidth).toBeCloseTo(10.5, 4);

    // Stops cleanly at min/max limits while preserving the ratio.
    openInspector(start, true);
    typeField("bearingWidth", String(MIN_BEARING_WIDTH));
    expect(latest.bearingOuterDiameter).toBeCloseTo(MIN_BEARING_OUTER_DIAMETER, 4);
    expect(latest.bearingWidth).toBeCloseTo(7 * (MIN_BEARING_OUTER_DIAMETER / 22), 4);

    openInspector(start, true);
    typeField("bearingWidth", String(MAX_BEARING_WIDTH));
    expect(latest.bearingOuterDiameter).toBeCloseTo(MAX_BEARING_OUTER_DIAMETER, 4);
    expect(latest.bearingWidth).toBeCloseTo(7 * (MAX_BEARING_OUTER_DIAMETER / 22), 4);

    // Control: Keep proportions OFF changes only the edited field, and presets still set exact values with lock ON.
    openInspector(start, false);
    typeField("bearingOuterDiameter", "44");
    expect(latest.bearingOuterDiameter).toBeCloseTo(44, 4);
    expect(latest.bearingWidth).toBeCloseTo(7, 4);

    openInspector(start, true);
    const select = host!.querySelector<HTMLSelectElement>("label.select-property select")!;
    expect(select).not.toBeNull();
    act(() => {
      select.value = "6001";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(latest.bearingOuterDiameter).toBe(28);
    expect(latest.bearingWidth).toBe(8);
    expect(latest.bearingBore).toBe(12);
  });
});
