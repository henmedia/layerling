import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  STRONG_HOLE_COLOR,
  STRONG_HOLE_EDGE_COLOR,
  rebuildShapes,
  setHoleColor,
  setStrongHoles,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* Discussion #3074: loose holes in the colour of their body or in one chosen colour instead of grey. */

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

afterEach(() => {
  setHoleColor("grey", "");
  setStrongHoles(false, 0);
});

function part(id: string, x: number, color: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...more } as unknown as WorkplaneShape);
}

function view(shapes: WorkplaneShape[]) {
  const state = {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
  const draw = () => rebuildShapes(state, shapes, []);
  draw();
  return {
    draw,
    materials(id: string) {
      const found: THREE.MeshStandardMaterial[] = [];
      state.shapeRecords.get(id)!.object.traverse((child) => {
        if (child instanceof THREE.Mesh && child.userData.shapeSurface) found.push(child.material as THREE.MeshStandardMaterial);
      });
      return found;
    },
    colors(id: string) {
      return this.materials(id).map((material) => `#${material.color.getHexString()}`);
    },
    lineColors(id: string) {
      const found: string[] = [];
      state.shapeRecords.get(id)!.object.traverse((child) => {
        const material = (child as THREE.LineSegments).material as (THREE.Material & { color?: THREE.Color }) | undefined;
        if (!child.userData.shapeSurface && material && !Array.isArray(material) && material.color) found.push(`#${material.color.getHexString()}`);
      });
      return found;
    },
  };
}

describe("hole colour (Discussion #3074)", () => {
  it("leaves holes grey, and darker when shown more clearly, until a colour is chosen", () => {
    const shown = view([part("hole", 0, "#d41721", { hole: true })]);
    expect(shown.colors("hole")).toEqual(["#b7c0c9"]);
    expect(shown.lineColors("hole")).toEqual([]);
    setStrongHoles(true, 0);
    shown.draw();
    expect(shown.colors("hole")).toEqual([STRONG_HOLE_COLOR]);
  });

  it("draws bodies already on screen anew in the body's colour, one colour, and grey again", () => {
    const shown = view([part("hole", 0, "#d41721", { hole: true }), part("solid", 30, "#0098c7")]);
    expect(setHoleColor("body", "#dc5252")).toBe(true);
    shown.draw();
    expect(shown.colors("hole")).toEqual(["#d41721"]);
    expect(shown.lineColors("hole")).toEqual([STRONG_HOLE_EDGE_COLOR]);
    expect(setHoleColor("custom", "#23a66f")).toBe(true);
    shown.draw();
    expect(shown.colors("hole")).toEqual(["#23a66f"]);
    expect(setHoleColor("custom", "#945bd4")).toBe(true);
    shown.draw();
    expect(shown.colors("hole")).toEqual(["#945bd4"]);
    expect(shown.colors("solid")).toEqual(["#0098c7"]);
    setHoleColor("grey", "#945bd4");
    shown.draw();
    expect(shown.colors("hole")).toEqual(["#b7c0c9"]);
    expect(shown.lineColors("hole")).toEqual([]);
    // Another colour kept for later changes nothing while holes are grey.
    expect(setHoleColor("grey", "#000000")).toBe(false);
  });

  it("keeps the colour when holes are shown more clearly, only denser", () => {
    const shown = view([part("hole", 0, "#d41721", { hole: true })]);
    setHoleColor("body", "");
    shown.draw();
    expect(shown.materials("hole")[0].opacity).toBeCloseTo(0.52);
    setStrongHoles(true, 0);
    shown.draw();
    expect(shown.colors("hole")).toEqual(["#d41721"]);
    expect(shown.materials("hole")[0].opacity).toBeCloseTo(0.72);
  });

  it("draws the parts of a group turned into a hole as the solid group shows them", () => {
    const group = (multicolor: boolean, id: string) => withHoleMode({
      ...part(id, 0, "#d41721"),
      groupOperation: "group",
      multicolor,
      groupedShapes: [part(`${id}-a`, -8, "#0098c7"), part(`${id}-b`, 8, "#22aa22")],
    } as WorkplaneShape, true);
    const shown = view([group(true, "many"), group(false, "one")]);
    expect(new Set([...shown.colors("many"), ...shown.colors("one")])).toEqual(new Set(["#b7c0c9"]));
    setHoleColor("body", "");
    shown.draw();
    expect(shown.colors("many").sort()).toEqual(["#0098c7", "#22aa22"]);
    expect(new Set(shown.colors("one"))).toEqual(new Set(["#d41721"]));
  });

  it("shows each hole of a group of holes in its own colour", async () => {
    const built = await buildGroupedShapeFromSelection([part("a", 0, "#d41721", { hole: true }), part("b", 6, "#0098c7", { hole: true })], 100_000);
    const shown = view([canonicalizeShape({ ...built.group!, id: "holes" })]);
    expect(new Set(shown.colors("holes"))).toEqual(new Set(["#b7c0c9"]));
    setHoleColor("body", "");
    shown.draw();
    expect(shown.colors("holes").sort()).toEqual(["#0098c7", "#d41721"]);
  });

  it("takes the first shown part's colour where a merged group of holes only has the grey it was built with", () => {
    const mesh = { positions: [0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 10, 0, 0], baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 2, sourceFormat: "json" };
    const merged = (id: string, color: string) => part(id, 0, color, {
      kind: "mesh",
      hole: true,
      importedMesh: mesh,
      groupedShapes: [part(`${id}-a`, 0, "#22aa22", { hole: true, hidden: true }), part(`${id}-b`, 0, "#d41721", { hole: true })],
    } as unknown as Partial<WorkplaneShape>);
    const shown = view([merged("stand-in", "#b8c2cc"), merged("chosen", "#0098c7")]);
    setHoleColor("body", "");
    shown.draw();
    expect(shown.colors("stand-in")).toEqual(["#d41721"]);
    expect(shown.colors("chosen")).toEqual(["#0098c7"]);
  });
});
