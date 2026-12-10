import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

// A pass-through spy on the text builder: tells whether a text's letters were built at all.
const textBuilds = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/lib/textFill", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/textFill")>();
  return {
    ...original,
    textDisplayGeometry: (shape: WorkplaneShape) => {
      textBuilds.count += 1;
      return original.textDisplayGeometry(shape);
    },
  };
});

import {
  disposeMaterialResource,
  projectShapeExtent,
  pruneUnusedSharedViewportResources,
  sharedShapeGeometryCache,
  syncCornerRulerWorldLines,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { retainSharedShapeGeometry, sharedShapeGeometry } from "@/components/workplane/viewportShapeObjects";
import { clearUnplacedMeshCache, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { clearMergedPlainGroupContentCache, exportColorOrder, visibleExportShapes } from "@/lib/editorBooleans";
import { sectionHatchTexture } from "@/lib/sectionCaps";
import { loadTextFonts, registerCustomFont } from "@/lib/textFonts";

/** An imported mesh whose points count how often they are read. */
function countedMesh() {
  const reads = { count: 0 };
  const raw: number[] = [];
  for (let index = 0; index < 300; index += 1) raw.push(Math.sin(index) * 10, Math.cos(index * 1.3) * 10 + 10, Math.sin(index * 0.7) * 10);
  const positions = new Proxy(raw, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^\d+$/.test(key)) reads.count += 1;
      return Reflect.get(target, key, receiver);
    },
  });
  return { reads, importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: 100, sourceFormat: "stl" } };
}

function meshShape(id: string, importedMesh: unknown, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "mesh", color: "#ffffff", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
    importedMesh, ...overrides,
  } as WorkplaneShape;
}

describe("AG round 31 B: viewport caches", () => {
  it("5.1: copies of one import with their own id, name and colour share their measured bounds", () => {
    const { reads, importedMesh } = countedMesh();
    const copies = Array.from({ length: 20 }, (_, index) => meshShape(`copy-${index}`, importedMesh, { x: index * 30, color: index % 2 ? "#ff0000" : "#00ff00", rotation: 30 }));
    const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] as const;
    const first = copies.map((shape) => projectShapeExtent(shape, ...axes, new THREE.Vector3()));
    reads.count = 0;
    const second = copies.map((shape) => projectShapeExtent(shape, ...axes, new THREE.Vector3()));
    // Twenty copies used to push each other out of the sixteen places and measure every point again.
    expect(reads.count).toBe(0);
    expect(second.map((entry) => [entry.min.toArray(), entry.max.toArray()])).toEqual(first.map((entry) => [entry.min.toArray(), entry.max.toArray()]));
    // A copy turned otherwise still gets bounds of its own.
    const turned = projectShapeExtent(meshShape("turned", importedMesh, { rotation: 75 }), ...axes, new THREE.Vector3());
    expect(reads.count).toBeGreaterThan(0);
    expect(turned.max.toArray()).not.toEqual(first[0].max.clone().sub(new THREE.Vector3(0, 0, 0)).toArray());
  });

  it("5.2: a left and a mirrored right part of one import keep a box each", () => {
    const { reads, importedMesh } = countedMesh();
    const left = meshShape("left", importedMesh);
    const right = meshShape("right", importedMesh, { mirrorX: true, x: 40 });
    const boxLeft = meshAabb(left);
    const boxRight = meshAabb(right);
    reads.count = 0;
    for (let round = 0; round < 3; round += 1) {
      expect(meshAabb(left)).toEqual(boxLeft);
      expect(meshAabb(right)).toEqual(boxRight);
    }
    expect(reads.count).toBe(0);
  });

  it("10: unused shared geometries stay within a points budget, the drawn one stays", () => {
    pruneUnusedSharedViewportResources();
    const big = (points: number) => () => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points * 3), 3));
      return geometry;
    };
    const drawn = sharedShapeGeometry("r31-big-drawn", big(1_000_000));
    retainSharedShapeGeometry(new THREE.Mesh(), drawn);
    sharedShapeGeometry("r31-big-a", big(1_000_000));
    sharedShapeGeometry("r31-big-b", big(1_000_000));
    expect(sharedShapeGeometryCache.has("r31-big-a")).toBe(true);
    sharedShapeGeometry("r31-big-c", big(1_000_000));
    // Three unused million-point geometries are over 2.5 million: the oldest unused one went.
    expect(sharedShapeGeometryCache.has("r31-big-a")).toBe(false);
    expect(sharedShapeGeometryCache.has("r31-big-b")).toBe(true);
    expect(sharedShapeGeometryCache.has("r31-big-c")).toBe(true);
    expect(sharedShapeGeometryCache.has("r31-big-drawn")).toBe(true);
    const pruned = pruneUnusedSharedViewportResources();
    expect(pruned.geometries).toBeGreaterThanOrEqual(2);
    expect(sharedShapeGeometryCache.has("r31-big-b")).toBe(false);
    expect(sharedShapeGeometryCache.has("r31-big-drawn")).toBe(true);
  });

  it("11.1: the hatch texture is made once and outlives the cut faces' materials", () => {
    const texture = sectionHatchTexture();
    expect(sectionHatchTexture()).toBe(texture);
    const dispose = vi.spyOn(texture, "dispose");
    disposeMaterialResource(new THREE.MeshBasicMaterial({ map: texture }));
    expect(dispose).not.toHaveBeenCalled();
  });

  it("11.2: the corner ruler's lines keep their materials when the ruler changes", () => {
    const layer = new THREE.Group();
    const state = {
      cornerRulerLayer: layer,
      renderer: { domElement: { getBoundingClientRect: () => ({ width: 800, height: 600 }) } },
      needsRender: false,
    } as unknown as ThreeState;
    const ruler = (length: number) => ({
      id: "r", occlude: true, lift: [0, 1, 0] as [number, number, number],
      arms: [0, 0, 0, length, 0, 0], ticks: [1, 0, 0, 1, 0, 1], arrows: [0, 0, 0, 0, 0, 1], guides: [0, 0, 0, 0, 1, 0],
    });
    const materialsOf = () => layer.children.map((child) => (child as THREE.Mesh).material as LineMaterial);
    syncCornerRulerWorldLines(state, [ruler(10)]);
    const first = materialsOf();
    expect(first).toHaveLength(4);
    syncCornerRulerWorldLines(state, [ruler(12)]);
    const second = materialsOf();
    expect(second).toEqual(first);
    second.forEach((material) => expect(material.userData.cached).toBe(true));
  });

  it("16: the merged groups can be forgotten", () => {
    expect(() => clearMergedPlainGroupContentCache()).not.toThrow();
  });
});

describe("AG round 31 B: text in the unplaced mesh cache, colours without letters", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });
  beforeEach(() => {
    clearUnplacedMeshCache();
    textBuilds.count = 0;
  });

  const text = (overrides: Partial<WorkplaneShape> = {}) => ({
    id: "t1", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0,
    text: "Hi", font: "Sans", ...overrides,
  } as WorkplaneShape);

  it("8.3: a moved, turned or recoloured text is not built again, and gives the same mesh", () => {
    meshForShape(text());
    expect(textBuilds.count).toBe(1);
    const moved = text({ id: "t2", x: 15, z: -3, elevation: 2, rotation: 40, color: "#ff0000" });
    const cached = meshForShape(moved);
    expect(textBuilds.count).toBe(1);
    clearUnplacedMeshCache();
    expect(meshForShape(moved).vertices).toEqual(cached.vertices);
    expect(textBuilds.count).toBe(2);
  });

  it("8.3: a font change builds the text again", () => {
    meshForShape(text());
    registerCustomFont({ id: "custom:r31", name: "R31", data: { glyphs: {}, familyName: "R31", ascender: 1, descender: 0, underlinePosition: 0, underlineThickness: 0, boundingBox: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, resolution: 1000, original_font_information: {} } } as never, true);
    meshForShape(text({ x: 5 }));
    expect(textBuilds.count).toBe(2);
  });

  it("6.2: the export colours of a resized bundle with a painted text, without building its letters", () => {
    const label = text({ id: "label", color: "#FF0000", paint: [{ color: "#00FF00" }] as never });
    const plate = { id: "plate", name: "Plate", kind: "box", color: "#0000FF", x: 0, z: 0, elevation: -1, size: 40, width: 40, depth: 10, height: 1, rotation: 0 } as WorkplaneShape;
    const bundle = {
      id: "tag", name: "Tag", kind: "group", groupOperation: "bundle", color: "#FFFFFF", x: 0, z: 0, size: 80, width: 80, depth: 10, height: 3, rotation: 0,
      groupedShapes: [plate, label], groupedBaseWidth: 40, groupedBaseDepth: 10, groupedBaseHeight: 3,
    } as WorkplaneShape;
    // The stretched text goes out as a mesh without its paint: its colour, not the paint's.
    expect(exportColorOrder([bundle])).toEqual(["#0000FF", "#FF0000"]);
    // The bundle's box needs the letters once (kept now, 8.3); the colours themselves build nothing more.
    textBuilds.count = 0;
    expect(exportColorOrder([bundle])).toEqual(["#0000FF", "#FF0000"]);
    expect(textBuilds.count).toBe(0);
    // The same colours the export's own parts carry.
    const parts = visibleExportShapes([bundle]).visible;
    expect(parts.map((part) => [part.kind, part.color.toUpperCase(), part.paint?.length ?? 0])).toEqual([["box", "#0000FF", 0], ["mesh", "#FF0000", 0]]);
  });
});
