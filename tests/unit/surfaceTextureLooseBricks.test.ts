import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupLinksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { displayShapeNameIn, hasOwnShapeName, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME, LOOSE_PLASTER_NAME, LOOSE_BRICKS_MAX, looseBricks, type LooseBrick } from "@/lib/surfaceTextureLooseBricks";
import { laysLooseBricks, looseBrickColors, looseBricksBundle, looseBricksChanged, reopenedLooseBricks, shapeUnderSurfaceTexture, surfaceTextureInput, surfaceTextureResultShape, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Loose bricks (Discussion #3023): the brick pattern as one exact block per brick on the flat faces of a body, bundled
 * with it; the texture knows when someone worked on them.
 */

type Vec2 = [number, number];
let runtime: ManifoldToplevel;
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

const bricks = (settings: Partial<SurfaceTextureSettings> = {}) => normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1, ...settings });

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box");
  if (!asset) throw new Error("no box");
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "box-1", name: "Wall", color: "#d41721", width: 40, depth: 30, size: 40, height: 25, ...overrides });
}

/** An outline [x, y] (counter-clockwise, with holes) pulled out from z = -d/2 to d/2, as triangles in the inside frame. */
function prism(rings: Vec2[][], d: number) {
  const solid = runtime.Manifold.extrude(new runtime.CrossSection(rings, "EvenOdd"), d).translate([0, 0, -d / 2]);
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
}

/** A brick as a solid of the kernel, where it stands. */
function solidOf(brick: LooseBrick, scale = 1) {
  const [w, h, d] = brick.size;
  const flat = brick.outline ? new runtime.CrossSection(brick.outline, "EvenOdd").extrude(d, 0, 0, [1, 1], true) : runtime.Manifold.cube([w, h, d], true);
  const { u, v, n, center: c } = brick;
  return flat.scale(scale).transform([...u, 0, ...v, 0, ...n, 0, ...c, 1]);
}

/** How much the bricks lie in each other, mm3 (the volume of each less that of all together). */
function overlap(list: LooseBrick[]) {
  const solids = list.map((brick) => solidOf(brick));
  return solids.reduce((sum, solid) => sum + solid.volume(), 0) - runtime.Manifold.union(solids).volume();
}

const lay = (positions: ArrayLike<number>, settings: Partial<SurfaceTextureSettings> = {}) => looseBricks(runtime, positions, bricks(settings));
/** Cut outlines are built by the kernel's worker in the editor; here a box as large stands in. */
const extrude = async (rings: Vec2[][], height: number) => {
  const xs = rings.flat().map(([x]) => x), zs = rings.flat().map(([, z]) => z);
  return box({ id: "cut", width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs), height });
};
const bundleOf = async (shape: WorkplaneShape, settings: Partial<SurfaceTextureSettings> = {}) => {
  const { bricks: laid, plaster } = lay(surfaceTextureInput(shape), settings);
  return (await looseBricksBundle(shape, laid, bricks(settings), { color: "#aa5533", name: "Brick" }, plaster && { positions: plaster, color: "#eeeeee", name: "Plaster" }, extrude))!;
};

describe("where loose bricks lie", () => {
  it("covers a box's four sides in whole courses, and leaves its top and bottom plain", () => {
    const { bricks: laid, curved, tooMany } = lay(surfaceTextureInput(box()));
    expect({ curved, tooMany }).toEqual({ curved: false, tooMany: false });
    expect(laid.every(({ n, outline }) => Math.abs(n[1]) < 1e-9 && !outline)).toBe(true);
    expect(new Set(laid.map(({ n }) => n.map(Math.round).join())).size).toBe(4);
    // 25 mm and a joint in courses of about 5: five, each 26 / 5 less the joint high, from the bottom edge to the top one.
    const heights = [...new Set(laid.map(({ center, size }) => `${(center[1] - size[1] / 2).toFixed(3)}..${(center[1] + size[1] / 2).toFixed(3)}`))].sort((a, b) => parseFloat(a) - parseFloat(b));
    expect(heights).toHaveLength(5);
    expect(heights[0]).toBe("0.000..4.200");
    expect(heights[4]).toBe("20.800..25.000");
  });

  it("runs the courses round a corner by turns, without two bricks in each other", () => {
    const { bricks: laid } = lay(surfaceTextureInput(box()));
    expect(overlap(laid)).toBeLessThan(1e-6);
    // A front brick reaches past the corner by the depth on one course, the side's on the next.
    const front = laid.filter(({ n }) => n[2] > 0.9);
    const ends = [...new Set(front.map(({ center }) => center[1].toFixed(2)))].map((y) => Math.max(...front.filter(({ center }) => center[1].toFixed(2) === y).map(({ center, size }) => center[0] + size[0] / 2)));
    expect(new Set(ends.map((x) => x.toFixed(2)))).toEqual(new Set(["21.00", "19.00"]));
  });

  it("keeps the bricks of an inner corner apart too", () => {
    const house: Vec2[] = [[-20, 0], [20, 0], [20, 40], [0, 40], [0, 20], [-20, 20]];
    // The L seen from above: pulled up, then stood on its end.
    const flat = prism([house], 25);
    const standing = Float64Array.from({ length: flat.length }, (_, i) => (i % 3 === 0 ? flat[i] : i % 3 === 1 ? flat[i + 1] : -flat[i - 1]));
    for (const brickBond of ["running", "stack", "english", "englishCross", "flemish"] as const) {
      const { bricks: laid } = lay(standing, { brickBond });
      expect(laid.length).toBeGreaterThan(50);
      expect(overlap(laid)).toBeLessThan(1e-6);
    }
  });

  it("ends the bricks round a gable's corner at the eaves", () => {
    // Eaves at every height within a course: the piece that runs on round the corner goes no higher than the side wall.
    for (const eaves of [18.5, 19.5, 20, 21, 22.3]) {
      const gable: Vec2[] = [[-20, 0], [20, 0], [20, eaves], [0, 36], [-20, eaves]];
      const { bricks: laid } = lay(prism([gable], 30));
      expect(laid.length).toBeGreaterThan(50);
      expect(overlap(laid)).toBeLessThan(1e-6);
      // The roof's own bricks lean out over the eaves.
      const all = runtime.Manifold.union(laid.filter(({ n }) => Math.abs(n[1]) < 1e-6).map((brick) => solidOf(brick)));
      const beside = runtime.Manifold.cube([10, 40, 60]).translate([20.001, eaves + 1e-3, -30]);
      expect(all.intersect(beside).volume()).toBeLessThan(1e-6);
    }
  });

  it("keeps the bricks apart at corners that are not square", () => {
    for (let sides = 3; sides <= 8; sides += 1) {
      const ring = Array.from({ length: sides }, (_, k): Vec2 => [30 * Math.cos((k * 2 * Math.PI) / sides), 30 * Math.sin((k * 2 * Math.PI) / sides)]);
      const lying = prism([ring], 25);
      const standing = Float64Array.from({ length: lying.length }, (_, i) => (i % 3 === 0 ? lying[i] : i % 3 === 1 ? lying[i + 1] : -lying[i - 1]));
      const { bricks: laid } = lay(standing, { edgeAngle: 20 });
      expect(new Set(laid.map(({ n }) => n.map((value) => value.toFixed(2)).join())).size).toBe(sides);
      expect(overlap(laid)).toBeLessThan(1e-6);
    }
  });

  it("keeps the bricks apart along edges that are not upright", () => {
    const all = { topFree: 0, bottomFree: 0 };
    const round = lay(surfaceTextureInput(box()), all).bricks;
    expect(new Set(round.map(({ n }) => n.map(Math.round).join())).size).toBe(6);
    expect(overlap(round)).toBeLessThan(1e-6);
    // A house with bricks on its roof, a step with an inner edge, a block on a slab with its inner edges all round.
    const house: Vec2[] = [[-20, 0], [20, 0], [20, 20], [0, 36], [-20, 20]];
    const step: Vec2[] = [[-20, 0], [20, 0], [20, 15], [0, 15], [0, 35], [-20, 35]];
    const slope: Vec2[] = [[-30, 0], [30, 0], [30, 12], [5, 12], [-10, 40], [-30, 40]];
    for (const outline of [house, step, slope]) expect(overlap(lay(prism([outline], 30), all).bricks)).toBeLessThan(1e-6);
    const slab = runtime.Manifold.cube([80, 12, 80], true).add(runtime.Manifold.cube([30, 30, 30], true).translate([0, 20, 0]));
    const { vertProperties, triVerts, numProp } = slab.getMesh();
    const positions = Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
    const { bricks: laid } = lay(positions, all);
    expect(laid.length).toBeGreaterThan(200);
    expect(overlap(laid)).toBeLessThan(1e-6);
  });

  it("leaves a joint's width free in an inner edge, however wide a joint is asked for", () => {
    // Courses of 4 mm take a joint of 3.6 mm at most: that much lies free on the step, not the 8 mm asked for.
    const step: Vec2[] = [[-20, 0], [20, 0], [20, 15], [0, 15], [0, 35], [-20, 35]];
    const { bricks: laid } = lay(prism([step], 30), { topFree: 0, brickHeight: 4, brickJoint: 8, depth: 2 });
    const shelf = laid.filter(({ n, center }) => n[1] > 0.99 && center[1] < 20);
    const first = Math.min(...shelf.map(({ center, u, size }) => center[0] - Math.abs(u[0]) * size[0] / 2));
    expect(first).toBeCloseTo(2 + 3.6, 3);
    expect(overlap(laid)).toBeLessThan(1e-6);
  });

  it("ends a brick that runs on round a gable's corner without a step, under a roof with bricks", () => {
    for (let eaves = 14.5; eaves < 24; eaves += 0.7) {
      const gable: Vec2[] = [[-20, 0], [20, 0], [20, eaves], [0, 33], [-20, eaves]];
      const { bricks: laid } = lay(prism([gable], 30), { topFree: 0, depth: 2 });
      const cut = laid.filter(({ n, outline }) => outline && Math.abs(n[2]) > 0.99);
      expect(cut.length).toBeGreaterThan(4);
      for (const { outline } of cut) for (const ring of outline!) ring.forEach(([x, y], k) => {
        const [nx, ny] = ring[(k + 1) % ring.length];
        if (Math.abs(nx - x) < 1e-4) expect(Math.abs(ny - y)).toBeGreaterThan(0.3);
      });
      expect(overlap(laid)).toBeLessThan(1e-6);
    }
  });

  it("leaves an opening at the corner open where a brick runs on round it", () => {
    // A slot of 1.2 mm in two walls, right through a course and out at the corners: one of the two runs on there.
    const points: Vec2[] = [[-16, -0.6], [16, -0.6], [16, 0.6], [-16, 0.6]];
    const slots = [{ normal: [0, 0, 1] as [number, number, number], points }, { normal: [1, 0, 0] as [number, number, number], points }];
    for (const brickBond of ["running", "stack"] as const) {
      const { bricks: laid } = lay(surfaceTextureInput(box({ width: 30, height: 30, size: 30 })), { brickHeight: 6, brickJoint: 0.8, depth: 2, brickBond, exceptRegions: slots });
      const front = laid.filter(({ n }) => n[2] > 0.99 || n[0] > 0.99);
      expect(front.length).toBeGreaterThan(8);
      expect(front.filter(({ center, size }) => center[1] - size[1] / 2 < 14.9 && center[1] + size[1] / 2 > 15.1)).toEqual([]);
      expect(overlap(laid)).toBeLessThan(1e-6);
    }
  });

  it("keeps very small bricks apart along every edge", () => {
    for (const brickBond of ["english", "englishCross", "flemish"] as const) {
      const { bricks: laid } = lay(surfaceTextureInput(box({ width: 12, depth: 12, height: 12, size: 12 })), { topFree: 0, bottomFree: 0, spacing: 0.8, brickHeight: 1, brickJoint: 0.5, depth: 1, brickBond });
      if (laid.length) expect(overlap(laid)).toBeLessThan(1e-6);
    }
  });

  it("cuts the bricks at a window and along a gable, and lays none in a narrow reveal", () => {
    const gable: Vec2[] = [[-20, 0], [20, 0], [20, 20], [0, 40], [-20, 20]];
    const window: Vec2[] = [[-5, 5], [-5, 15], [5, 15], [5, 5]];
    const { bricks: laid } = lay(prism([gable, window], 4), { faces: [{ at: [0.5, 0.1, 1], normal: [0, 0, 1] }] });
    expect(laid.some(({ outline }) => outline)).toBe(true);
    expect(laid.every(({ n }) => n[2] > 0.999)).toBe(true);
    const wall = runtime.Manifold.extrude(new runtime.CrossSection([gable, window], "EvenOdd"), 10);
    const all = runtime.Manifold.union(laid.map((brick) => solidOf(brick)));
    // Nothing over the window or past the roof line.
    expect(all.subtract(wall).volume()).toBeLessThan(1e-3);
    expect(lay(prism([gable, window], 4)).bricks.some(({ center: [x, y] }) => Math.abs(x) < 5.5 && y > 4.5 && y < 15.5)).toBe(false);
  });

  it("lays no bricks on a round face, and says so", () => {
    const ring = Array.from({ length: 64 }, (_, k): Vec2 => [20 * Math.cos((k * Math.PI) / 32), 20 * Math.sin((k * Math.PI) / 32)]);
    expect(lay(prism([ring], 30), { bottomFree: 30, topFree: 30 })).toMatchObject({ curved: true, tooMany: false });
  });

  it("lays the bricks of a brickwork far too fine for bodies of their own not at all", () => {
    expect(lay(surfaceTextureInput(box({ width: 400, depth: 400, height: 400 })), { spacing: 2, brickHeight: 1, brickJoint: 0.2 })).toMatchObject({ bricks: [], tooMany: true });
    expect(LOOSE_BRICKS_MAX).toBeGreaterThan(1000);
  });

  it("lies unevenly with brickVary, and as rough blocks with brickSizes, still apart", () => {
    const uneven = lay(surfaceTextureInput(box()), { brickVary: 1 }).bricks.map(({ size }) => size[2]);
    expect(Math.max(...uneven)).toBeLessThanOrEqual(1.2 + 1e-9);
    expect(Math.min(...uneven)).toBeGreaterThanOrEqual(0.7 - 1e-9);
    expect(new Set(uneven.map((d) => d.toFixed(3))).size).toBeGreaterThan(10);
    const rough = lay(surfaceTextureInput(box()), { brickSizes: 1 }).bricks;
    expect(new Set(rough.map(({ size }) => size[1].toFixed(2))).size).toBeGreaterThan(3);
    expect(overlap(rough)).toBeLessThan(1e-6);
  });

  it("keeps to the region drawn, the regions left out, the height band and the masks", () => {
    const input = surfaceTextureInput(box());
    const square = (a: number): Vec2[] => [[-a, -a], [a, -a], [a, a], [-a, a]];
    const inside = lay(input, { region: { normal: [0, 0, 1], points: square(8) } }).bricks;
    expect(inside.length).toBeGreaterThan(2);
    expect(inside.every(({ center, size }) => Math.abs(center[0]) + size[0] / 2 <= 8 + 1e-6 && Math.abs(center[1] - 12.5) + size[1] / 2 <= 8 + 1e-6)).toBe(true);
    const round = lay(input, { exceptRegions: [{ normal: [0, 0, 1], points: square(5) }] }).bricks.filter(({ n }) => n[2] > 0.9);
    expect(round.some(({ center }) => Math.abs(center[0]) < 5 && Math.abs(center[1] - 12.5) < 5)).toBe(false);
    expect(lay(input, { zoneFrom: 40, zoneTo: 100 }).bricks.every(({ center, size }) => center[1] - size[1] / 2 >= 10 - 1e-6)).toBe(true);
    const mask = { mode: "exclude" as const, planes: [-1, 0, 0, 0], box: [0, -100, -100, 100, 100, 100] };
    const half = lay(input, { masks: [mask] }).bricks;
    expect(half.length).toBeGreaterThan(5);
    expect(half.every(({ center }) => center[0] < 1)).toBe(true);
  });
});

describe("a body with loose bricks", () => {
  it("is asked for with bricks as a part of their own, on one layer", () => {
    expect(laysLooseBricks(bricks())).toBe(true);
    expect(laysLooseBricks(bricks({ patternPart: false }))).toBe(false);
    expect(laysLooseBricks(normalizeSurfaceTexture({ ...bricks(), pattern: "stones" }))).toBe(false);
    expect(laysLooseBricks(bricks(), [bricks({ faces: [{ at: [0.5, 1, 0.5], normal: [0, 1, 0] }] })])).toBe(false);
  });

  it("is a bundle of the body as it was and boxes that stand where the bricks lie", async () => {
    for (const turned of [{}, { rotation: 30 }, { rotation: 40, rotationX: 25, rotationZ: 10 }]) {
      const shape = box(turned);
      const { bricks: laid } = lay(surfaceTextureInput(shape), { topFree: 0, bottomFree: 0 });
      const bundle = await bundleOf(shape, { topFree: 0, bottomFree: 0 });
      const [body, ...rest] = restoreGroupedChildren(bundle);
      expect(body).toMatchObject({ kind: "box", name: "Wall" });
      expect([body.width, body.depth, body.height].map((value) => Math.round(value! * 1e6) / 1e6)).toEqual([40, 30, 25]);
      expect(rest).toHaveLength(laid.length);
      expect(rest.every(({ kind, color, name }) => kind === "box" && color === "#aa5533" && name === "Brick")).toBe(true);
      rest.forEach((part, index) => {
        // A cut brick's stand-in here is not its own outline (see extrude).
        if (laid[index].outline) return;
        const box3 = solidOf(laid[index]).boundingBox();
        const { vertices } = meshForShape(part);
        [0, 1, 2].forEach((k) => {
          expect(Math.min(...vertices.map((p) => p[k]))).toBeCloseTo(box3.min[k], 1);
          expect(Math.max(...vertices.map((p) => p[k]))).toBeCloseTo(box3.max[k], 1);
        });
      });
    }
  });

  it("knows when someone worked on a brick, not when the bundle was moved, turned, scaled or saved", async () => {
    const bundle = await bundleOf(box({ rotation: 30 }));
    expect(looseBricksChanged(bundle)).toBe(false);
    expect(looseBricksChanged({ ...bundle, x: 50, rotation: 20, width: bundle.width! * 2 })).toBe(false);
    const saved = await exportLylProject({
      projectId: "loose-bricks",
      projectName: "Loose bricks",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [bundle],
      history: [editorHistoryEntry([bundle], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [opened] = (await importLylProject(saved)).shapes;
    expect(opened.surfaceTexture).toMatchObject({ brickLoose: true });
    expect(looseBricksChanged(opened)).toBe(false);
    const edited = (patch: Partial<WorkplaneShape>, at = 3): WorkplaneShape => ({ ...bundle, groupedShapes: bundle.groupedShapes!.map((part, index) => (index === at ? { ...part, ...patch } : part)) });
    expect(looseBricksChanged(edited({ x: bundle.groupedShapes![3].x + 1 }))).toBe(true);
    expect(looseBricksChanged(edited({ color: "#ffffff" }))).toBe(true);
    expect(looseBricksChanged(edited({ rotationX: 5 }))).toBe(true);
    expect(looseBricksChanged(edited({ height: 1 }))).toBe(true);
    expect(looseBricksChanged(edited({ hidden: true }))).toBe(true);
    expect(looseBricksChanged({ ...bundle, groupedShapes: bundle.groupedShapes!.slice(0, -1) })).toBe(true);
    // All of them in one other colour is not lost: the next bricks take it.
    expect(looseBricksChanged({ ...bundle, groupedShapes: bundle.groupedShapes!.map((part, index) => (index ? { ...part, color: "#ffffff" } : part)) })).toBe(false);
  });

  it("stays unchanged when its bundle is opened and closed again, turned as it stands", async () => {
    const bundle = { ...(await bundleOf(box({ rotation: 30 }))), rotation: 25, x: 12 };
    const parts = restoreGroupedChildren(bundle);
    const again = { ...groupedShape(parts)!, id: bundle.id, name: bundle.name, groupOperation: "bundle" as const, ...groupLinksOf(bundle, parts.length) };
    expect(looseBricksChanged(again)).toBe(false);
    // With a whole side of bricks taken away it keeps its texture, and the body comes back where and as large as it was.
    const left = parts.filter((part, index) => index === 0 || part.x < 12);
    const fewer = { ...groupedShape(left)!, id: bundle.id, name: bundle.name, groupOperation: "bundle" as const, ...groupLinksOf(bundle, left.length) };
    expect(left.length).toBeLessThan(parts.length);
    expect(looseBricksChanged(fewer)).toBe(true);
    const under = shapeUnderSurfaceTexture(fewer)!;
    expect(under).toMatchObject({ id: "box-1", name: "Wall", kind: "box" });
    expect(under.groupedShapes ?? under.surfaceTexture).toBeUndefined();
    expect([under.width, under.depth, under.height].map((value) => Math.round(value! * 1e6) / 1e6)).toEqual([40, 30, 25]);
    expect(under.x).toBeCloseTo(parts[0].x, 3);
    expect(under.rotation).toBeCloseTo(parts[0].rotation, 2);
  });

  it("stays unchanged when a bundle resized or mirrored is opened and closed again", async () => {
    const plain = await bundleOf(box());
    const turned = await bundleOf(box({ rotation: 30 }));
    const close = (bundle: WorkplaneShape, parts: WorkplaneShape[]): WorkplaneShape => ({ ...groupedShape(parts)!, id: bundle.id, name: bundle.name, groupOperation: "bundle", ...groupLinksOf(bundle, parts.length), ...reopenedLooseBricks(bundle) });
    for (const bundle of [plain, turned]) {
      for (const patch of [{ width: bundle.width! * 2 }, { height: bundle.height * 0.5 }, { mirrorX: true }, { mirrorZ: true, depth: bundle.depth! * 3, rotation: 40 }]) {
        const resized = canonicalizeShape({ ...bundle, ...patch });
        const parts = restoreGroupedChildren(resized);
        const again = close(resized, parts);
        expect(looseBricksChanged(again)).toBe(false);
        // Once more, at the size it has now; and a brick moved in it still shows.
        expect(looseBricksChanged(close(again, restoreGroupedChildren(again)))).toBe(false);
        expect(looseBricksChanged(close(resized, parts.map((part, index) => (index === 5 ? { ...part, elevation: (part.elevation ?? 0) + 1 } : part))))).toBe(true);
      }
    }
    const worked = { ...plain, groupedShapes: plain.groupedShapes!.map((part, index) => (index === 3 ? { ...part, x: part.x + 1 } : part)), width: plain.width! * 2 };
    expect(looseBricksChanged(close(worked, restoreGroupedChildren(worked)))).toBe(true);
    expect(reopenedLooseBricks(box())).toEqual({});
  });

  it("calls a brick and the plaster by their names in the language of the interface", () => {
    const brick = box({ name: LOOSE_BRICK_NAME });
    expect([displayShapeNameIn("en", brick), displayShapeNameIn("de", brick), hasOwnShapeName(brick)]).toEqual(["Brick", "Ziegel", false]);
    const plaster = box({ name: LOOSE_PLASTER_NAME });
    expect([displayShapeNameIn("en", plaster), displayShapeNameIn("de", plaster), hasOwnShapeName(plaster)]).toEqual(["Plaster", "Putz", false]);
  });

  it("gives the plain body back", async () => {
    const shape = box({ rotation: 30, x: 7 });
    const under = shapeUnderSurfaceTexture(await bundleOf(shape))!;
    expect(under).toMatchObject({ id: shape.id, name: shape.name, color: shape.color, width: 40, depth: 30, height: 25, rotation: 30 });
    expect(under.x).toBeCloseTo(7, 3);
    expect(under.edgeTreatmentHistory ?? []).toHaveLength(0);
  });
});

describe("plaster over loose bricks", () => {
  const solid = (positions: ArrayLike<number>) => {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
    mesh.merge();
    return new runtime.Manifold(mesh);
  };

  it("is not there unless asked for, and leaves the bricks as they were then", () => {
    const { plaster, bricks: laid } = lay(surfaceTextureInput(box()));
    expect(plaster).toBeNull();
    expect(laid.length).toBeGreaterThan(70);
  }, 60_000);

  it("is one closed layer over the bricks, lying in them by no more than a hair, over ten seeds", () => {
    const input = surfaceTextureInput(box());
    const all = lay(input).bricks.length;
    for (let seed = 1; seed <= 10; seed += 1) {
      const { plaster, bricks: laid } = lay(input, { brickPlaster: 0.6, brickPlasterHole: 10, seed, brickVary: 0.5 });
      const soup = analyzeTriangleSoup(plaster!);
      expect({ open: soup.boundaryEdges, nonManifold: soup.nonManifoldEdges }).toEqual({ open: 0, nonManifold: 0 });
      const layer = solid(plaster!);
      expect(layer.volume()).toBeGreaterThan(100);
      const shared = layer.intersect(runtime.Manifold.union(laid.map((brick) => solidOf(brick))));
      expect(shared.volume()).toBeGreaterThan(0);
      expect(shared.volume()).toBeLessThan(layer.volume() * 0.02);
      // Nothing of a brick deeper than 0.02 mm under its faces is plaster.
      const inner = laid.map((brick) => solidOf({ ...brick, size: brick.size.map((value) => value - 0.05) as LooseBrick["size"] }));
      expect(layer.intersect(runtime.Manifold.union(inner)).volume()).toBeLessThan(layer.volume() * 1e-5);
      // Bricks under it whole are left out, and it stands 0.4 mm out over the 1 mm of the others.
      expect(laid.length).toBeLessThan(all);
      expect(laid.length).toBeGreaterThan(5);
      const bounds = layer.boundingBox();
      expect(bounds.max[0]).toBeCloseTo(21.4, 2);
      expect(bounds.min[1]).toBeCloseTo(0, 2);
      expect(bounds.max[1]).toBeCloseTo(25, 2);
    }
  }, 60_000);

  it("crumbles away round a corner, not up to it", () => {
    // Two strips close to the edge of two walls that meet, just above the bricks: the plaster is gone at the same heights.
    // Not to the millimetre, as a patch's edge runs aslant; patches that end at the corner differ by a quarter.
    const input = surfaceTextureInput(box({ width: 60, depth: 60, size: 60, height: 60 }));
    const full = 0.2 * 60 * 0.2;
    let bare = 0, differs = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const layer = solid(lay(input, { brickPlaster: 0.5, brickPlasterHole: 16, seed }).plaster!);
      const front = layer.intersect(runtime.Manifold.cube([0.2, 60, 0.2]).translate([29.7, 0, 31.1]));
      // The side's, laid over the front's by swapping x and z.
      const side = layer.intersect(runtime.Manifold.cube([0.2, 60, 0.2]).translate([31.1, 0, 29.7])).transform([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1]);
      bare += 1 - front.volume() / full;
      differs += (front.volume() + side.volume() - 2 * front.intersect(side).volume()) / full;
    }
    expect(bare / 6).toBeGreaterThan(0.2);
    expect(differs / 6).toBeLessThan(0.1);
  }, 60_000);

  it("covers about the share asked for", () => {
    const input = surfaceTextureInput(box({ width: 120, depth: 80, size: 120, height: 60 }));
    const covered = (brickPlaster: number, brickPlasterHole = 12) => {
      // The front's layer from just above the bricks, which take nothing out of it there.
      return solid(lay(input, { brickPlaster, brickPlasterHole }).plaster!).trimByPlane([0, 0, 1], 41.05).volume() / (0.35 * 120 * 60);
    };
    expect(covered(0.3)).toBeGreaterThan(0.1);
    expect(covered(0.8)).toBeGreaterThan(0.6);
    expect(covered(0.8)).toBeLessThan(0.98);
    // Patches too small for that many are made larger.
    expect(covered(0.3, 1)).toBeLessThan(0.45);
  }, 60_000);

  it("keeps clear of a window, and of what the masks keep plain", () => {
    const wall: Vec2[] = [[-20, 0], [20, 0], [20, 30], [-20, 30]];
    const window: Vec2[] = [[-5, 10], [-5, 20], [5, 20], [5, 10]];
    const inWindow = runtime.Manifold.cube([9.9, 9.9, 40], true).translate([0, 15, 0]);
    expect(solid(lay(prism([wall, window], 4), { brickPlaster: 0.9 }).plaster!).intersect(inWindow).volume()).toBeLessThan(1e-3);
    const mask = { mode: "exclude" as const, planes: [-1, 0, 0, 0], box: [0, -100, -100, 100, 100, 100] };
    expect(solid(lay(surfaceTextureInput(box()), { brickPlaster: 0.9, masks: [mask] }).plaster!).boundingBox().max[0]).toBeLessThan(0.01);
  }, 60_000);

  it("has no broken edges where a gable meets its roof, and no loose crumbs", () => {
    // Two layers that ended in the very same edge left slivers of a few millionths of a millimetre there: an edge with four faces in a file.
    const fourFaced = (positions: ArrayLike<number>) => {
      const corner = (i: number) => [0, 1, 2].map((k) => Math.round(positions[i * 3 + k] * 1e4)).join();
      const uses = new Map<string, number>();
      for (let i = 0; i < positions.length / 3; i += 3) {
        const at = [corner(i), corner(i + 1), corner(i + 2)];
        if (new Set(at).size < 3) continue;
        at.forEach((a, k) => {
          const key = [a, at[(k + 1) % 3]].sort().join("|");
          uses.set(key, (uses.get(key) ?? 0) + 1);
        });
      }
      return [...uses.values()].filter((count) => count !== 2).length;
    };
    const house: Vec2[] = [[-20, 0], [20, 0], [20, 20], [0, 36], [-20, 20]];
    const flat: Vec2[] = [[-16.75, 0], [16.75, 0], [16.75, 11.5], [0, 27.5], [-16.75, 11.5]];
    for (const [outline, long] of [[house, 30], [flat, 34.5]] as const) for (let seed = 1; seed <= 4; seed += 1) {
      const { plaster } = lay(prism([outline as Vec2[]], long), { topFree: 0, brickPlaster: 0.6, brickPlasterHole: 10, seed });
      expect(fourFaced(plaster!)).toBe(0);
      expect(Math.min(...solid(plaster!).decompose().map((piece) => piece.volume()))).toBeGreaterThan(0.05);
    }
  }, 60_000);

  it("comes right after the body in a colour of its own, which may change without a question", async () => {
    const bundle = await bundleOf(box(), { brickPlaster: 0.6 });
    const parts = bundle.groupedShapes!;
    // Before the bricks: a 3MF then cuts it once by all of them, not every brick by it (minutes for a house).
    expect(parts[1]).toMatchObject({ name: "Plaster", kind: "mesh", color: "#eeeeee" });
    expect(parts.slice(2).every((part) => part.name === "Brick")).toBe(true);
    expect(looseBricksChanged(bundle)).toBe(false);
    const coloured = { ...bundle, groupedShapes: parts.map((part, index) => (index === 1 ? { ...part, color: "#ffcc00" } : part)) };
    expect(looseBricksChanged(coloured)).toBe(false);
    expect(looseBrickColors(coloured)).toEqual({ brick: "#aa5533", plaster: "#ffcc00" });
    // One brick in another colour is work of its own, wherever it stands.
    for (const at of [2, parts.length - 1]) {
      expect(looseBricksChanged({ ...bundle, groupedShapes: parts.map((part, index) => (index === at ? { ...part, color: "#ffcc00" } : part)) })).toBe(true);
    }
    expect(looseBricksChanged({ ...bundle, groupedShapes: parts.filter((_, index) => index !== 1) })).toBe(true);
    expect(shapeUnderSurfaceTexture(bundle)).toMatchObject({ kind: "box", name: "Wall" });
  }, 60_000);

  it("gives the bricks' colour, not the plaster's, to a relief made in their place", async () => {
    const bundle = await bundleOf(box(), { brickPlaster: 0.6 });
    const relief = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, direction: "outward", spacing: 10, brickHeight: 5, depth: 1 });
    const made = surfaceTextureResultShape(box(), bundle, textureSurfacePositions(surfaceTextureInput(box()), relief), relief, [], "Wall – Pattern")!;
    expect(made.groupedShapes!.map((part) => part.color)).toEqual([box().color, "#aa5533"]);
  }, 60_000);

  it("takes no brick for the plaster where the patches leave none of it", async () => {
    const settings = { brickPlaster: 0.01, brickPlasterHole: 100 };
    expect(lay(surfaceTextureInput(box()), settings).plaster).toBeNull();
    const bundle = await bundleOf(box(), settings);
    expect(looseBrickColors(bundle)).toEqual({ brick: "#aa5533", plaster: undefined });
    expect(looseBricksChanged(bundle)).toBe(false);
    const parts = bundle.groupedShapes!;
    expect(looseBricksChanged({ ...bundle, groupedShapes: parts.map((part, index) => (index === parts.length - 1 ? { ...part, color: "#ffcc00" } : part)) })).toBe(true);
  }, 60_000);
});
