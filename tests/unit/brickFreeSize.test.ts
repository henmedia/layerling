import { describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, selectionWorldYBounds, type TransformDragState } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { BRICK_PITCH_LIMITS, BRICK_TYPES, brickEntrySettings, brickFitTestScale, brickMeasures, brickNaturalSize, brickSettings, brickWarnings } from "@/lib/brick";
import { brickCreatePatch, brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickFromSize, brickSizedPatch } from "@/lib/brickResize";
import { brickManifold } from "@/lib/brickGeometry";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { horizontalPlacementWorkplane, normalizePlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A brick of the free scale keeps its studs when it is resized and becomes larger as a whole (Discussion #3095).
function made(id: string, fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0, ...fields } as WorkplaneShape);
}

const free = (id = "brick", fields: Partial<WorkplaneShape> = {}) => {
  const shape = made(id, fields);
  return canonicalizeShape({ ...shape, ...brickSettingsPatch(shape, { brickScale: "free" }) } as WorkplaneShape);
};

function dragState(shapes: WorkplaneShape[], handleKey: string) {
  // On the workplane, as the editor asks for it: a body lying on its side then has the frame of its footprint.
  const frame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), horizontalPlacementWorkplane())!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shapes[0],
    items: shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() })),
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return { transform, start };
}

function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3, step = 0) {
  const { transform, start } = dragState([shape], handleKey);
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, false, false, step, 1000, [], false, horizontalPlacementWorkplane()) } as WorkplaneShape);
}

/** The box is the part's own, and it has the studs and plates it had. */
function sameStuds(shape: WorkplaneShape, before: WorkplaneShape) {
  const own = brickNaturalSize(shape);
  expect(shapeWidth(shape)).toBeCloseTo(own.width, 6);
  expect(shapeDepth(shape)).toBeCloseTo(own.depth, 6);
  expect(shape.height).toBeCloseTo(own.height, 6);
  for (const key of ["brickLength", "brickWidth", "brickPlates"] as const) expect(brickSettings(shape)[key]).toBe(brickSettings(before)[key]);
}

describe("a building brick of a free size", () => {
  it("changes nothing when the free scale is chosen, whatever the scale before", () => {
    for (const [brickScale, pitch] of [["normal", 8], ["large", 16], ["mini", 4]] as const) {
      const before = made("brick", brickNaturalSize({ brickScale }) as Partial<WorkplaneShape>);
      const shape = { ...before, brickScale };
      const after = { ...shape, ...brickSettingsPatch(shape, { brickScale: "free" }) } as WorkplaneShape;
      expect(after.brickPitch).toBe(pitch);
      expect(brickNaturalSize(after)).toEqual(brickNaturalSize(shape));
      sameStuds(after, before);
    }
  });

  it("drops the distance between studs when a fixed scale is chosen again", () => {
    const giant = brickSettingsPatch(free(), { brickPitch: 40 });
    expect(giant.width).toBeCloseTo(31.8 * 5, 6);
    const back = canonicalizeShape({ ...free(), ...giant, ...brickSettingsPatch({ ...free(), ...giant } as WorkplaneShape, { brickScale: "normal" }) } as WorkplaneShape);
    expect(back.brickPitch).toBeUndefined();
    expect(shapeWidth(back)).toBeCloseTo(31.8, 6);
    // A brick saved before has none and gets none.
    expect("brickPitch" in brickSettings({ brickLength: 4 })).toBe(false);
  });

  it("takes a side asked for exactly, for every type and also with a fit", () => {
    for (const brickType of BRICK_TYPES) {
      for (const brickPlay of [0, 0.5, -0.3]) {
        const fields = { brickType, brickPlay, brickScale: "free" as const, brickPitch: 8, brickLength: 3, brickWidth: 3 };
        const own = brickNaturalSize(fields);
        for (const axis of ["width", "depth", "height"] as const) {
          const sized = { ...fields, ...brickFromSize(fields, { [axis]: own[axis] * 3.7 }) };
          expect(brickNaturalSize(sized)[axis], `${brickType} ${brickPlay} ${axis}`).toBeCloseTo(own[axis] * 3.7, 2);
        }
      }
    }
  });

  it("stays within its limits", () => {
    const shape = free();
    expect(brickFromSize(shape, { width: 0.1 }).brickPitch).toBe(BRICK_PITCH_LIMITS.min);
    expect(brickFromSize(shape, { width: 1e6 }).brickPitch).toBe(BRICK_PITCH_LIMITS.max);
    expect(brickFromSize(shape, { width: 0, height: Number.NaN }).brickPitch).toBe(8);
    expect(brickSettings({ brickScale: "free", brickPitch: Number.NaN }).brickPitch).toBe(8);
    expect(brickSettings({ brickScale: "free", brickPitch: 160 }).brickPitch).toBe(160);
  });

  it("grows as a whole from side, corner and height, and the side not dragged stays", () => {
    const shape = free();
    const left = shape.x - shapeWidth(shape) / 2;
    const back = shape.z - shapeDepth(shape) / 2;
    const side = pull(shape, "right", new THREE.Vector3(68.2, 0, 0));
    sameStuds(side, shape);
    expect(shapeWidth(side)).toBeCloseTo(100, 2);
    expect(side.x - shapeWidth(side) / 2).toBeCloseTo(left, 3);
    expect(side.elevation ?? 0).toBeCloseTo(0, 3);
    for (const by of [-10, -3, 5, 40]) {
      const corner = pull(shape, "near-right", new THREE.Vector3(by, 0, by / 3), 0.5);
      sameStuds(corner, shape);
      expect(corner.x - shapeWidth(corner) / 2).toBeCloseTo(left, 3);
      expect(corner.z - shapeDepth(corner) / 2).toBeCloseTo(back, 3);
      expect(corner.elevation ?? 0).toBeCloseTo(0, 3);
    }
    const frame = selectionFrameForShapes([shape], [shape.id])!;
    const high = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, 90, false) } as WorkplaneShape);
    sameStuds(high, shape);
    expect(high.height).toBeCloseTo(90, 2);
    expect(high.elevation ?? 0).toBeCloseTo(0, 3);
    // With Keep proportions the height arrow takes another way, and scales it once as well.
    const [{ patch }] = resizeKeepingProportionsFromHeight(dragState([shape], "right").transform.items, frame, 90, false, 1000, 1000)!;
    const kept = canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
    sameStuds(kept, shape);
    expect(kept.height).toBeCloseTo(90, 2);
    expect(kept.elevation ?? 0).toBeCloseTo(0, 3);
  });

  it("stays on the plate when it lies on its side or is pulled with another body", () => {
    const bottom = (shape: WorkplaneShape) => selectionWorldYBounds(selectionFrameForShapes([shape], [shape.id])!).min;
    for (const turn of [{ rotationX: 90 }, { rotationZ: 90 }, { rotationX: 180 }]) {
      const lying = canonicalizeShape({ ...free(), ...turn } as WorkplaneShape);
      for (const by of [-6, 30]) {
        const pulled = pull(lying, "right", new THREE.Vector3(by, 0, 0));
        sameStuds(pulled, lying);
        expect(bottom(pulled), JSON.stringify(turn)).toBeCloseTo(bottom(lying), 2);
      }
    }
    // Tilted, the face it stands on by itself stays, as for a box with Keep proportions.
    const tilted = canonicalizeShape({ ...free(), rotationX: 30, rotation: 20 } as WorkplaneShape);
    const foot = (shape: WorkplaneShape) => {
      const frame = selectionFrameForShapes([shape], [shape.id])!;
      return frame.center.dot(frame.yAxis) + frame.min.y;
    };
    for (const by of [-6, 30]) {
      const pulled = pull(tilted, "right", new THREE.Vector3(by, 0, 0));
      sameStuds(pulled, tilted);
      expect(foot(pulled)).toBeCloseTo(foot(tilted), 2);
    }

    const box = made("box", { x: 60 });
    const { transform, start } = dragState([free(), box], "right");
    const patches = resizeSelectionFromHandle(transform, start.clone().add(new THREE.Vector3(50, 0, 0)), "right", false, false, 0, 1000);
    const brick = canonicalizeShape({ ...free(), ...patches.find(({ id }) => id === "brick")!.patch } as WorkplaneShape);
    sameStuds(brick, free());
    expect(brick.brickPitch).toBeGreaterThan(8);
    expect(brick.elevation ?? 0).toBeCloseTo(0, 3);
  });

  it("stays on its face and its side when it is tilted or stands on a wall, as a box with Keep proportions does", () => {
    const wall = normalizePlacementWorkplane({ origin: { x: 0, y: 40, z: 0 }, normal: { x: 0, y: 0, z: 1 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: -1, z: 0 } });
    const cases: [string, Partial<WorkplaneShape>, PlacementWorkplane][] = [
      ["tilted", { rotationX: 30, rotation: 20 }, horizontalPlacementWorkplane()],
      ["wall", { rotationX: 90 }, wall],
    ];
    const size = free();
    for (const [name, turn, plane] of cases) for (const alt of [false, true]) for (const handle of ["right", "near", "right-near"]) for (const by of [-3, 30]) {
      const drift = (start: WorkplaneShape, keep: boolean) => {
        const frame = selectionFrameForShapes([start], [start.id], plane)!;
        const signs = resizeSignsForHandle(handle);
        const from = frame.center.clone().addScaledVector(frame.xAxis, (signs.x * frame.width) / 2).addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
        const transform = { startShape: start, items: [], selectionFrame: frame, scaleStartPoint: from, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs) } as unknown as TransformDragState;
        const to = from.clone().addScaledVector(frame.xAxis, signs.x * by).addScaledVector(frame.zAxis, signs.z * by);
        const pulled = canonicalizeShape({ ...start, ...resizeShapeFromFrameHandle(transform, to, handle, keep, alt, 0, 1000, [], keep, plane) } as WorkplaneShape);
        const after = selectionFrameForShapes([pulled], [pulled.id], plane)!;
        // The point that has to stay: the middle with Alt, else the side across from the handle, on the face it stands on.
        const held = (of: typeof frame) => alt ? of.center.clone() : of.center.clone()
          .addScaledVector(frame.xAxis, (-signs.x * of.width) / 2).addScaledVector(frame.zAxis, (-signs.z * of.depth) / 2).addScaledVector(frame.yAxis, of.min.y);
        expect(shapeWidth(pulled), `${name} ${handle}`).not.toBeCloseTo(shapeWidth(start), 1);
        return held(after).distanceTo(held(frame));
      };
      const label = `${name} ${handle} ${by} alt=${alt}`;
      const box = canonicalizeShape({ ...made("box"), width: shapeWidth(size), depth: shapeDepth(size), height: size.height, ...turn } as WorkplaneShape);
      expect(drift(box, true), `box ${label}`).toBeLessThan(0.01);
      expect(drift(canonicalizeShape({ ...size, ...turn } as WorkplaneShape), false), `brick ${label}`).toBeLessThan(0.01);
    }
  });

  it("is made and changed through MCP", () => {
    const brick = made("brick");
    // The distance on its own means the free scale; the free scale on its own keeps the size.
    expect(brickUpdatePatch(brick, { brickPitch: 40 })).toMatchObject({ brickScale: "free", brickPitch: 40, brickLength: 4 });
    expect(brickUpdatePatch(brick, { brickScale: "free" })).toMatchObject({ brickScale: "free", brickPitch: 8 });
    // A size in the same call wins, and the studs stay.
    const sized = brickUpdatePatch(brick, { brickScale: "free", width: 100 });
    expect(sized).toMatchObject({ brickLength: 4, brickWidth: 2, brickPlates: 3 });
    expect(sized.width).toBeCloseTo(100, 2);
    expect(brickUpdatePatch(brick, { brickScale: "large", brickPitch: 40 })).toMatchObject({ brickScale: "large", brickPitch: undefined });
    expect(brickEntrySettings("brick", { brickPitch: 20 })).toMatchObject({ brickScale: "free", brickPitch: 20 });
    expect(brickCreatePatch({ ...brick, brickScale: "free" }, { height: 100 })).toMatchObject({ brickLength: 4, brickScale: "free" });
  });

  it("is saved and opened again", async () => {
    const giant = canonicalizeShape({ ...free(), ...brickSizedPatch(free(), { width: 100 }) } as WorkplaneShape);
    expect(giant.brickPitch).toBeCloseTo(25.157, 2);
    const pack = (shape: WorkplaneShape) => exportLylProject({
      projectId: "p", projectName: "Giant brick", createdAt: 1, modifiedAt: 2, shapes: [shape],
      history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const opened = await importLylProject(await pack(giant));
    expect(opened.shapes[0]).toMatchObject({ brickScale: "free", brickPitch: giant.brickPitch, brickLength: 4 });
    expect(workplaneShapesEqual(giant, { ...giant, brickPitch: 30 })).toBe(false);
  });

  it("is one closed body that fills its box, small and giant", async () => {
    const runtime = (await manifoldModule()) as unknown as Parameters<typeof rememberManifoldRuntime>[0];
    (runtime as unknown as { setup: () => void }).setup();
    rememberManifoldRuntime(runtime);
    for (const brickType of BRICK_TYPES.filter((type) => !["studHoles", "undersideHole", "looseStuds"].includes(type))) {
      for (const brickPitch of [4, 25.1572, 160]) {
        const settings = brickSettings({ brickType, brickScale: "free", brickPitch, brickLength: 3, brickWidth: 2 });
        const body = brickManifold(runtime as never, settings);
        expect(body.status(), brickType).toBe("NoError");
        // The figure that moves is a body, a head and two arms.
        expect(body.decompose().length, `${brickType} ${brickPitch}`).toBe(brickType === "movingFigure" ? 4 : 1);
        const { min, max } = body.boundingBox();
        const size = brickNaturalSize(settings);
        const sides = [0, 1, 2].map((axis) => max[axis] - min[axis]).sort((a, b) => a - b);
        [size.width, size.depth, size.height].sort((a, b) => a - b).forEach((side, index) => expect(sides[index], `${brickType} ${brickPitch}`).toBeCloseTo(side, 2));
      }
    }
  }, 30_000);

  it("warns of thin walls by their thickness and tests the fit at the normal scale", () => {
    expect(brickWarnings({ brickScale: "free", brickPitch: 4 })).toEqual(["freeThin"]);
    expect(brickWarnings({ brickScale: "free", brickPitch: 8 })).toEqual([]);
    expect(brickMeasures({ brickScale: "free", brickPitch: 4, brickPlay: 0 })).toEqual(brickMeasures({ brickScale: "mini", brickPlay: 0 }));
    expect(brickFitTestScale("free")).toBe("normal");
    expect(brickFitTestScale("large")).toBe("large");
  });
});
