import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  flushGroupDisplayMerges,
  forgetGroupDisplayMeshes,
  rebuildShapes,
  setEdgeLineStyle,
  setHoleColor,
  setRulerInchScale,
  setStrongHoles,
  setTextureLookShape,
  shapeGeometrySignature,
  shapeMaterialSignature,
  shapeTransformSignature,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { setVaseDraftBuild } from "@/lib/vaseSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 22, point 15: rebuildShapes worked out three signatures for every body on every change, also for
 * the hundreds left as they were. A body that is the same object, chosen or not as before, with none of the settings
 * its signatures read changed, is now passed over. What must hold: after every rebuild each body's record carries the
 * signatures the body has now, whatever was changed in between, as when every body was looked at.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function part(id: string, x: number, kind: string, color: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color, x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...more } as unknown as WorkplaneShape;
}

function viewState() {
  return {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

function expectRecordsCurrent(state: ThreeState, shapes: WorkplaneShape[], selected: string[], step: string) {
  for (const shape of shapes.filter((entry) => !entry.hidden)) {
    const record = state.shapeRecords.get(shape.id)!;
    expect(record, step).toBeTruthy();
    expect(record.shape, step).toBe(shape);
    expect(record.selected, `${step}: ${shape.id}`).toBe(selected.includes(shape.id));
    expect(record.transformSignature, `${step}: ${shape.id}`).toBe(shapeTransformSignature(shape));
    expect(record.materialSignature, `${step}: ${shape.id}`).toBe(shapeMaterialSignature(shape));
    expect(record.geometrySignature, `${step}: ${shape.id}`).toBe(shapeGeometrySignature(shape));
  }
}

describe("rebuildShapes passes over bodies left as they were", () => {
  it("keeps every record current through changes of the settings bodies are drawn by", async () => {
    const grouped = await buildGroupedShapeFromSelection([part("g-a", 0, "box", "#d41721"), part("g-b", 6, "cylinder", "#0098c7")], 100_000);
    let shapes = [
      part("box", 0, "box", "#3388ff"),
      part("hole", 20, "cylinder", "#888888", { hole: true }),
      part("sphere", 60, "sphere", "#22aa22"),
      { ...grouped.group!, id: "group", name: "group", multicolor: true },
    ].map(canonicalizeShape);
    const state = viewState();
    let selected: string[] = [];
    const rebuild = (step: string) => {
      rebuildShapes(state, shapes, selected);
      expectRecordsCurrent(state, shapes, selected, step);
    };
    rebuild("first");
    const objects = new Map([...state.shapeRecords].map(([id, record]) => [id, record.object]));
    rebuild("again");
    for (const [id, record] of state.shapeRecords) expect(record.object, id).toBe(objects.get(id));

    setEdgeLineStyle(true, "#123456");
    rebuild("edge lines on");
    setEdgeLineStyle(true, "#654321");
    rebuild("edge line colour");
    setStrongHoles(true, 0);
    rebuild("strong holes");
    setStrongHoles(true, 60);
    rebuild("hole opacity");
    setHoleColor("body", "#dc5252");
    rebuild("holes in their body's colour");
    setHoleColor("custom", "#dc5252");
    rebuild("holes in one colour");
    setHoleColor("custom", "#23a66f");
    rebuild("holes in another colour");
    setTextureLookShape("sphere");
    rebuild("texture look");
    setRulerInchScale(true);
    rebuild("inch rulers");
    selected = ["box", "group"];
    rebuild("selected");
    flushGroupDisplayMerges();
    rebuild("group merged");
    forgetGroupDisplayMeshes([]);
    rebuild("merged bodies let go");
    shapes = shapes.map((shape) => (shape.id === "box" ? { ...shape, x: 5 } : shape));
    rebuild("one body moved");
    // A vase built coarse while its panel is held, and fine again when it is let go with nothing changed (review round 1).
    shapes = [...shapes, canonicalizeShape(part("vase", 90, "vase", "#aa8844", { height: 40, width: 30, depth: 30 }))];
    rebuild("vase added");
    setVaseDraftBuild("vase", true);
    rebuild("vase coarse");
    setVaseDraftBuild("vase", false);
    rebuild("vase fine again");
    shapes = shapes.map((shape) => (shape.id === "sphere" ? { ...shape, hidden: true } : shape));
    rebuild("one body hidden");
    expect(state.shapeRecords.has("sphere")).toBe(false);
    selected = [];
    setEdgeLineStyle(false, "#654321");
    setStrongHoles(false, 0);
    setHoleColor("grey", "#23a66f");
    setTextureLookShape(null);
    setRulerInchScale(false);
    rebuild("all back");
  });
});
