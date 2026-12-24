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

// A screw boss with ribs is as wide as its Reach, and the width handle changes that row: it had no frame. Pulled with the
// view's own code, as in handleFieldOwnNames.gp33-87, so a row is only framed where the pull really changes it.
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

describe("the handles of shapes whose rows were not framed (package 96)", () => {
  it("a screw boss with ribs: the width handle frames Reach, which it changes", () => {
    const boss = made("screwBoss", { screwBossGussets: 4, width: 20, depth: 20 } as never);
    const before = panel(boss);
    expect(before.rows.width).toEqual(["screwBossReach"]);
    expect(before.rows.height).toEqual(["height"]);
    const after = panel(pulled(boss, "width"));
    expect(after.values.get("screwBossReach")).toBeGreaterThan(before.values.get("screwBossReach")!);
  });

  it("without ribs it has no row for its width, and none is framed", () => {
    const { rows, values } = panel(made("screwBoss"));
    expect(values.has("screwBossReach")).toBe(false);
    expect(rows.width).toEqual([]);
  });

  // These bodies are stretched as a whole; their rows keep their numbers, so a frame would point at the wrong one.
  it.each(["bentTube", "entryStairs", "gratingPlatform", "latch", "cagedLadder"])("%s: no row is framed that the pull leaves as it is", (kind) => {
    const shape = made(kind);
    const before = panel(shape);
    for (const direction of Object.keys(PULLS) as (keyof typeof PULLS)[]) {
      const after = panel(pulled(shape, direction));
      for (const row of before.rows[direction]) expect(after.values.get(row), `${direction} changes ${row}`).not.toBe(before.values.get(row));
    }
  });
});
