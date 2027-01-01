import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { keptPartsGroup } from "@/lib/groupKeepParts";
import { groupNeedsThreadRecut, threadRecutGroup, threadRecutParts } from "@/lib/groupThreadRecut";
import { threadWallBounds } from "@/lib/threadGeometry";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const LIMIT = 250_000;

function cyl(id: string, diameter: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "cylinder", color: "#3f8fd2",
    x: 0, z: 0, elevation: 0, rotation: 0,
    width: diameter, depth: diameter, height, size: diameter,
    ...extra,
  } as WorkplaneShape;
}

function threadPart(id: string, diameter: number, pitch: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "thread", color: "#999999",
    x: 0, z: 0, elevation: 0, rotation: 0,
    width: diameter, depth: diameter, height, size: diameter,
    threadRole: "rod", threadDiameter: diameter, threadPitch: pitch, threadQuality: 36,
    ...extra,
  } as WorkplaneShape;
}

/**
 * Checks on the cut mesh itself that vertices in the middle axial band lie between the thread's
 * root and crest radii — proving the thread turns are physically cut into / raised on the body,
 * not swallowed into a smooth bore or smooth cylinder.
 */
function midBandRadiiInRange(shape: WorkplaneShape, minR: number, maxR: number, axis: "y" | "z" = "y"): number[] {
  const pos = shape.importedMesh!.positions;
  const radii: number[] = [];
  const halfH = (axis === "y" ? shape.height : shapeDepth(shape)) / 2;
  const lo = axis === "y" ? shape.height * 0.3 : -halfH * 0.4;
  const hi = axis === "y" ? shape.height * 0.7 : halfH * 0.4;
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    const along = axis === "y" ? y : z;
    if (along < lo || along > hi) continue;
    const r = axis === "y" ? Math.hypot(x, z) : Math.hypot(x, y - shape.height / 2);
    if (r >= minR && r <= maxR) radii.push(r);
  }
  return radii;
}

const build = (parts: WorkplaneShape[]) => buildGroupedShapeFromSelection(parts, LIMIT);

describe("kernel: thread on the wall of a round body grows with resized group (#3213)", () => {
  it("inside thread (102 -> 112 and multi-step 102 -> 104 -> 107 -> 112) stays cut into the bore", async () => {
    const made = (await build([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadPart("thread", 97, 4, 25, { hole: true }),
    ])).group!;
    expect(made.importedMesh).toBeTruthy();

    let current = made;
    for (const next of [104, 107, 112]) {
      const stretched: WorkplaneShape = { ...current, width: next, depth: next, size: next };
      expect(groupNeedsThreadRecut(stretched)).toBe(true);
      current = (await threadRecutGroup(stretched, build))!;
      expect(groupNeedsThreadRecut(current)).toBe(false);
    }
    expect(shapeWidth(current)).toBeCloseTo(112, 2);

    const thread = restoreGroupedChildren(current).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(97 * (112 / 102), 3);
    // Bore radius is 94 * (112/102) / 2 = 51.608; thread crest is ~53.255.
    // Vertices strictly outside the smooth bore (> 51.8) up to the crest prove the thread grooves are cut in.
    const grooveVerts = midBandRadiiInRange(current, 51.8, bounds.major + 0.15);
    expect(grooveVerts.length).toBeGreaterThan(40);
    expect(Math.max(...grooveVerts)).toBeGreaterThan(bounds.major - 0.25);
  });

  it("thread cut straight into a thin ring (ellipse 101, thread 97.5) is still there and wider after 101 -> 104", async () => {
    const made = (await build([
      cyl("collar", 101, 25, { kind: "ellipse" }),
      threadPart("thread", 97.5, 6, 40, { hole: true, elevation: -7 }),
    ])).group!;
    const factor = 104 / shapeWidth(made);
    const grown = (await threadRecutGroup({ ...made, width: 104, depth: 104, size: 104 }, build))!;
    const thread = grown.groupedShapes!.find((part) => part.kind === "thread")!;
    expect(thread.threadDiameter).toBeCloseTo(97.5 * factor, 2);
    expect(thread.threadPitch).toBe(6);
    const { major, minor } = threadWallBounds(thread);
    const radii = midBandRadiiInRange(grown, 40, 51);
    expect(Math.max(...radii)).toBeCloseTo(major, 1);
    expect(Math.min(...radii)).toBeGreaterThan(minor - 0.3);
    expect(Math.min(...radii)).toBeLessThan(minor + 0.1);
  });

  it("outside thread (cylinder 90, bore 80, thread 97 -> 106.7) stays raised and group is 106.7 wide", async () => {
    const made = (await build([
      cyl("body", 90, 25),
      cyl("bore", 80, 25, { hole: true }),
      threadPart("thread", 97, 4, 25),
    ])).group!;
    const stretched: WorkplaneShape = { ...made, width: 106.7, depth: 106.7, size: 106.7 };
    const recut = (await threadRecutGroup(stretched, build))!;
    expect(groupNeedsThreadRecut(recut)).toBe(false);
    expect(shapeWidth(recut)).toBeCloseTo(106.7, 2);
    expect(shapeDepth(recut)).toBeCloseTo(106.7, 2);

    const thread = restoreGroupedChildren(recut).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(106.7, 3);
    // Cylinder grew to 99 (r = 49.5); thread root is ~51.18, crest ~53.35.
    const teethVerts = midBandRadiiInRange(recut, bounds.minor - 0.15, bounds.major + 0.15);
    expect(teethVerts.length).toBeGreaterThan(40);
    expect(Math.max(...teethVerts)).toBeGreaterThan(bounds.major - 0.25);
    expect(Math.min(...teethVerts)).toBeLessThan(bounds.minor + 0.25);
  });

  it("keepParts (102 -> 112) cuts the thread into the grown 104 mm bore", async () => {
    const made = {
      ...(await build([
        cyl("body", 102, 25),
        cyl("bore", 94, 25, { hole: true }),
        threadPart("thread", 97, 4, 25, { hole: true }),
      ])).group!,
      groupResize: "keepParts" as const,
    };
    const resized: WorkplaneShape = { ...made, width: 112, depth: 112, size: 112 };
    const rebuilt = await keptPartsGroup(resized, async (_orig, parts) => {
      const res = await build(parts);
      return res.group ? { group: res.group, mergeWarning: "" } : { group: null, failure: "failed" };
    });
    expect(rebuilt.group).toBeTruthy();
    const group = rebuilt.group!;
    expect(groupNeedsThreadRecut(group)).toBe(false);
    const thread = restoreGroupedChildren(group).find((p) => p.kind === "thread")!;
    const bounds = threadWallBounds(thread);
    expect(bounds.diameter).toBeCloseTo(107, 3);
    // Bore grew to 104 (r = 52); thread crest is 53.5.
    const grooveVerts = midBandRadiiInRange(group, 52.2, bounds.major + 0.15);
    expect(grooveVerts.length).toBeGreaterThan(40);
    expect(Math.max(...grooveVerts)).toBeGreaterThan(bounds.major - 0.25);
  });

  function box(id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id, name: id, kind: "box", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width, depth, height, size: Math.max(width, depth),
      ...extra,
    } as WorkplaneShape;
  }

  /** Strips groupedShapes so a cut solid acts as a standalone imported/hollowed/sketch mesh. */
  function asStandaloneMesh(id: string, built: WorkplaneShape, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      ...built,
      id, name: id,
      groupedShapes: undefined,
      groupedBaseWidth: undefined,
      groupedBaseDepth: undefined,
      groupedBaseHeight: undefined,
      ...extra,
    };
  }

  function boxAsImportedMesh(id: string, width: number, depth: number, height: number): WorkplaneShape {
    const raw = meshForShape(box(id, width, depth, height));
    const positions: number[] = [];
    for (const [a, b, c] of raw.faces) {
      positions.push(...raw.vertices[a], ...raw.vertices[b], ...raw.vertices[c]);
    }
    return {
      id, name: id, kind: "mesh", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width, depth, height, size: Math.max(width, depth),
      importedMesh: { positions, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: raw.faces.length },
    } as WorkplaneShape;
  }

  it("hollowed jar (importedMesh + cadBrep, open top, floor 4 mm) keeps thread through and partial when resized 102 -> 112", async () => {
    // Hollowed cylinder 102 x 25 with 4 mm wall and 4 mm floor (inner bore 94 from elevation 4)
    const hollowBuilt = (await build([
      cyl("outer", 102, 25),
      cyl("cavity", 94, 23, { elevation: 4, hole: true }),
    ])).group!;
    const hollowed = asStandaloneMesh("hollow-jar", hollowBuilt, { cadBrep: "stub-brep" });

    for (const [label, elev] of [["through", -0.5], ["partial", 5]] as const) {
      const th = threadPart(`th-${label}`, 97, 4, 26, { elevation: elev, hole: true });
      const grouped = (await build([hollowed, th])).group!;
      const stretched: WorkplaneShape = { ...grouped, width: 112, depth: 112, size: 112 };
      expect(groupNeedsThreadRecut(stretched)).toBe(true);
      const recut = await threadRecutGroup(stretched, build);
      expect(recut, label).not.toBeNull();
      expect(groupNeedsThreadRecut(recut!)).toBe(false);
      const childThread = restoreGroupedChildren(recut!).find((p) => p.kind === "thread")!;
      const bounds = threadWallBounds(childThread);
      expect(bounds.diameter).toBeCloseTo(97 * (112 / 102), 2);
      // Cut body itself must have thread groove vertices between the grown 51.61 bore and ~53.26 crest
      const grooveVerts = midBandRadiiInRange(recut!, 51.8, bounds.major + 0.15);
      expect(grooveVerts.length, label).toBeGreaterThan(40);
      expect(Math.max(...grooveVerts), label).toBeGreaterThan(bounds.major - 0.25);
    }
  });

  it("nested group (cylinder + bore grouped first, thread in outer group) recuts cleanly for both partial and through (Finding 2)", async () => {
    for (const [label, boreElev, threadElev] of [["partial", 3, 5], ["through", -1, -0.5]] as const) {
      const innerJar = (await build([
        cyl("c", 102, 25),
        cyl("b", 94, 27, { elevation: boreElev, hole: true }),
      ])).group!;
      const th = threadPart(`th-${label}`, 97, 4, 26, { elevation: threadElev, hole: true });
      const outer = (await build([innerJar, th])).group!;
      const stretched: WorkplaneShape = { ...outer, width: 112, depth: 112, size: 112 };
      const recut = await threadRecutGroup(stretched, build);
      expect(recut, label).not.toBeNull();
      expect(groupNeedsThreadRecut(recut!)).toBe(false);
      // Body and groupedShapes must agree on the resized thread diameter (~106.51)
      const childThread = recut!.groupedShapes!.find((p) => p.kind === "thread")!;
      const bounds = threadWallBounds(childThread);
      expect(bounds.diameter).toBeCloseTo(97 * (112 / 102), 2);
      const grooveVerts = midBandRadiiInRange(recut!, 51.8, bounds.major + 0.15);
      expect(grooveVerts.length, label).toBeGreaterThan(40);
      expect(Math.max(...grooveVerts), label).toBeGreaterThan(bounds.major - 0.25);
    }
  });

  it("imported round mesh, revolved/extruded sketch body, and chamfered cylinder all grow the thread on the cut body", async () => {
    // Standalone imported round mesh (outer 90, inner 80) + outer thread 97 -> 106.7
    const importedBody = asStandaloneMesh("imported-round", (await build([
      cyl("c", 90, 25),
      cyl("b", 80, 27, { elevation: -1, hole: true }),
    ])).group!);
    const gImported = (await build([importedBody, threadPart("t1", 97, 4, 25)])).group!;
    const rImported = (await threadRecutGroup({ ...gImported, width: 106.7, depth: 106.7, size: 106.7 }, build))!;
    const bImported = threadWallBounds(restoreGroupedChildren(rImported).find((p) => p.kind === "thread")!);
    expect(bImported.diameter).toBeCloseTo(106.7, 2);
    expect(midBandRadiiInRange(rImported, bImported.minor - 0.15, bImported.major + 0.15).length).toBeGreaterThan(40);

    // Revolved/extruded round sketch body (mesh with sketchOperation) + inside thread 97 -> 112
    const sketchBody = asStandaloneMesh("sketch-revolve", (await build([
      cyl("c", 102, 25),
      cyl("b", 94, 27, { elevation: -1, hole: true }),
    ])).group!, { sketchOperation: "revolve" });
    const gSketch = (await build([sketchBody, threadPart("t2", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const rSketch = (await threadRecutGroup({ ...gSketch, width: 112, depth: 112, size: 112 }, build))!;
    const bSketch = threadWallBounds(restoreGroupedChildren(rSketch).find((p) => p.kind === "thread")!);
    expect(bSketch.diameter).toBeCloseTo(97 * (112 / 102), 2);
    expect(midBandRadiiInRange(rSketch, 51.8, bSketch.major + 0.15).length).toBeGreaterThan(40);

    // Chamfered/rounded edge cylinder (cylinder with conical top bevel, baked as mesh with cadBrep) + inside thread
    const chamferedBody = asStandaloneMesh("chamfered-jar", (await build([
      cyl("c", 102, 25),
      cyl("b", 94, 27, { elevation: -1, hole: true }),
      // Small top chamfer cut on the outer rim
      { ...cyl("bevel", 104, 3, { elevation: 23, hole: true }), kind: "cone", baseRadius: 52, topRadius: 50 } as WorkplaneShape,
    ])).group!, { cadBrep: "stub-chamfer-brep" });
    const gChamfer = (await build([chamferedBody, threadPart("t3", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const rChamfer = (await threadRecutGroup({ ...gChamfer, width: 112, depth: 112, size: 112 }, build))!;
    const bChamfer = threadWallBounds(restoreGroupedChildren(rChamfer).find((p) => p.kind === "thread")!);
    expect(bChamfer.diameter).toBeCloseTo(97 * (112 / 102), 2);
    expect(midBandRadiiInRange(rChamfer, 51.8, bChamfer.major + 0.15).length).toBeGreaterThan(40);
  });

  it("negative cases keep thread diameter unchanged on the cut body", async () => {
    // 1. M6 in a plain plate
    const plate = box("plate", 50, 50, 10);
    const m6 = threadPart("m6", 6, 1, 12, { elevation: -1, hole: true });
    const gPlate = (await build([plate, m6])).group!;
    const rPlate = (await threadRecutGroup({ ...gPlate, width: 100, depth: 100, size: 100 }, build))!;
    const tPlate = restoreGroupedChildren(rPlate).find((p) => p.kind === "thread")!;
    expect(threadWallBounds(tPlate).diameter).toBeCloseTo(6, 2);
    // Cut body has M6 vertices around radius 2.4..3.1, NOT 5..6
    expect(midBandRadiiInRange(rPlate, 2.3, 3.1).length).toBeGreaterThan(20);
    expect(midBandRadiiInRange(rPlate, 4.5, 6.5).length).toBe(0);

    // 2. M6 in a plate that is itself a group (including a nested group with its own M6 thread!)
    const innerPlateWithThread = (await build([
      box("p2", 50, 50, 10),
      threadPart("inner-m6", 6, 1, 12, { elevation: -1, hole: true }),
    ])).group!;
    const gNestedPlate = (await build([
      innerPlateWithThread,
      threadPart("outer-m6", 6, 1, 12, { x: 0, z: 0, elevation: -1, hole: true }),
    ])).group;
    // Even if innerPlateWithThread already has an M6 thread at (0,0), its own thread turns must NOT pass for a round wall
    const syntheticOuter: WorkplaneShape = gNestedPlate
      ? { ...gNestedPlate, width: 100, depth: 100, size: 100 }
      : {
          id: "syn", name: "syn", kind: "mesh", color: "#3f8fd2",
          x: 0, z: 0, elevation: 0, rotation: 0,
          width: 100, depth: 100, height: 10, size: 100,
          groupedBaseWidth: 50, groupedBaseDepth: 50, groupedBaseHeight: 10,
          groupedShapes: [innerPlateWithThread, threadPart("outer-m6", 6, 1, 12, { elevation: -1, hole: true })],
        } as WorkplaneShape;
    const nestedParts = threadRecutParts(syntheticOuter);
    const outerM6 = nestedParts.find((p) => p.kind === "thread")!;
    expect(threadWallBounds(outerM6).diameter).toBeCloseTo(6, 2);

    // 3. M6 in a plate that is an imported mesh
    const meshPlate = boxAsImportedMesh("mesh-plate", 50, 50, 10);
    const gMeshPlate = (await build([meshPlate, threadPart("m6-mesh", 6, 1, 12, { elevation: -1, hole: true })])).group!;
    const rMeshPlate = (await threadRecutGroup({ ...gMeshPlate, width: 100, depth: 100, size: 100 }, build))!;
    expect(threadWallBounds(restoreGroupedChildren(rMeshPlate).find((p) => p.kind === "thread")!).diameter).toBeCloseTo(6, 2);
    expect(midBandRadiiInRange(rMeshPlate, 2.3, 3.1).length).toBeGreaterThan(20);

    // 4. Square bore (94x94 square hole in 106x106 box) + thread 97 -> must NOT grow
    const squareBoreBody = asStandaloneMesh("sq-bore", (await build([
      box("sq-outer", 106, 106, 25),
      box("sq-hole", 94, 94, 27, { elevation: -1, hole: true }),
    ])).group!);
    const gSq = (await build([squareBoreBody, threadPart("t-sq", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const sqParts = threadRecutParts({ ...gSq, width: 116, depth: 116, size: 116 });
    expect(threadWallBounds(sqParts.find((p) => p.kind === "thread")!).diameter).toBeCloseTo(97, 2);

    // 5. Off-axis round bore (94 mm bore shifted 1.5 mm in X) + thread 97 at origin -> must NOT grow. The body is thick:
    //    in a thin one the thread sits in a ring coaxial with it and grows with that ring, wherever the bore lies.
    const offAxisBody = asStandaloneMesh("off-axis", (await build([
      cyl("oa-outer", 130, 25),
      cyl("oa-bore", 94, 27, { x: 1.5, elevation: -1, hole: true }),
    ])).group!);
    const gOff = (await build([offAxisBody, threadPart("t-oa", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const offParts = threadRecutParts({ ...gOff, width: 142, depth: 142, size: 142 });
    expect(threadWallBounds(offParts.find((p) => p.kind === "thread")!).diameter).toBeCloseTo(97, 2);

    const thinBody = asStandaloneMesh("off-axis-thin", (await build([
      cyl("oat-outer", 110, 25),
      cyl("oat-bore", 94, 27, { x: 1.5, elevation: -1, hole: true }),
    ])).group!);
    const gThin = (await build([thinBody, threadPart("t-oat", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const thinParts = threadRecutParts({ ...gThin, width: 120, depth: 120, size: 120 });
    expect(threadWallBounds(thinParts.find((p) => p.kind === "thread")!).diameter).toBeCloseTo(97 * (120 / shapeWidth(gThin)), 2);

    // 6. Oval resize of hollowed jar (102x102 -> 120x102) -> must NOT grow
    const hollowOval = asStandaloneMesh("hollow-oval", (await build([
      cyl("ho-outer", 102, 25),
      cyl("ho-cavity", 94, 23, { elevation: 4, hole: true }),
    ])).group!);
    const gOval = (await build([hollowOval, threadPart("t-oval", 97, 4, 26, { elevation: -0.5, hole: true })])).group!;
    const ovalParts = threadRecutParts({ ...gOval, width: 120, depth: 102, size: 120 });
    expect(threadWallBounds(ovalParts.find((p) => p.kind === "thread")!).diameter).toBeCloseTo(97, 2);
  });
});
