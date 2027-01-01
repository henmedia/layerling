import manifoldModule, { type Manifold } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { BRICK_FIGURE_MAX_PLATES, BRICK_FIGURE_MIN_PLATES, BRICK_SCALES, BRICK_TYPES, brickEntrySettings, brickHasGrip, brickMeasures, brickMovingFigurePlan, brickNaturalSize, brickSettings, brickWarnings, type BrickFields } from "@/lib/brick";
import { brickSettingsPatch } from "@/lib/brickEdit";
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

const MOVING: BrickFields = { brickType: "movingFigure", brickPlates: 10 };
const heights = Array.from({ length: BRICK_FIGURE_MAX_PLATES - BRICK_FIGURE_MIN_PLATES + 1 }, (_, k) => BRICK_FIGURE_MIN_PLATES + k);

const planOf = (fields: BrickFields) => {
  const settings = brickSettings(fields);
  return brickMovingFigurePlan(settings, brickMeasures(settings))!;
};

/** The printed parts from left to right: the body, the head and the two arms, each moved to where its joint is worked out from. */
function parts(fields: BrickFields) {
  const plan = planOf(fields);
  const pieces = brickManifold(runtime, fields).decompose().sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
  expect(pieces, JSON.stringify(fields)).toHaveLength(4);
  const [body, head, left, right] = pieces;
  return {
    plan,
    body: body.translate([-plan.at.body, 0, 0]),
    head: head.translate([-plan.at.head, 0, 0]),
    arms: [left.translate([-plan.at.arms[0], -plan.at.armY, -plan.arm.thickness]), right.translate([-plan.at.arms[1], -plan.at.armY, -plan.arm.thickness])],
  };
}

/** The arm put into its side of the body (-1 or 1) and swung by this many degrees; 0 hangs down. */
function swung(arm: Manifold, plan: ReturnType<typeof planOf>, sign: number, angle: number) {
  // The hand first turned from -y down to -z about the peg, then the peg turned into the body.
  const pegInwards = arm.rotate([0, -90 * sign, 0]);
  return pegInwards.rotate([90 + angle, 0, 0]).translate([sign * (plan.body.side + plan.room), 0, plan.body.pivot]);
}

const shared = (a: Manifold, b: Manifold) => a.intersect(b).volume();

describe("the figure whose head and arms move (Discussion #3085)", () => {
  it("is four sound parts side by side on the plate, as large as its box, at every height, scale and play", () => {
    for (const brickScale of BRICK_SCALES) {
      for (const brickPlay of [-0.3, 0, 0.5]) {
        for (const brickPlates of heights) {
          const fields = { ...MOVING, brickScale, brickPlay, brickPlates };
          const name = JSON.stringify(fields);
          const whole = brickManifold(runtime, fields);
          const pieces = whole.decompose();
          expect(whole.status(), name).toBe("NoError");
          expect(pieces, name).toHaveLength(4);
          for (const piece of pieces) {
            expect(piece.volume(), name).toBeGreaterThan(0);
            expect(piece.boundingBox().min[2], name).toBeCloseTo(0, 5);
          }
          const box = whole.boundingBox();
          const size = brickNaturalSize(fields);
          [size.width, size.depth, size.height].forEach((side, axis) => expect(box.max[axis] - box.min[axis], `${name} axis ${axis}`).toBeCloseTo(side, 3));
          expect(box.min[0] + box.max[0], name).toBeCloseTo(0, 3);
          expect(box.min[1] + box.max[1], name).toBeCloseTo(0, 3);
          pieces.forEach((piece) => piece.delete());
          whole.delete();
        }
      }
    }
  }, 60_000);

  it("goes together without the parts running into each other, the arms swinging all the way round and the head turning", () => {
    for (const brickPlates of heights) {
      const { plan, body, head, arms } = parts({ ...MOVING, brickPlates });
      const name = `${brickPlates} plates`;
      const top = head.translate([0, 0, plan.body.collar + plan.room]);
      expect(top.boundingBox().max[2], `${name}, as high as the figure in one piece`).toBeCloseTo(brickPlates * 3.2, 2);
      // The bead lies against its seat: chords of two circles may cut by a trace, never more.
      const trace = 0.02;
      for (const turn of [0, 45, 90, 180]) expect(shared(body, top.rotate([0, 0, turn])), `${name}, head turned ${turn}`).toBeLessThan(trace);
      for (const [index, sign] of [-1, 1].entries()) {
        for (let angle = 0; angle < 360; angle += 30) {
          const arm = swung(arms[index], plan, sign, angle);
          expect(shared(body, arm), `${name}, arm ${sign} at ${angle}`).toBeLessThan(trace);
          expect(shared(top, arm), `${name}, arm ${sign} at ${angle}, head`).toBeLessThan(1e-6);
          // Two figures stand side by side: the arm stays over the two studs.
          const box = arm.boundingBox();
          expect(Math.max(-box.min[0], box.max[0]), name).toBeLessThan(7.9);
        }
        const hanging = swung(arms[index], plan, sign, 0).boundingBox();
        expect(hanging.min[2], `${name}, the hand hangs down`).toBeLessThan(plan.body.pivot - plan.arm.shoulder);
        expect(hanging.min[2], `${name}, over the boots`).toBeGreaterThan(plan.body.sideFrom);
      }
    }
  }, 60_000);

  it("holds the head and the arms: pulled out by half a millimetre the bead meets the throat", () => {
    const { plan, body, head, arms } = parts(MOVING);
    expect(shared(body, head.translate([0, 0, plan.body.collar + plan.room + 0.6]))).toBeGreaterThan(0.1);
    for (const [index, sign] of [-1, 1].entries()) expect(shared(body, swung(arms[index], plan, sign, 0).translate([sign * 0.6, 0, 0]))).toBeGreaterThan(0.1);
  });

  it("loosens the joints with the play as it does the stud holes", () => {
    const at = (brickPlay: number) => planOf({ ...MOVING, brickPlay });
    const widest = (brickPlay: number) => Math.max(...at(brickPlay).hole.points.slice(3).map((point) => point.r));
    expect(widest(0.2) - widest(0)).toBeCloseTo(0.1, 6);
    expect(at(0.2).peg).toEqual(at(0).peg);
    expect(at(0.2).sole.hole - at(0).sole.hole).toBeCloseTo(0.1, 6);
  });

  it("gives the head of a figure larger than normal a wider hole, and leaves the arms and the smaller figures as they are (Discussion #3251)", () => {
    const wider = (fields: BrickFields) => {
      const plan = planOf({ ...MOVING, ...fields });
      expect(plan.headHole.points.map(({ z }) => z)).toEqual(plan.hole.points.map(({ z }) => z));
      const by = plan.headHole.points.slice(1, -1).map(({ r }, index) => 2 * (r - plan.hole.points[index + 1].r));
      for (const value of by) expect(value).toBeCloseTo(by[0], 6);
      return by[0];
    };
    expect(wider({})).toBe(0);
    expect(wider({ brickScale: "mini" })).toBe(0);
    expect(wider({ brickScale: "large" })).toBeCloseTo(0.1, 6);
    expect(wider({ brickScale: "large", brickPlay: 0.2 })).toBeCloseTo(0.1, 6);
    // A free size takes the same way: none up to the normal distance between studs, and as much as large at twice that.
    expect(wider({ brickScale: "free", brickPitch: 4 })).toBe(0);
    expect(wider({ brickScale: "free", brickPitch: 8 })).toBe(0);
    expect(wider({ brickScale: "free", brickPitch: 12 })).toBeCloseTo(0.05, 6);
    expect(wider({ brickScale: "free", brickPitch: 16 })).toBeCloseTo(0.1, 6);
  });

  it("still holds the head of a larger figure, which turns without running into the body", () => {
    for (const size of [{ brickScale: "large" }, { brickScale: "free", brickPitch: 160 }] as BrickFields[]) {
      const { plan, body, head } = parts({ ...MOVING, ...size });
      const scale = brickMeasures(brickSettings({ ...MOVING, ...size })).scale;
      const top = head.translate([0, 0, plan.body.collar + plan.room]);
      for (const turn of [0, 45, 90, 180]) expect(shared(body, top.rotate([0, 0, turn])), `turned ${turn}`).toBeLessThan(0.02 * scale ** 3);
      expect(shared(body, top.translate([0, 0, 0.6 * scale]))).toBeGreaterThan(0.05 * scale ** 3);
      const throat = Math.min(...plan.headHole.points.slice(1, -1).map(({ r }) => r));
      expect(Math.max(...plan.peg.points.map(({ r }) => r)) - throat).toBeGreaterThan(0.04 * scale);
    }
  });

  it("leans out by no more than 45° but for bridges and small spots, so every part prints without supports", () => {
    for (const brickPlates of heights) {
      const mesh = brickManifold(runtime, { ...MOVING, brickPlates }).getMesh();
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
        if (length > 0 && n[2] / length < -Math.sin((47 * Math.PI) / 180) && Math.min(a[2], b[2], c[2]) > 2.1) steep += length / 2;
      }
      // The bridge between the legs with its rim, the roofs of the head's hole and of the arms' round holes, and the nose.
      expect(steep, `${brickPlates} plates`).toBeLessThan(75);
    }
  });

  it("is in the library, takes whole plates from a dragged size and changes to the figure in one piece and back", () => {
    expect(BRICK_TYPES).toContain("movingFigure");
    expect(brickEntrySettings("brick-movingFigure")).toMatchObject({ brickType: "movingFigure", brickPlates: 10 });
    expect(SHAPE_KEYWORDS["brick-movingFigure"]).toContain("figurine");
    const asset = libraryShapeAssets.find((entry) => entry.id === "brick-movingFigure")!;
    expect(asset).toMatchObject({ kind: "brick", name: "Movable figure" });
    const figure = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    const size = brickNaturalSize(MOVING);
    expect(figure).toMatchObject({ kind: "brick", brickType: "movingFigure", brickPlates: 10, ...size });
    expect(brickSizedPatch(figure, { height: size.height + 3 * 3.2 })).toMatchObject({ brickPlates: 13, width: size.width });
    expect(brickSizedPatch(figure, { width: 200, depth: 200 })).toMatchObject(size);
    const single = { ...figure, ...brickSettingsPatch(figure, { brickType: "figure" }) } as WorkplaneShape;
    expect(single).toMatchObject({ brickPlates: 10, width: 15.8, depth: 7.8, height: 32 });
    expect(brickSettingsPatch(single, { brickType: "movingFigure" })).toMatchObject(size);
    expect(brickWarnings(MOVING)).toEqual([]);
    expect(brickWarnings({ ...MOVING, brickScale: "mini" })).toEqual(["miniThin"]);
  });

  it("is saved and opened as it was", async () => {
    const made = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "brick-movingFigure")!, { x: 0, z: 0, elevation: 0 });
    const figure = { ...made, ...brickSettingsPatch(made, { brickPlates: 13, brickPlay: 0.1 }) } as WorkplaneShape;
    const restored = await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Figure", createdAt: 1, modifiedAt: 2, shapes: [figure],
      history: [editorHistoryEntry([figure], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }));
    expect(restored.shapes[0]).toMatchObject({ kind: "brick", brickType: "movingFigure", brickPlates: 13, brickPlay: 0.1, width: figure.width, depth: figure.depth, height: figure.height });
  });
});

describe("the figure in parts with the newer brick settings (Discussions #1865 and #3095)", () => {
  it("takes a fit of its own for the stud holes and leaves the joints as they are", () => {
    const plain = brickSettings(MOVING);
    const own = brickSettings({ ...MOVING, brickPlayUnder: 0.3 });
    expect(brickHasGrip(plain)).toBe(true);
    expect(brickFitOf(own)).toEqual({ play: own.brickPlay, under: 0.3 });
    const [before, after] = [planOf(MOVING), planOf({ ...MOVING, brickPlayUnder: 0.3 })];
    expect(after.sole.hole).toBeGreaterThan(before.sole.hole);
    expect(after.hole).toEqual(before.hole);
  });

  it("is four sound parts at a free size too", () => {
    for (const brickPitch of [4, 20, 160]) {
      const fields: BrickFields = { ...MOVING, brickScale: "free", brickPitch };
      const whole = brickManifold(runtime, fields);
      const box = whole.boundingBox();
      const size = brickNaturalSize(brickSettings(fields));
      expect(whole.decompose()).toHaveLength(4);
      expect(box.max[0] - box.min[0]).toBeCloseTo(size.width, 1);
      expect(box.max[2] - box.min[2]).toBeCloseTo(size.height, 1);
    }
  });
});
