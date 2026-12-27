import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { measuredHeightBox, originFrameForShapes } from "@/components/WorkplaneViewport";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredRulerMatch, measuredShapeExtent, projectShapeExtent } from "@/components/workplane/ViewportOverlays";
import { registerBrailleGrade2Translator } from "@/lib/braille";
import { liftGeometryForFrame } from "@/lib/liftGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { rulerDimensionMatch } from "@/lib/rulerDimensions";
import { libraryAssetCustomization, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The figures for a turned body are its own only where they join those of the body standing straight: turned by a tenth
 * of a degree nothing may jump, and the corner ruler, the origin distances, the lift arrow and its snap say one height.
 */

const meshes = vi.hoisted(() => ({ framed: 0 }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/editorMeshCore")>();
  return {
    ...original,
    framingMeshForShape: (shape: WorkplaneShape) => { meshes.framed += 1; return original.framingMeshForShape(shape); },
    // Measured by its corners alone, without a mesh of its own; one it does not take goes to framingMeshForShape.
    visitFramingShapeVertices: (...args: Parameters<typeof original.visitFramingShapeVertices>) => {
      const taken = original.visitFramingShapeVertices(...args);
      if (taken) meshes.framed += 1;
      return taken;
    },
  };
});

const braille = vi.hoisted(() => ({ loaded: false }));
vi.mock("@/lib/brailleLiblouis", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/brailleLiblouis")>(),
  isLiblouisLoaded: () => braille.loaded,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const O = new THREE.Vector3();
const plate = horizontalPlacementWorkplane();
const body = (more: Partial<WorkplaneShape>) => canonicalizeShape({
  id: "body", name: "body", kind: "box", color: "#d41721", x: 40, z: 12, elevation: 5, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
} as WorkplaneShape);
/** The six ends of a body as the corner ruler and the origin distances take them. */
const ends = (shape: WorkplaneShape) => {
  const { min, max } = measuredShapeExtent(shape, X, Y, Z, O);
  return [...min.toArray(), ...max.toArray()];
};
const boxEnds = (shape: WorkplaneShape) => {
  const { min, max } = projectShapeExtent(shape, X, Y, Z, O);
  return [...min.toArray(), ...max.toArray()];
};

/** One height for the lift arrow, its snap and the corner ruler, whichever way that one stands. */
function heightProblemsOf(name: string, shape: WorkplaneShape) {
  const lift = liftGeometryForFrame(selectionFrameForShapes([shape], [shape.id], plate)!, plate);
  const snap = measuredHeightBox(shape);
  return [0, 45].flatMap((turn) => {
    const [x, z] = [X, Z].map((axis) => axis.clone().applyAxisAngle(Y, (turn * Math.PI) / 180));
    const { min, max } = measuredShapeExtent(shape, x, Y, z, O);
    return [lift.low - min.y, snap.minY - min.y, lift.high - max.y, snap.maxY - max.y].some((off) => Math.abs(off) > 1e-3) ? [`${name}, ruler at ${turn}: ${min.y} to ${max.y}, lift ${lift.low} to ${lift.high}`] : [];
  });
}

/** What must hold for every body: no jump at the first tenth of a degree, one height everywhere. */
function problemsOf(name: string, shape: WorkplaneShape) {
  const problems: string[] = [];
  // Even a box reaches a little further turned by a tenth of a degree: half its other side times the sine.
  const allowed = 0.1 + (Math.max(shapeWidth(shape), shapeDepth(shape)) / 2) * Math.sin(Math.PI / 1800);
  const straight = ends(shape);
  ends({ ...shape, rotation: 0.1 }).forEach((end, index) => {
    if (Math.abs(end - straight[index]) > allowed) problems.push(`${name}: end ${index} jumps from ${straight[index].toFixed(2)} to ${end.toFixed(2)}`);
  });
  for (const rotation of [0, 0.1, 45]) {
    const turned = { ...shape, rotation };
    const [, low, , , high] = ends(turned);
    const lift = liftGeometryForFrame(selectionFrameForShapes([turned], [turned.id], plate)!, plate);
    const snap = measuredHeightBox(turned);
    const origin = originFrameForShapes([turned], plate, 2).distanceHeight ?? 0;
    const heights = [lift.low, snap.minY, ...(Math.abs(low) > 0.01 && (low > 0 || high < 0) ? [low > 0 ? origin : low] : [])];
    if (heights.some((height) => Math.abs(height - low) > 1e-3) || Math.abs(lift.high - high) > 1e-3 || Math.abs(snap.maxY - high) > 1e-3) {
      problems.push(`${name} at ${rotation}: low ${low} / ${heights.join(" / ")}, high ${high} / ${lift.high} / ${snap.maxY}`);
    }
  }
  return problems;
}

const special: Record<string, Partial<WorkplaneShape>> = {
  "flared box": { flareBottom: 5 } as Partial<WorkplaneShape>,
  "flared cylinder": { kind: "cylinder", flareTop: 4 } as Partial<WorkplaneShape>,
  "drilled hole": { kind: "cylinder", hole: true, drillPointAngle: 118 } as Partial<WorkplaneShape>,
  "corner relief": { hole: true, cornerRelief: 4 } as Partial<WorkplaneShape>,
  "rounded box": { radius: 4 },
  "leaning box": { extrudeTopOffsetX: 10 },
  "twisted box": { extrudeTwist: 30 },
  "quarter cylinder": { kind: "cylinder", cylinderAngle: 90 },
  "partial ring": { kind: "torus", torusRingAngle: 120 } as Partial<WorkplaneShape>,
  "tapered cone": { kind: "cylinder", taperTopWidth: 30, taperTopDepth: 30 },
  ...Object.fromEntries((["cone", "roof", "paraboloid", "curvedCone", "cylinder"] as const).map((kind) => [`${kind} tapered wider at the top`, { kind, taperTopWidth: 30, taperTopDepth: 30 }])),
  "cylinder tapered narrower at both ends": { kind: "cylinder", taperTopWidth: 10, taperTopDepth: 10, taperBottomWidth: 10, taperBottomDepth: 10 },
  ...Object.fromEntries((["cylinder", "cone", "tube", "ring", "torus", "sphere", "halfSphere", "polygon", "pyramid"] as const).flatMap((kind) => [3, 5, 7, 8].map((sides) => [`${kind} of ${sides} sides`, { kind, sides }]))),
};

const fromLibrary = (id: string) => canonicalizeShape({ ...makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((asset) => asset.id === id)!), id, x: 40, z: 12, elevation: 5, rotation: 0 } as WorkplaneShape);

afterEach(() => {
  registerBrailleGrade2Translator(() => null);
  braille.loaded = false;
});

describe("figures of a body turned a little and more", () => {
  it("join those of the body standing straight, for every shape of the library", () => {
    const seen = new Set<string>();
    const problems = [...toolbarShapeAssets, ...libraryShapeAssets].flatMap((asset) => {
      if (seen.has(asset.id)) return [];
      seen.add(asset.id);
      return problemsOf(asset.id, canonicalizeShape({ ...makeShapeFromAsset(asset, libraryAssetCustomization(asset)), id: asset.id, x: 40, z: 12, elevation: 5, rotation: 0, rotationX: 0, rotationZ: 0 } as WorkplaneShape));
    });
    expect(seen.size).toBeGreaterThan(100);
    expect(problems).toEqual([]);
  }, 60_000);

  it.each(Object.entries(special))("join them for a %s", (name, more) => {
    expect(problemsOf(name, body(more))).toEqual([]);
  });

  it("say one height for a body lying on its side and turned on the plate", () => {
    const lying = [{ rotationX: 90, rotation: 0, rotationZ: 0 }, { rotationX: 90, rotation: 0, rotationZ: -45 }, { rotationX: 0, rotation: 0, rotationZ: 90 }];
    const library = [...toolbarShapeAssets, ...libraryShapeAssets].map((asset) => [asset.id, canonicalizeShape({ ...makeShapeFromAsset(asset, libraryAssetCustomization(asset)), id: asset.id, x: 40, z: 12, elevation: 5 } as WorkplaneShape)] as const);
    const own = Object.entries(special).map(([name, more]) => [name, body(more)] as const);
    expect([...library, ...own].flatMap(([name, shape]) => lying.flatMap((turn) => heightProblemsOf(`${name} ${Object.values(turn)}`, { ...shape, ...turn })))).toEqual([]);
  }, 60_000);

  it("are those of the body itself for a cylinder tapered to 30 mm at the top", () => {
    const { min, max } = measuredShapeExtent(body({ kind: "cylinder", taperTopWidth: 30, taperTopDepth: 30, rotation: 45 }), X, Y, Z, O);
    expect(max.x - min.x).toBeCloseTo(30, 1);
  });

  it("are the box's, as before, for a building part, a gear, a crescent and a flared, drilled or relieved body", () => {
    const { "flared box": flare, "drilled hole": drill, "corner relief": relief } = special;
    for (const shape of [fromLibrary("archPart-roof"), fromLibrary("gear"), fromLibrary("crescent"), body(flare), body(drill), body(relief)]) {
      const turned = { ...shape, rotation: 45, rotationX: 20 };
      expect(ends(turned)).toEqual(boxEnds(turned));
    }
  });

  it("are the box's, as before, for a group or bundle without a mesh of its own, and build none", () => {
    const part = (id: string, x: number) => body({ id, kind: "cylinder", x, z: 0, elevation: 0 });
    const bundle = { ...body({ kind: "mesh", width: 50, rotation: 45 }), groupedShapes: [part("a", -15), part("b", 15)] } as WorkplaneShape;
    const before = meshes.framed;
    expect(ends(bundle)).toEqual(boxEnds(bundle));
    expect(meshes.framed).toBe(before);
  });

  it("measure a Braille plate anew once the contracted Braille is there", () => {
    const turned = { ...body({ kind: "braille", brailleText: "knowledge", brailleGrade: "grade2", rotation: 45 }), brailleCells: undefined };
    ends(turned);
    const before = meshes.framed;
    ends(turned);
    expect(meshes.framed).toBe(before);
    registerBrailleGrade2Translator(() => ({ cells: "\u2805", skipped: [] }));
    braille.loaded = true;
    const now = ends(turned);
    expect(meshes.framed).toBe(before + 1);
    // Its one sign no longer fills the box of the word spelled out: the box counts, as before.
    expect(now).toEqual(boxEnds(turned));
  });

  it("stay the size that is typed where the ruler's number opens the field for it", () => {
    const ruler = { x: 0, y: 0, z: 0, rotation: 0, length: 100, crossWidth: 40 };
    for (const more of [special["quarter cylinder"], special["leaning box"], { kind: "star" }, special["flared box"], { kind: "cylinder" }] as Partial<WorkplaneShape>[]) {
      for (const rotation of [0, 1, 45]) {
        const shape = body({ ...more, rotation });
        const match = rulerDimensionMatch(ruler, { x: shape.x, y: 0, z: shape.z, rotation, width: 20, height: 20, depth: 20 })!;
        const shown = measuredRulerMatch(match, ruler, shape);
        if (rotation < 2) expect(match.alignedField).toBe("width");
        if (match.alignedField) expect(shown).toBe(match);
      }
    }
  });
});
