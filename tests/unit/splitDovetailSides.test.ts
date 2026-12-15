import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { previewSplitConnectors, shapeToManifoldSolid, splitFitPlaneGroups, splitShapeByPlane, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoPieces } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { normalizeSplitConnectorOptions, placeDovetailsOnPiece, splitConnectorDefaults, type SplitConnectorTally, type SectionRing } from "@/lib/splitConnectors";
import type { ModelSplitPlane } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2695: a lid cut into three pieces with four dovetails on each cut face got four on one cut and two on the
 * other. The lid was made thicker under each cut, towards the middle piece, so at the second cut the grooves fell into
 * the thin side, and those tongues were left out. A cut now gives its grooves to whichever half has room for more of them.
 */

type Box = [number, number, number, number, number, number];

/** A mesh shape made of boxes [x0, y0, z0, x1, y1, z1], joined into one body, in the world as given. */
async function boxesShape(id: string, boxes: Box[]): Promise<WorkplaneShape> {
  const runtime = await getManifoldRuntime();
  const solids = boxes.map(([x0, y0, z0, x1, y1, z1]) => runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]));
  const body = runtime.Manifold.union(solids);
  const mesh = body.getMesh();
  const box = body.boundingBox();
  const [width, height, depth] = [0, 1, 2].map((axis) => box.max[axis] - box.min[axis]);
  // The mesh's points are kept from the shape's place: its middle across, its floor up.
  const place = [(box.min[0] + box.max[0]) / 2, box.min[1], (box.min[2] + box.max[2]) / 2];
  const positions: number[] = [];
  for (const vertex of mesh.triVerts) [0, 1, 2].forEach((axis) => positions.push(mesh.vertProperties[vertex * mesh.numProp + axis] - place[axis]));
  [...solids, body].forEach((solid) => solid.delete());
  return {
    id, name: id, kind: "mesh", color: "#888888", x: place[0], z: place[2], elevation: place[1], rotation: 0,
    size: width, width, depth, height,
    importedMesh: { positions, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: positions.length / 9, sourceFormat: "stl" },
  } as unknown as WorkplaneShape;
}

const dovetails = (count: number) => normalizeSplitConnectorOptions({ kind: "dovetail", count }, splitConnectorDefaults(null));
const across = (position: number, normal: [number, number, number] = [1, 0, 0]) => ({ axis: "x" as const, normal, position: normal[0] * position });

describe("A dovetail's sides", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  // A plate 3 mm thick, made 12 mm thick from 20 mm before the cut at x = 0 to 2 mm after it: the plus half is too thin there for a groove.
  const padded = () => boxesShape("Plate", [[-100, 0, 0, 100, 3, 60], [-20, 0, 0, 2, 12, 60]]);

  it("gives the grooves to the minus half where only that half has room for them", async () => {
    const shape = await padded();
    const made = await splitShapeByPlane(shape, across(0), dovetails(2));
    expect(made.connectors).toEqual({ placed: 2, faces: 1, tooSmall: 0, tooThin: 0 });
    // The same joint as with the plane turned round, where the minus half is the thick one: the halves only swap.
    const turned = await splitShapeByPlane(shape, across(0, [-1, 0, 0]), dovetails(2));
    expect(turned.connectors).toEqual(made.connectors);
    const plain = await splitShapeByPlane(shape, across(0));
    const runtime = await getManifoldRuntime();
    const created: ReturnType<typeof shapeToManifoldSolid>[] = [];
    const volume = (part: WorkplaneShape) => shapeToManifoldSolid(runtime, part, created).volume();
    const [positive, negative] = made.parts!;
    const [plainPositive, plainNegative] = plain.parts!;
    const [turnedPositive, turnedNegative] = turned.parts!;
    // The tongues stand on the plus half, the grooves are cut into the minus half, and the halves do not overlap.
    expect(volume(positive)).toBeGreaterThan(volume(plainPositive) + 100);
    expect(volume(negative)).toBeLessThan(volume(plainNegative) - 100);
    expect(volume(positive)).toBeCloseTo(volume(turnedNegative), 1);
    expect(volume(negative)).toBeCloseTo(volume(turnedPositive), 1);
    expect(shapeToManifoldSolid(runtime, positive, created).intersect(shapeToManifoldSolid(runtime, negative, created)).volume()).toBeLessThan(1e-3);
    created.forEach((solid) => solid.delete());
  });

  it("shows the tongues standing out of the plus half in the preview, where the split puts them", async () => {
    const preview = await previewSplitConnectors([await padded()], across(0), dovetails(2));
    expect(preview.tally.placed).toBe(2);
    expect(preview.tongues?.length).toBe(2);
    preview.tongues!.forEach((tongue) => {
      expect(tongue.rise[0]).toBeLessThan(0);
      tongue.foot.forEach(([x]) => expect(x).toBeCloseTo(0, 6));
    });
  });

  it("keeps the sides as they are where the plus half has room, or where the minus half has no more", async () => {
    const thick = await boxesShape("Block", [[-50, 0, 0, 50, 12, 60]]);
    const made = await splitShapeByPlane(thick, across(0), dovetails(2));
    const preview = await previewSplitConnectors([thick], across(0), dovetails(2));
    expect(made.connectors?.placed).toBe(2);
    preview.tongues!.forEach((tongue) => expect(tongue.rise[0]).toBeGreaterThan(0));
    // Thick on neither side: no tongue has room either way, and none is made.
    const thin = await boxesShape("Thin", [[-100, 0, 0, 100, 3, 60], [-1, 0, 0, 1, 12, 60]]);
    expect((await splitShapeByPlane(thin, across(0), dovetails(2))).connectors).toEqual({ placed: 0, faces: 1, tooSmall: 0, tooThin: 2 });
  });

  it("gives every cut of a lid thickened towards its middle piece the same number (Discussion #2695)", async () => {
    // Three pieces 60 mm long; under each cut a pad reaching 20 mm into the middle piece and 2 mm into the outer one.
    const lid = await boxesShape("Lid", [[0, 0, 0, 180, 3, 60], [40, 0, 0, 80, 12, 60], [100, 0, 0, 140, 12, 60]]);
    const lid2 = await boxesShape("Lid", [[0, 0, 0, 180, 3, 60], [58, 0, 0, 80, 12, 60], [100, 0, 0, 122, 12, 60]]);
    for (const shape of [lid, lid2]) {
      const tallies: SplitConnectorTally[] = [];
      const outcome = await splitShapesIntoPieces([shape], [60, 120].map((position) => across(position)), async (targets, plane) => {
        const cut = await splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, dovetails(2));
        if (cut.status === "done" && cut.connectors) tallies.push(cut.connectors);
        return cut;
      });
      expect(outcome.status).toBe("done");
      expect(tallies.map((tally) => tally.placed)).toEqual([2, 2]);
    }
  });

  it("keeps the sides in a cut into pieces where the minus half's share of the slice is too short for a groove as set", async () => {
    const shape = await padded();
    const made = await splitShapeByPlane(shape, { ...across(0), connectorRoom: { above: Infinity, below: 4 } }, dovetails(2));
    expect(made.connectors).toEqual({ placed: 0, faces: 1, tooSmall: 0, tooThin: 2 });
  });

  it("keeps the sides in Split to fit, which counts each piece's length with the tongues on the minus side", async () => {
    const planes = splitFitPlaneGroups([{ axis: "x", normal: [1, 0, 0], position: 0 } as ModelSplitPlane], 0).flat();
    expect(planes[0].connectorRoom?.keepSides).toBe(true);
    const made = await splitShapeByPlane(await padded(), planes[0], dovetails(2));
    expect(made.connectors).toEqual({ placed: 0, faces: 1, tooSmall: 0, tooThin: 2 });
  });
});

describe("A dovetail's tongues on one piece", () => {
  // A strip 3 mm thick and 200 mm long with pads 12 mm thick: the tongues, running across it, fit on the pads only.
  const strip = (pads: Array<[number, number]>, mirrored: boolean): SectionRing => {
    const points: Array<[number, number]> = [[0, 0], [3, 0]];
    for (const [from, to] of pads) points.push([3, from], [12, from], [12, to], [3, to]);
    points.push([3, 200], [0, 200]);
    return mirrored ? points.map(([u, v]): [number, number] => [u, 200 - v]).reverse() : points;
  };

  it("gives a face as many as its mirror image: the first ones leave room for the last (Discussion #2695)", () => {
    const options = normalizeSplitConnectorOptions({ kind: "dovetail", count: 4, dovetailWidth: 8, dovetailDepth: 8 }, splitConnectorDefaults(null));
    const pads: Array<[number, number]> = [[28, 50], [84, 106], [125, 151], [163, 189]];
    const placed = placeDovetailsOnPiece([strip(pads, false)], options, 0);
    const mirrored = placeDovetailsOnPiece([strip(pads, true)], options, 0);
    expect(placed.length).toBe(2);
    expect(mirrored.length).toBe(placed.length);
  });
});
