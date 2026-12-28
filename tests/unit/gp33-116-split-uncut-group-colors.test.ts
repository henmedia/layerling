import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody, meshExportFileInColors, splitShapesByPlaneInColors } from "@/components/workplane/groupColorsAsPaint";
import { groupChildAppearance } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren, splitShapesIntoPieces, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { groupShowsPartColors } from "@/lib/groupColors";
import { multicolorOfRebuiltGroup } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { modelSplitPlane } from "@/lib/modelSplit";
import type { PaintStroke } from "@/lib/paint";
import { paintedExportFaceColors } from "@/lib/paintMesh";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorKind } from "@/lib/splitConnectors";
import { SURFACE_TEXTURE_DEFAULTS, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { isSurfacePatternBundle, surfaceTextureInput, surfaceTextureResultShape, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A group that is not cut shows its parts' colours. Split with connectors, mirrored or textured, it is joined and cut as one body:
 * up to 1.213.0 both halves came out in the group's one colour.
 */
const RED = "#d41721";
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const body = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over,
});

/** The area of each colour the view shows, a group that is not cut part by part. */
function areas(shapes: WorkplaneShape[], sums: Record<string, number> = {}) {
  for (const drawn of shapes) {
    const shape = coloredGroupAsPaintedBody(drawn);
    if (shape.groupedShapes?.length && !shape.importedMesh && groupShowsPartColors(shape)) {
      areas(restoreGroupedChildren(shape).map((part) => groupChildAppearance(shape, part)), sums);
      continue;
    }
    const mesh = meshForShape(shape);
    const colors = paintedExportFaceColors(mesh, shape);
    mesh.faces.forEach((face, index) => {
      const key = (colors?.[index] ?? shape.color).toLowerCase();
      const corners = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      sums[key] = (sums[key] ?? 0) + new THREE.Triangle(...corners).getArea();
    });
  }
  return sums;
}

/** As the editor builds a half again from its parts (rebuildGroupFromParts): a group goes part by part where it can. */
const rebuild: RebuildStretchedGroup = async (original, parts) => {
  const group = original.groupOperation === "bundle" ? groupedShape(parts) : (await buildGroupedShapeFromSelection(parts, 250_000)).group;
  return group ? canonicalizeShape({ ...group, id: original.id, name: original.name, groupOperation: original.groupOperation, multicolor: multicolorOfRebuiltGroup(original, parts, []) }) : { error: "not built" };
};

async function halves(group: WorkplaneShape, axis: "x" | "y", at: number, kind: SplitConnectorKind) {
  const plane = modelSplitPlane(meshForShape(group).vertices, axis, at)!;
  const outcome = await splitShapesByPlaneInColors([group], plane, () => true, undefined, kind === "none" ? undefined : { ...SPLIT_CONNECTOR_DEFAULTS, kind }, undefined, rebuild);
  if (outcome.status !== "done") throw new Error(outcome.status);
  return outcome.replacements.get(group.id)!;
}

describe("a split group that is not cut keeps its parts' colours (gp33-116)", () => {
  beforeAll(async () => {
    globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });
  const pair = () => groupedShape([body("red", RED, -10), body("blue", BLUE, 10)])!;

  it("with dowels", async () => {
    const parts = await halves(pair(), "y", 10, "dowels");
    expect(parts.length).toBeGreaterThan(2);
    // Five faces of the blue cube are seen, and its cut face on both halves, with the walls of a dowel's holes.
    expect(areas(parts.slice(0, 2))[BLUE]).toBeGreaterThan(2800);
    expect(areas(parts.slice(0, 2))[BLUE]).toBeLessThan(3100);
    // A dowel is no part of the group and has one colour.
    expect(parts.slice(2).every((part) => !part.paint?.length)).toBe(true);
  });

  it("mirrored, without connectors", async () => {
    const parts = await halves(canonicalizeShape({ ...pair(), mirrorX: true, rotation: 25 }), "y", 10, "none");
    expect(parts).toHaveLength(2);
    expect(areas(parts)[BLUE]).toBeCloseTo(2800, 0);
    // A bundle too.
    const bundle = await halves(canonicalizeShape({ ...pair(), groupOperation: "bundle", mirrorX: true }), "y", 10, "none");
    expect(areas(bundle)[BLUE]).toBeCloseTo(2800, 0);
  });

  describe("part by part, a side with a single part", () => {
    const circle = (color: string): PaintStroke => ({ mode: "circle", color, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], diameter: 6 });

    it("has that part's colour, in a group and a bundle", async () => {
      for (const group of [pair(), { ...pair(), multicolor: true }, { ...pair(), groupOperation: "bundle" as const }]) {
        const [right, left] = await halves(group, "x", 0, "none");
        expect([right.kind, right.color, left.kind, left.color]).toEqual(["box", BLUE, "box", RED]);
      }
      const [right, left] = await halves(groupedShape([body("red", RED, -10), body("green", GREEN, 10), body("blue", BLUE, 40)])!, "x", 25, "none");
      expect(right.color).toBe(BLUE);
      expect(areas([left])).toEqual({ [RED]: 2400, [GREEN]: 2400 });
    });

    it("keeps its paint, or a cut group's colours", async () => {
      const painted = { ...groupedShape([body("red", RED, -10), { ...body("blue", BLUE, 10), paint: [circle(GREEN)] }])!, multicolor: true };
      const [half] = await halves(painted, "x", 0, "none");
      expect([half.color, half.paint?.map((stroke) => stroke.color)]).toEqual([BLUE, [GREEN]]);
      const hole = body("hole", "#888888", 10, { kind: "cylinder", hole: true, size: 6, width: 6, depth: 6, height: 40, elevation: -5 });
      const cut = canonicalizeShape({ ...(await buildGroupedShapeFromSelection([body("green", GREEN, 10), body("blue", BLUE, 30), hole], 250_000)).group!, multicolor: true });
      const [side] = await halves(groupedShape([body("red", RED, -10), cut])!, "x", 0, "none");
      expect(side.multicolor).toBe(true);
      expect(side.groupedShapes?.filter((part) => !part.hole).map((part) => part.color)).toEqual([GREEN, BLUE]);
    });

    it("in several pieces, and a mirrored group inside that is cut whole", async () => {
      const three = groupedShape([body("red", RED, 0), body("green", GREEN, 20), body("blue", BLUE, 40)])!;
      const planes = [10, 30].map((at) => modelSplitPlane(meshForShape(three).vertices, "x", at)!);
      const outcome = await splitShapesIntoPieces([three], planes, (targets, plane) => splitShapesByPlaneInColors(targets, plane, () => true, undefined, undefined, undefined, rebuild));
      expect(outcome.status === "done" && outcome.replacements.get(three.id)!.map((piece) => piece.color)).toEqual([RED, GREEN, BLUE]);
      // The green cube stays, of the mirrored pair (blue left, red right) the right cube is cut in the middle.
      const inner = canonicalizeShape({ ...pair(), mirrorX: true });
      const sums = areas(await halves({ ...groupedShape([body("green", GREEN, 40), inner])!, multicolor: true }, "x", 10, "none"));
      expect(sums[GREEN]).toBeCloseTo(2400, 0);
      expect(sums[BLUE]).toBeCloseTo(2000, 0);
      expect(sums[RED]).toBeCloseTo(2800, 0);
    });
  });

  it("paint the group does not show stays hidden", async () => {
    const paint: PaintStroke[] = [{ mode: "circle", color: GREEN, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], diameter: 6 }];
    const hidden = { ...groupedShape([body("red", RED, -10), { ...body("blue", BLUE, 10), paint }])!, multicolor: undefined };
    expect(areas(await halves(hidden, "y", 10, "dowels"))[GREEN]).toBeUndefined();
    expect(areas(await halves({ ...hidden, multicolor: true }, "y", 10, "dowels"))[GREEN]).toBeGreaterThan(20);
  });

  it("a texture with its pattern in a colour of its own", async () => {
    const settings: SurfaceTextureSettings = { ...SURFACE_TEXTURE_DEFAULTS, pattern: "voronoi", patternPart: true, patternColor: BLUE, depth: 0.6 };
    // Of a size whose body and pattern the kernel joins cleanly for the file: else it holds both as whole shells, and
    // the floor where they meet counts twice (see unionOverlappingExportMeshesRaw).
    const source = body("wall", GREEN, 0, { size: 24, width: 24, depth: 24 });
    const wall = surfaceTextureResultShape(source, null, textureSurfacePositions(surfaceTextureInput(source), settings, 20_000), settings, [], "Pattern", 1)!;
    expect(isSurfacePatternBundle(wall)).toBe(true);
    // What of the pattern is seen on the whole body, from its file.
    const { shapes } = importedShapesFrom3mf("t.3mf", (await meshExportFileInColors([wall], "3mf", "t")).bytes.slice().buffer as ArrayBuffer);
    const seen = areas(shapes)[BLUE];
    expect(seen).toBeGreaterThan(500);
    const found = areas(await halves(wall, "y", 10, "none"))[BLUE];
    expect(Math.abs(found - seen) / seen).toBeLessThan(0.05);
    // In a group with another body too, the body in its own colour.
    const both = areas((await halves(groupedShape([wall, body("red", RED, 60)])!, "y", 10, "dowels")).slice(0, 2));
    expect(Math.abs(both[BLUE] - seen) / seen).toBeLessThan(0.05);
    expect(both[RED]).toBeGreaterThan(2700);
  }, 30_000);

  it("a cut group in it with the walls of its hole", async () => {
    const hole = body("hole", "#888888", 5, { kind: "cylinder", hole: true, size: 6, width: 6, depth: 6, height: 40, elevation: -5 });
    const cut = canonicalizeShape({ ...(await buildGroupedShapeFromSelection([body("green", GREEN, 0), hole], 250_000)).group!, multicolor: true });
    const shown = areas([cut])[GREEN];
    expect(shown).toBeGreaterThan(2700);
    const parts = await halves(canonicalizeShape({ ...groupedShape([body("red", RED, 60), cut])!, mirrorZ: true }), "y", 10, "none");
    // Two cut faces with the hole in them (its circle a polygon).
    expect(Math.abs(areas(parts)[GREEN] - shown - 2 * (400 - Math.PI * 9))).toBeLessThan(2);
  });

  it("set to one colour it stays in one", async () => {
    const parts = await halves({ ...pair(), multicolor: false }, "y", 10, "dowels");
    expect(Object.keys(areas(parts))).toHaveLength(1);
  });
});
