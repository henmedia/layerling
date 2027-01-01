import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape } from "@/lib/editorMeshCore";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLabelCatches, gridfinityLabelOutsidePieces, gridfinityLabelPieces, gridfinityLabelSlotCatch, gridfinityLabelWedgePatch, gridfinityLabelledTriangles, gridfinityPlan, gridfinityShapePatch, gridfinitySwapLabelProfile, gridfinitySwapLabels } from "@/lib/gridfinityGeometry";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Label catch (Discussion #2509): a ridge in every label slot, the label unchanged. The numbers are worked out by hand.
 * A label's sloping ends have 0.2 mm of play square to the lips' 45 degrees, so 0.2 x sqrt 2 = 0.283 mm straight out of
 * the back. On a shelf the ridge is 0.25 mm high until it is set, sloping 45 degrees up from 0.1 mm in front of the label's
 * front edge; in a pocket and on a wedge 0.15 mm. Both are from a test print, where slots came out tighter than drawn.
 */

type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
const shelf = { gridfinityLabelSwap: true, gridfinityLabelBack: true };
const wedged = (shape: ReturnType<typeof bin>) => {
  const patch = gridfinityLabelWedgePatch(shape, { gridfinityLabelOutsideFront: "wedge" });
  return { ...shape, ...patch.fields, width: patch.width, depth: patch.depth };
};
const caught = <T extends object>(shape: T) => ({ ...shape, gridfinityLabelCatch: true });

function solidOf(shape: object) {
  const triangles = gridfinityLabelledTriangles(runtime, shape as never);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(triangles.flat(2)), triVerts: new Uint32Array(triangles.length * 3).map((_, i) => i), tolerance: 1e-4 });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status(), "a closed solid").toBe("NoError");
  return solid;
}
const added = (shape: object) => solidOf(caught(shape)).volume() - solidOf(shape).volume();

describe("Label catch", () => {
  it("stands a shelf's ridge 0.25 mm high, sloping on both sides, 0.1 mm in front of the resting label and up to the shelf's front edge", () => {
    const pieces = gridfinityLabelPieces(caught(bin(shelf)))!;
    const back = pieces.shelves.find(({ slot }) => slot)!;
    const ridge = gridfinityLabelSlotCatch(pieces, back)!;
    const heights = ridge.start.map(([, y]) => y);
    // The slot's floor lies 1.8 mm under the shelf's top.
    expect(Math.max(...heights)).toBeCloseTo(pieces.top - 1.8 + 0.25, 6);
    // The back shelf runs towards +z from the inside's back wall.
    const out = ridge.start.map(([, , z]) => z + pieces.inside.hz);
    expect(Math.min(...out)).toBeCloseTo(back.slot!.back + back.slot!.label.width + 0.1, 6);
    expect(Math.max(...out)).toBeCloseTo(back.profile.width, 6);
    // Its top starts as far in front of its foot as it is high, so the label rides over it on its way out.
    const topFrom = Math.min(...ridge.start.filter(([, y]) => y > pieces.top - 1.8 + 0.2).map(([, , z]) => z + pieces.inside.hz));
    expect(topFrom - Math.min(...out)).toBeCloseTo(0.25, 6);
    // 1 mm in from the slot at each end, between the lips.
    expect(Math.abs(ridge.end[0][0] - ridge.start[0][0])).toBeCloseTo(back.slot!.to - back.slot!.from - 2, 6);
  });

  it("stands a pocket's and a wedge's ridge 0.15 mm out of the back, at the middle of the part the lips hold", () => {
    // The front pocket faces +z. Its label is 17 mm wide and stands 2 mm over the wall, so the lips hold 15 mm of it.
    const pocket = gridfinityLabelOutsidePieces(caught(bin({ gridfinityLabelOutsideFront: "wall" })))!.pockets[0];
    const crest = pocket.ridge!.section.reduce((a, b) => (b[0] > a[0] ? b : a));
    expect(crest[0] - pocket.outline[0].z).toBeCloseTo(0.15, 6);
    expect(crest[1]).toBeCloseTo(pocket.bottom + 7.5, 6);
    const { label, channel, ridge } = gridfinityLabelOutsidePieces(caught(wedged(bin())))!.labelWedges[0];
    const along = ([u, y]: [number, number], axis: readonly number[]) => (y - channel.origin[1]) * axis[1] + (u - channel.origin[2]) * axis[2];
    const top = ridge!.section.reduce((a, b) => (along(b, channel.out) > along(a, channel.out) ? b : a));
    expect(along(top, channel.out) - channel.outline[0][1]).toBeCloseTo(0.15, 6);
    expect(along(top, channel.down)).toBeCloseTo(channel.length - label.width / 2, 6);
    // A 30 mm label's slot is 30.8 mm long, less 1 mm of lip at each end.
    for (const { along: [from, to] } of [pocket.ridge!, ridge!]) expect(to - from).toBeCloseTo(28.8, 6);
  });

  it("presses the label into the lips at 0.45 mm, and stays under the wall's top on the narrowest label", () => {
    for (const width of [17, 4]) {
      const shape = bin({ gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: width });
      const { pockets: [pocket] } = gridfinityLabelOutsidePieces(shape)!;
      expect(pocket.label.width).toBe(width);
      const back = pocket.outline[0].z;
      // The label as it is printed, stood in the pocket and moved `out` from its back.
      const profile = gridfinitySwapLabelProfile(pocket.label.length).points;
      const label = (out: number) => runtime.Manifold.hull([0.01, width].flatMap((up) => profile.map((p): [number, number, number] => [(pocket.from + pocket.to) / 2 + p.x, pocket.bottom + up, back + out - p.z])));
      const meets = (solid: ReturnType<typeof solidOf>, out: number) => solid.intersect(label(out)).volume() > 0.01;
      const plain = solidOf(shape);
      const ridged = solidOf({ ...caught(shape), gridfinityLabelCatchWall: 0.45 });
      // Without the ridge the lips stop it at 0.283 mm; the ridge needs 0.45 mm, and up to there it is in the label's way.
      expect(meets(plain, 0.26), `${width} mm at 0.26`).toBe(false);
      expect(meets(plain, 0.31), `${width} mm at 0.31`).toBe(true);
      expect(meets(ridged, 0.26), `${width} mm on the ridge`).toBe(true);
      expect(ridged.boundingBox().max[1]).toBeCloseTo(plain.boundingBox().max[1], 6);
      const above = (solid: ReturnType<typeof solidOf>) => solid.trimByPlane([0, 1, 0], pocket.bottom + width - 2).volume();
      expect(above(ridged), `${width} mm over the wall`).toBeCloseTo(above(plain), 3);
    }
  });

  it("puts a ridge in every slot, a compartment's and a tray's too, and nothing where no label goes", () => {
    // 0.25 mm high, 0.2 mm wide at its top and 0.9 mm at its foot, and 71.6 mm long.
    const one = added(bin(shelf));
    expect(one).toBeCloseTo(((0.25 * (0.2 + 0.9)) / 2) * 71.6, 1);
    expect(added(bin({ ...shelf, gridfinityLabelOutsideFront: "wall" }))).toBeCloseTo(one + added(bin({ gridfinityLabelOutsideFront: "wall" })), 1);
    const halves = bin({ gridfinityLabelSwap: true, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }, { column: 1, row: 0, side: "front" }] });
    const lengths = gridfinitySwapLabels(halves).map(({ length }) => length);
    expect(lengths).toHaveLength(2);
    // A ridge is as long as its label and 0.8 mm of play, less the two lips, so 1.2 mm shorter than the label.
    const [whole] = gridfinitySwapLabels(bin(shelf)).map(({ length }) => length);
    expect(added(halves) / one).toBeCloseTo((lengths[0] + lengths[1] - 2.4) / (whole - 1.2), 2);
    const tray = { width: 120, depth: 80, height: 30, gridfinityType: "tray", ...shelf };
    expect(added(tray) / one).toBeCloseTo((gridfinitySwapLabels(tray as never)[0].length - 1.2) / (whole - 1.2), 2);
    // Four pockets have four times one pocket's ridge.
    const walls = { gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wall" };
    expect(added(bin(walls))).toBeCloseTo(4 * added(bin({ gridfinityLabelOutsideFront: "wall" })), 1);
    for (const plain of [bin(), bin({ gridfinityLabelBack: true })]) expect(added(plain)).toBe(0);
  });

  it("builds each ridge at its own height, to 0.05 mm from 0.1 to 0.6, and none at 0 or with the switch off", () => {
    const both = bin({ ...shelf, gridfinityLabelOutsideFront: "wall" });
    const heights = (fields: object) => gridfinityLabelCatches({ ...caught(both), ...fields });
    expect(heights({})).toEqual({ shelf: 0.25, wall: 0.15 });
    expect(heights({ gridfinityLabelCatchShelf: 0.4 })).toEqual({ shelf: 0.4, wall: 0.15 });
    expect(heights({ gridfinityLabelCatchShelf: 0.03, gridfinityLabelCatchWall: 7 })).toEqual({ shelf: 0.1, wall: 0.6 });
    expect(heights({ gridfinityLabelCatchShelf: 0.32, gridfinityLabelCatchWall: -1 })).toEqual({ shelf: 0.3, wall: 0 });
    expect(heights({ gridfinityLabelCatchShelf: Number.NaN, gridfinityLabelCatchWall: "0.5" })).toEqual({ shelf: 0.25, wall: 0.15 });
    expect(heights({ gridfinityLabelCatch: false, gridfinityLabelCatchShelf: 0.4 })).toEqual({ shelf: 0, wall: 0 });
    // The shelf's ridge: its top 0.2 mm, its foot 0.9 mm wide. The pocket's: sides 40 degrees from its back, 28.8 mm long.
    const gain = (shelfHeight: number, wallHeight: number) => solidOf({ ...caught(both), gridfinityLabelCatchShelf: shelfHeight, gridfinityLabelCatchWall: wallHeight }).volume() - solidOf(both).volume();
    for (const height of [0.1, 0.35, 0.6]) {
      expect(gain(height, 0), `shelf ${height}`).toBeCloseTo(height * 0.55 * 71.6, 1);
      expect(gain(0, height), `wall ${height}`).toBeCloseTo((height ** 2 / Math.tan((40 * Math.PI) / 180)) * 28.8, 1);
    }
    expect(gain(0, 0)).toBeCloseTo(0, 6);
  });

  it("leaves the labels it holds as they are", () => {
    for (const shape of [bin(shelf), bin({ gridfinityLabelOutsideFront: "wall" }), wedged(bin())]) {
      expect(gridfinitySwapLabels(shape).length).toBeGreaterThan(0);
      expect(gridfinitySwapLabels(caught(shape))).toEqual(gridfinitySwapLabels(shape));
    }
  });

  it("prints without supports", () => {
    for (const shape of [bin(shelf), bin({ gridfinityLabelOutsideFront: "wall" }), wedged(bin())]) {
      for (const heights of [{}, { gridfinityLabelCatchShelf: 0.6, gridfinityLabelCatchWall: 0.6 }]) {
        const { findings } = checkLayersOfSolid(runtime, solidOf({ ...caught(shape), ...heights }) as never, {});
        expect(findings.filter(({ kind }) => kind === "unsupported" || kind === "floatsAbove")).toEqual([]);
      }
    }
  });

  it("stays on, and the bin its size, when a tray is made a baseplate and a tray again", () => {
    const kept = { gridfinityLabelCatch: true, gridfinityLabelCatchShelf: 0, gridfinityLabelCatchWall: 0.3 };
    const tray = { ...wedged({ ...bin({ gridfinityType: "tray" }), width: 84, depth: 84, height: 35 }), ...kept };
    const plate = { ...tray, ...gridfinityShapePatch(tray, { type: "baseplate" }) };
    const back = { ...plate, ...gridfinityShapePatch(plate, { type: "tray" }) };
    // The height goes to the new type's own; the body keeps its width and depth.
    const { width, depth } = gridfinityPlan(tray).size;
    expect(gridfinityPlan(back).size).toMatchObject({ width, depth });
    expect(back).toMatchObject(kept);
  });

  it("is carried to every place that builds or keeps the bin", async () => {
    const kept = { gridfinityLabelCatch: true, gridfinityLabelCatchShelf: 0.4, gridfinityLabelCatchWall: 0.3 };
    const without = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#4f7fa8", ...bin({ ...shelf, gridfinityLabelOutsideFront: "wall" }) } as unknown as WorkplaneShape);
    const shape = canonicalizeShape({ ...without, ...kept });
    expect(shape).toMatchObject(kept);
    // The shelf ridge's top, 1.4 mm under the shelf's, is in the mesh and the view only with the setting.
    const top = gridfinityLabelPieces(bin(shelf))!.top - 1.4;
    const ridgeIn = (ys: number[]) => ys.some((y) => Math.abs(y - top) < 0.01);
    const viewYs = (s: WorkplaneShape) => {
      const ys: number[] = [];
      createShapeObject(s, false, undefined, false).traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const position = child.geometry.getAttribute("position");
          for (let i = 0; i < position.count; i += 1) ys.push(position.getY(i));
        }
      });
      return ys;
    };
    for (const [s, there] of [[shape, true], [without, false]] as const) {
      expect(ridgeIn(meshForShape(s).vertices.map(([, y]) => y))).toBe(there);
      expect(ridgeIn(viewYs(s))).toBe(there);
    }
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(without));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(without));
    expect(workplaneShapesEqual(shape, without)).toBe(false);
    for (const key of ["gridfinityLabelCatchShelf", "gridfinityLabelCatchWall"] as const) {
      const other = { ...shape, [key]: 0.5 };
      expect(shapeGeometrySignature(other), key).not.toBe(shapeGeometrySignature(shape));
      expect(tapeShapeTopologyKey(other), key).not.toBe(tapeShapeTopologyKey(shape));
      expect(workplaneShapesEqual(other, shape), key).toBe(false);
      expect(meshForShape(other).vertices, key).not.toEqual(meshForShape(shape).vertices);
      expect(viewYs(other), key).not.toEqual(viewYs(shape));
      expect(canonicalizeShape({ ...shape, [key]: 0.42 })[key], key).toBe(0.4);
    }
    // 0, for no ridge, stays 0: missing is the height it starts at.
    const none = { gridfinityLabelCatch: true, gridfinityLabelCatchShelf: 0, gridfinityLabelCatchWall: 0 };
    const ridgeless = canonicalizeShape({ ...without, ...none });
    for (const stored of [ridgeless, sceneShape(ridgeless), shapeDefaultsFromShape(ridgeless), mcpShapeSummary(ridgeless).settings]) expect(stored).toMatchObject(none);
    expect(normalizeShapeCustomizations({ gridfinity: none }, { gridfinity: kept })).toMatchObject({ gridfinity: none });
    expect(normalizeShapeCustomizations({ gridfinity: {} }, { gridfinity: kept })).toMatchObject({ gridfinity: kept });
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(kept);
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    expect(normalizeShapeCustomizations({ gridfinity: kept }, {})).toMatchObject({ gridfinity: kept });
    expect((normalizeShapeCustomizations({ gridfinity: { gridfinityLabelCatch: "yes" } }, {}).gridfinity as Record<string, unknown> | undefined)?.gridfinityLabelCatch).toBeUndefined();
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...shelf, ...kept })).toMatchObject(kept);
    const saved = await exportLylProject({ projectId: "catch", projectName: "Catch", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(saved)).shapes[0]).toMatchObject(kept);
    // A file that gives the switch or a height as a word is refused.
    for (const key of Object.keys(kept)) {
      const files = unzipSync(saved);
      const project = JSON.parse(strFromU8(files["project.json"])) as { states: Array<{ nodes: Array<{ definition: Record<string, unknown> }> }> };
      project.states[0].nodes[0].definition[key] = "yes";
      files["project.json"] = strToU8(JSON.stringify(project));
      await expect(importLylProject(zipSync(files)), key).rejects.toThrow(key);
    }
  });
});
