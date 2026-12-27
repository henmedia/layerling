import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { BRICK_FIGURE_MAX_PLATES, BRICK_FIGURE_MIN_PLATES, BRICK_SCALES, BRICK_TYPES, brickEntrySettings, brickFigurePlan, brickFitIsUnder, brickHasGrip, brickMeasures, brickNaturalSize, brickPlatesLimits, brickSettings, brickWarnings, type BrickFields } from "@/lib/brick";
import { brickCreatePatch, brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickFitOf } from "@/lib/brickFit";
import { brickManifold } from "@/lib/brickGeometry";
import { brickSizedPatch } from "@/lib/brickResize";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, libraryShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const FIGURE: BrickFields = { brickType: "figure", brickPlates: 10 };
const heights = Array.from({ length: BRICK_FIGURE_MAX_PLATES - BRICK_FIGURE_MIN_PLATES + 1 }, (_, k) => BRICK_FIGURE_MIN_PLATES + k);

/** The area of the body cut at this height (the kernel's z). */
function sliceArea(fields: BrickFields, z: number) {
  const body = brickManifold(runtime, fields);
  const slice = body.slice(z);
  const area = slice.area();
  slice.delete();
  body.delete();
  return area;
}

describe("the brick figure (Discussion #3085)", () => {
  it("is one piece without closed hollows, as large as its box, at every height, scale and play", () => {
    for (const brickScale of BRICK_SCALES) {
      for (const brickPlay of [-0.3, 0, 0.5]) {
        for (const brickPlates of heights) {
          const fields = { ...FIGURE, brickScale, brickPlay, brickPlates };
          const name = JSON.stringify(fields);
          const body = brickManifold(runtime, fields);
          const pieces = body.decompose();
          const box = body.boundingBox();
          const size = brickNaturalSize(fields);
          expect(body.status(), name).toBe("NoError");
          expect(pieces.length, name).toBe(1);
          // The one opening through it is the gap between the legs.
          expect(body.genus(), name).toBe(1);
          expect(box.max[0] - box.min[0], name).toBeCloseTo(size.width, 4);
          expect(box.max[1] - box.min[1], name).toBeCloseTo(size.depth, 4);
          expect(box.min[2], name).toBeCloseTo(0, 6);
          expect(box.max[2], name).toBeCloseTo(size.height, 4);
          pieces.forEach((piece) => piece.delete());
          body.delete();
        }
      }
    }
  }, 30_000);

  it("stands on two studs: a hole for each, as wide as a stud hole and a little deeper than a stud", () => {
    const m = brickMeasures(brickSettings(FIGURE));
    const plan = brickFigurePlan(brickSettings(FIGURE), m)!;
    expect(plan.sole.hole * 2).toBeCloseTo(4.9, 6);
    const holes = 2 * Math.PI * plan.sole.hole ** 2;
    const inHole = sliceArea(FIGURE, m.studHeight);
    const above = sliceArea(FIGURE, m.studHoleDepth + 0.1);
    expect(above - inHole).toBeGreaterThan(holes * 0.98);
    expect(above - inHole).toBeLessThan(holes * 1.001);
    // More play makes the holes wider.
    expect(sliceArea({ ...FIGURE, brickPlay: 0.2 }, 1)).toBeLessThan(inHole);
  });

  it("takes the underside's own fit for its holes, as Stud holes does, and hands it on as that (Discussion #1865)", () => {
    const own = brickSettings({ ...FIGURE, brickPlay: 0, brickPlayUnder: 0.2 });
    expect(brickFigurePlan(own, brickMeasures(own))!.sole.hole * 2).toBeCloseTo(5.1, 6);
    expect(brickHasGrip(own)).toBe(true);
    expect(brickFitIsUnder("figure")).toBe(true);
    expect(brickFitOf(own)).toEqual({ under: 0.2 });
    expect(brickFitOf(brickSettings({ ...FIGURE, brickPlay: 0.1 }))).toEqual({ under: 0.1 });
  });

  it("keeps its two studs at the free size and grows with it (Discussion #3095)", () => {
    const figure = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "brick-figure")!, { x: 0, z: 0, elevation: 0 });
    const free = { ...figure, ...brickSettingsPatch(figure, { brickScale: "free" }) } as WorkplaneShape;
    expect(free).toMatchObject({ width: figure.width, height: figure.height, brickPitch: 8 });
    expect(brickSizedPatch(free, { height: 64 })).toMatchObject({ brickLength: 2, brickWidth: 1, brickPlates: 10, height: 64 });
  });

  it("leans out by no more than 45° but for small spots, so it prints without supports", () => {
    for (const brickPlates of heights) {
      const body = brickManifold(runtime, { ...FIGURE, brickPlates });
      const mesh = body.getMesh();
      let steep = 0;
      for (let i = 0; i < mesh.triVerts.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => {
          const at = mesh.triVerts[i + k] * mesh.numProp;
          return [mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]];
        });
        const u = b.map((value, k) => value - a[k]);
        const v = c.map((value, k) => value - a[k]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const length = Math.hypot(...n);
        // The underside and the ends of the stud holes are bridges every brick has.
        if (length > 0 && n[2] / length < -Math.sin((47 * Math.PI) / 180) && Math.min(a[2], b[2], c[2]) > 2.1) steep += length / 2;
      }
      body.delete();
      // What is left is the short bridge between the legs, a narrow rim round it and the nose's underside.
      expect(steep, `${brickPlates} plates`).toBeLessThan(30);
    }
  });

  it("keeps its two studs and a height it can be built in, whatever is asked for", () => {
    expect(brickSettings({ ...FIGURE, brickLength: 5, brickWidth: 4 })).toMatchObject({ brickLength: 2, brickWidth: 1 });
    expect(brickSettings({ ...FIGURE, brickPlates: 1 }).brickPlates).toBe(7);
    expect(brickSettings({ ...FIGURE, brickPlates: 36 }).brickPlates).toBe(15);
    expect(brickSettings({ ...FIGURE, brickPlates: 7 }).brickPlates).toBe(7);
    expect(brickSettings({ ...FIGURE, brickPlates: 15 }).brickPlates).toBe(15);
    expect(brickPlatesLimits("block")).toEqual({ min: 1, max: 36 });
    expect(brickSettings({ brickPlates: 36 }).brickPlates).toBe(36);
    expect(brickNaturalSize(FIGURE)).toEqual({ width: 15.8, depth: 7.8, height: 32 });
    // The highest one goes through the library's door, which is 18 plates high with a plate over the opening.
    expect(brickNaturalSize({ ...FIGURE, brickPlates: 15 }).height).toBeLessThan(17 * 3.2);
    expect(brickWarnings(FIGURE)).toEqual([]);
  });

  it("is in the library as a solid part and takes whole plates from a dragged or typed size", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "brick-figure")!;
    expect(asset).toMatchObject({ kind: "brick", name: "Figure" });
    const figure = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    expect(figure).toMatchObject({ kind: "brick", brickType: "figure", brickPlates: 10, width: 15.8, depth: 7.8, height: 32 });
    expect(figure.hole).toBeFalsy();
    expect(brickSizedPatch(figure, { height: 41 })).toMatchObject({ brickPlates: 13, width: 15.8, depth: 7.8 });
    expect(brickSizedPatch(figure, { height: 500 }).brickPlates).toBe(15);
    expect(brickSizedPatch(figure, { width: 60, depth: 60 })).toMatchObject({ width: 15.8, depth: 7.8, height: 32 });
    expect(brickUpdatePatch(figure, { brickPlates: 3 })).toMatchObject({ brickPlates: 7, brickLength: 2, brickWidth: 1 });
    expect(brickCreatePatch(figure, { height: 48 })).toMatchObject({ brickType: "figure", brickPlates: 15 });
    // Another part made of it keeps its middle; a figure made of a brick takes the least height a figure has.
    expect(brickSettingsPatch(figure, { brickType: "block" })).toMatchObject({ brickLength: 2, brickWidth: 1, brickPlates: 10, x: figure.x });
    const block = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "brick")!, { x: 0, z: 0, elevation: 0 });
    expect(brickSettingsPatch(block, { brickType: "figure" })).toMatchObject({ brickLength: 2, brickWidth: 1, brickPlates: 7 });
  });

  it("is offered to people and to an AI helper, and found by the words for a person", () => {
    expect(BRICK_TYPES).toContain("figure");
    expect(brickEntrySettings("brick-figure")).toMatchObject({ brickType: "figure", brickPlates: 10 });
    for (const word of ["person", "miniature", "figurine"]) expect(SHAPE_KEYWORDS["brick-figure"], word).toContain(word);
    expect(SHAPE_KEYWORDS["brick-plate"]).not.toContain("person");
  });

  it("is saved and opened as it was", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "brick-figure")!;
    const made = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const figure = { ...made, ...brickSettingsPatch(made, { brickPlates: 13, brickPlay: 0.1 }) } as WorkplaneShape;
    const restored = await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Figure", createdAt: 1, modifiedAt: 2, shapes: [figure],
      history: [editorHistoryEntry([figure], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }));
    expect(restored.shapes[0]).toMatchObject({ kind: "brick", brickType: "figure", brickPlates: 13, brickPlay: 0.1, width: 15.8, depth: 7.8 });
  });
});
