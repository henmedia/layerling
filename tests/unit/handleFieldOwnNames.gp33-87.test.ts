// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { linkedFieldsRule } from "@/lib/linkedInspectorFields";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A size whose row has a name of its own (a star's Point size, a bin's Units) was framed by no handle, though the
// handle changes just that number (gp33-87). Each one is pulled here with the view's own code, so a row is only
// framed where the pull really changes it.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

function made(kind: string, extra: Partial<WorkplaneShape> = {}) {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 } as never, extra as never), ...extra, id: "part", x: 0, z: 0, elevation: 0 } as WorkplaneShape);
}

const PULLS = {
  width: { key: "right-mid", by: new THREE.Vector3(43, 0, 0) },
  length: { key: "near-mid", by: new THREE.Vector3(0, 0, 43) },
  height: { key: "top", by: new THREE.Vector3(0, 8, 0) },
} as const;

/** The body pulled by its handle along a direction of the scene, as in the view. */
function pulled(shape: WorkplaneShape, direction: keyof typeof PULLS) {
  const { key, by } = PULLS[direction];
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  if (key === "top") return canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, frame.height + by.y, false) } as WorkplaneShape);
  const signs = resizeSignsForHandle(key);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), key, false, false, 0, 1000) } as WorkplaneShape);
}

/** What the panel's rows say, and which of them each direction frames. */
function panel(shape: WorkplaneShape) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  const values = new Map([...host.querySelectorAll<HTMLElement>(".range-property[data-property]")].map((row) => [row.dataset.property!, Number(row.querySelector<HTMLInputElement>(".range-value-control input")!.value)]));
  const framed = (direction: keyof typeof PULLS) => [...host.querySelectorAll<HTMLElement>(linkedFieldsRule([direction]).replace(/\s*\{[^}]*\}\s*$/, ""))].map((row) => row.dataset.property!);
  const rows = { width: framed("width"), length: framed("length"), height: framed("height") };
  act(() => root.unmount());
  host.remove();
  return { values, rows };
}

const CASES: Array<[string, WorkplaneShape, Partial<Record<keyof typeof PULLS, string>>]> = [
  ["star", made("star"), { width: "starOuterSize", length: "starOuterSize", height: "height" }],
  ["arrow", made("arrow"), { width: "width", length: "arrowHeadWidth", height: "height" }],
  ["keyhole", made("keyhole"), { width: "keyholeHead", length: "keyholeLength", height: "keyholeDepth" }],
  ["egg", made("egg"), { width: "eggWidth", length: "eggWidth", height: "eggHeight" }],
  ["threaded rod", made("thread", { threadRole: "rod" }), { width: "diameter", length: "diameter", height: "threadLength" }],
  ["nut", made("thread", { threadRole: "nut" }), { height: "threadLength" }],
  ["screw", made("thread", { threadRole: "screw" }), { height: "threadLength" }],
  ["bearing", made("bearing"), { width: "bearingOuterDiameter", length: "bearingOuterDiameter", height: "bearingWidth" }],
  ["toothed pulley", made("pulley"), { width: "teeth", length: "teeth", height: "pulleyBeltWidth" }],
  ["V pulley", made("pulley", { pulleyGroove: "v", pulleyDiameter: 30 }), { width: "pulleyDiameter", length: "pulleyDiameter", height: "pulleyGrooveWidth" }],
  ["rope pulley", made("pulley", { pulleyGroove: "round", pulleyDiameter: 30 }), { width: "pulleyDiameter", length: "pulleyDiameter", height: "pulleyRopeDiameter" }],
  ["Gridfinity bin", made("gridfinity"), { width: "gridfinityUnitsX", length: "gridfinityUnitsZ", height: "gridfinityUnitsY" }],
  ["Gridfinity baseplate", made("gridfinity", { gridfinityType: "baseplate" }), { width: "gridfinityUnitsX", length: "gridfinityUnitsZ" }],
  ["transition, the bottom wider", made("loft"), { width: "loftBottomWidth", length: "loftBottomDepth", height: "height" }],
  ["transition, the top wider", made("loft", { loftTopWidth: 60, loftTopDepth: 60 } as never), { width: "loftTopWidth", length: "loftTopDepth", height: "height" }],
  ["Braille plate", made("braille"), { height: "braillePlateThickness" }],
];

describe("a handle frames the row that holds its number, whatever the row is called", () => {
  for (const [name, shape, expected] of CASES) {
    it(name, () => {
      const before = panel(shape);
      for (const [direction, row] of Object.entries(expected) as [keyof typeof PULLS, string][]) {
        expect(before.rows[direction], direction).toEqual([row]);
        const after = panel(pulled(shape, direction));
        expect(after.values.get(row), `${direction} changes ${row}`).toBeGreaterThan(before.values.get(row)!);
      }
    });
  }

  it("turned, the handles follow: an arrow turned by 90° has its head's width along X", () => {
    expect(panel(made("arrow", { rotation: 90 })).rows).toEqual({ width: ["arrowHeadWidth"], length: ["width"], height: ["height"] });
  });

  it("no row where none holds the number: a transition whose top is moved past its bottom", () => {
    const { rows } = panel(made("loft", { loftOffsetX: 25 } as never));
    expect(rows.width).toEqual([]);
    expect(rows.length).toEqual(["loftBottomDepth"]);
  });
});
