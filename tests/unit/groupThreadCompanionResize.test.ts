import { describe, expect, it } from "vitest";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { keptPartsForResize, keptPartsGroup, placeKeptPartsGroup, type KeptPartsRebuild } from "@/lib/groupKeepParts";
import { groupNeedsThreadRecut, placeRecutGroup, threadRecutGroup, threadRecutParts } from "@/lib/groupThreadRecut";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { createThreadGeometry, threadSettings, threadStandardSize, threadWithDiameter } from "@/lib/threadGeometry";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function cyl(id: string, diameter: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "cylinder",
    color: "#3f8fd2",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: diameter,
    depth: diameter,
    height,
    size: diameter,
    ...extra,
  } as WorkplaneShape;
}

function threadShape(id: string, diameter: number, pitch: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const role = extra.threadRole ?? "rod";
  const clearance = extra.threadClearance ?? (role === "bore" || role === "nut" ? 0.4 : 0);
  const raw = {
    id,
    name: id,
    kind: "thread",
    color: "#999999",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    height,
    threadRole: role,
    threadDiameter: diameter,
    threadPitch: pitch,
    ...(role === "bore" || role === "nut" ? { threadClearance: clearance } : {}),
    ...extra,
  } as WorkplaneShape;
  return canonicalizeShape(raw);
}

function makeGroup(parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const bounds = localGroupBounds(parts);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const depth = bounds.maxZ - bounds.minZ;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const localParts = parts.map((part) => ({
    ...part,
    x: part.x - cx,
    z: part.z - cz,
    elevation: (part.elevation ?? 0) - bounds.minY,
  }));
  return {
    id: extra.id ?? "group-1",
    name: extra.name ?? "Group",
    kind: "group",
    color: "#3f8fd2",
    x: cx,
    z: cz,
    elevation: bounds.minY,
    rotation: 0,
    width,
    depth,
    height,
    size: resizedShapeSize(width, depth),
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: localParts,
    ...extra,
  } as WorkplaneShape;
}

const mockBuild = async (parts: WorkplaneShape[]) => ({ group: makeGroup(parts) });
const mockKeepRebuild: KeptPartsRebuild = async (original, parts) => ({
  group: { ...makeGroup(parts), id: original.id, groupResize: original.groupResize },
  mergeWarning: "",
});

describe("thread on the wall of a round body grows with resized group (#3213)", () => {
  it("grows an inside hole thread when the canister group is resized uniformly", async () => {
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ]);
    const resized: WorkplaneShape = { ...canister, width: 112, depth: 112, size: 112 };
    expect(groupNeedsThreadRecut(resized)).toBe(true);

    const recut = (await threadRecutGroup(resized, mockBuild))!;
    expect(recut).toBeTruthy();
    expect(groupNeedsThreadRecut(recut)).toBe(false);
    expect(shapeWidth(recut)).toBeCloseTo(112, 4);

    const ungrouped = restoreGroupedChildren(recut);
    const thread = ungrouped.find((p) => p.kind === "thread")!;
    const bore = ungrouped.find((p) => p.hole && p.kind === "cylinder")!;
    expect(shapeWidth(bore)).toBeCloseTo(94 * (112 / 102), 4);
    expect(thread.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);
    expect(thread.threadPitch).toBe(4);
  });

  it("grows an outside solid thread and keeps the group at the requested 106.7 mm width", async () => {
    const canister = makeGroup([
      cyl("body", 90, 25),
      cyl("bore", 80, 25, { hole: true }),
      threadShape("thread", 97, 4, 25),
    ]);
    expect(shapeWidth(canister)).toBeCloseTo(97, 4);
    const resized: WorkplaneShape = { ...canister, width: 106.7, depth: 106.7, size: 106.7 };
    const recut = (await threadRecutGroup(resized, mockBuild))!;
    expect(shapeWidth(recut)).toBeCloseTo(106.7, 4);
    expect(shapeDepth(recut)).toBeCloseTo(106.7, 4);
    expect(groupNeedsThreadRecut(recut)).toBe(false);

    const thread = restoreGroupedChildren(recut).find((p) => p.kind === "thread")!;
    expect(thread.threadDiameter).toBeCloseTo(106.7, 4);
    expect(thread.threadPitch).toBe(4);
  });

  it("works with Scale by percent (110%)", () => {
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ]);
    const scaled = scaleShapesByPercent([canister], 110, "together", () => 1000);
    expect(scaled.ok).toBe(true);
    if (!scaled.ok) return;
    const resized: WorkplaneShape = { ...canister, ...scaled.patches[0].patch };
    const parts = threadRecutParts(resized);
    const thread = parts.find((p) => p.kind === "thread")!;
    expect(thread.threadDiameter).toBeCloseTo(97 * 1.1, 4);
    expect(thread.threadPitch).toBe(4);
    expect(thread.height).toBeCloseTo(25 * 1.1, 4);
  });

  it("works with keepParts (bore 94 spans 102, both bore and thread grow)", async () => {
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ], { groupResize: "keepParts" });
    const resized: WorkplaneShape = { ...canister, width: 112, depth: 112, size: 112 };
    const kept = keptPartsForResize(resized);
    const bore = kept.parts.find((p) => p.hole && p.kind === "cylinder")!;
    const thread = kept.parts.find((p) => p.kind === "thread")!;
    expect(shapeWidth(bore)).toBeCloseTo(104, 4);
    expect(thread.threadDiameter).toBeCloseTo(107, 4);
    expect(thread.threadPitch).toBe(4);

    const rebuilt = await keptPartsGroup(resized, mockKeepRebuild);
    expect(rebuilt.group).toBeTruthy();
    expect(groupNeedsThreadRecut(rebuilt.group!)).toBe(false);
  });

  it("works with a round tube companion (both inner wall and outer wall) and a cone companion", () => {
    const tube: WorkplaneShape = {
      id: "tube", name: "tube", kind: "tube", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: 102, depth: 102, height: 25, size: 102, bevel: 4,
    } as WorkplaneShape;
    const innerGroup = makeGroup([tube, threadShape("t-in", 97, 4, 25, { hole: true })]);
    const innerThread = threadRecutParts({ ...innerGroup, width: 112, depth: 112, size: 112 }).find((p) => p.kind === "thread")!;
    expect(innerThread.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);

    const outerTube: WorkplaneShape = {
      ...tube, id: "outer-tube", width: 90, depth: 90, size: 90, bevel: 5,
    };
    const outerGroup = makeGroup([outerTube, threadShape("t-out", 97, 4, 25)]);
    const outerThread = threadRecutParts({ ...outerGroup, width: 106.7, depth: 106.7, size: 106.7 }).find((p) => p.kind === "thread")!;
    expect(outerThread.threadDiameter).toBeCloseTo(106.7, 4);

    const cone: WorkplaneShape = {
      id: "cone", name: "cone", kind: "cone", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: 96, depth: 96, height: 25, size: 96, baseRadius: 48, topRadius: 46,
    } as WorkplaneShape;
    const coneGroup = makeGroup([cone, threadShape("t-cone", 97, 4, 25, { hole: true })]);
    const coneThread = threadRecutParts({ ...coneGroup, width: 106.7, depth: 106.7, size: 106.7 }).find((p) => p.kind === "thread")!;
    expect(coneThread.threadDiameter).toBeCloseTo(106.7, 4);
  });

  it("keeps the thread diameter unchanged when resized in one direction only (oval) or height only", () => {
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ]);
    const oval = threadRecutParts({ ...canister, width: 120, size: 120 }).find((p) => p.kind === "thread")!;
    expect(oval.threadDiameter).toBeCloseTo(97, 4);

    const taller = threadRecutParts({ ...canister, height: 40 }).find((p) => p.kind === "thread")!;
    expect(taller.threadDiameter).toBeCloseTo(97, 4);
    expect(taller.height).toBeCloseTo(40, 4);
  });

  it("keeps M6 in a plate, M6 in a wide round boss, and a thread with no companion unchanged", () => {
    const plate: WorkplaneShape = {
      id: "plate", name: "plate", kind: "box", color: "#d41721",
      x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 40, height: 10, size: 40,
    } as WorkplaneShape;
    const m6 = threadShape("m6", 6, 1, 10, { threadRole: "bore", hole: true });

    const inPlate = makeGroup([plate, m6]);
    const inPlateThread = threadRecutParts({ ...inPlate, width: 80, depth: 80, size: 80 }).find((p) => p.kind === "thread")!;
    expect(inPlateThread.threadDiameter).toBeCloseTo(6, 4);
    expect(inPlateThread.threadPitch).toBe(1);

    const inBoss = makeGroup([cyl("boss", 14, 10), m6]);
    const inBossThread = threadRecutParts({ ...inBoss, width: 28, depth: 28, size: 28 }).find((p) => p.kind === "thread")!;
    expect(inBossThread.threadDiameter).toBeCloseTo(6, 4);

    const alone = makeGroup([threadShape("solo", 97, 4, 25)]);
    const soloThread = threadRecutParts({ ...alone, width: 112, depth: 112, size: 112 }).find((p) => p.kind === "thread")!;
    expect(soloThread.threadDiameter).toBeCloseTo(97, 4);
  });

  it("handles several resizes in a row (102 -> 104 -> 107 -> 112) with no drift and never swallowed", async () => {
    let group = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ]);
    for (const nextSize of [104, 107, 112]) {
      const resized: WorkplaneShape = { ...group, width: nextSize, depth: nextSize, size: nextSize };
      group = (await threadRecutGroup(resized, mockBuild))!;
      expect(groupNeedsThreadRecut(group)).toBe(false);
    }
    const thread = restoreGroupedChildren(group).find((p) => p.kind === "thread")!;
    expect(thread.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);
    expect(thread.threadPitch).toBe(4);
  });

  it("shrinks the thread diameter when making the group smaller", () => {
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ]);
    const smaller = threadRecutParts({ ...canister, width: 80, depth: 80, size: 80 }).find((p) => p.kind === "thread")!;
    expect(smaller.threadDiameter).toBeCloseTo(97 * (80 / 102), 4);
    expect(smaller.threadPitch).toBe(4);
  });

  it("works for a thread and companion lying on their side, turned groups, and mirrored groups", async () => {
    const sideways = makeGroup([
      cyl("body", 102, 25, { rotationX: 90 }),
      cyl("bore", 94, 25, { hole: true, rotationX: 90 }),
      threadShape("thread", 97, 4, 25, { hole: true, rotationX: 90 }),
    ]);
    // Axis is along Z; cross-section is X and Y (width & height).
    const scaledCross: WorkplaneShape = { ...sideways, width: 112, height: 112, size: 112 };
    const thread = threadRecutParts(scaledCross).find((p) => p.kind === "thread")!;
    expect(thread.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);
    expect(thread.threadPitch).toBe(4);

    // Stretching only along Z (the axis) keeps diameter and grows length.
    const stretchedAxis: WorkplaneShape = { ...sideways, depth: 40 };
    const axial = threadRecutParts(stretchedAxis).find((p) => p.kind === "thread")!;
    expect(axial.threadDiameter).toBeCloseTo(97, 4);
    expect(axial.height).toBeCloseTo(40, 4);

    // Turned and mirrored group.
    const canister = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ], { rotation: 35, mirrorX: true });
    const recut = (await threadRecutGroup({ ...canister, width: 112, depth: 112, size: 112 }, mockBuild))!;
    expect(recut.rotation).toBe(35);
    expect(recut.mirrorX).toBe(true);
    const turnedThread = restoreGroupedChildren(recut).find((p) => p.kind === "thread")!;
    expect(turnedThread.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);
  });

  it("works in nested groups (both inside inner group, and thread in inner group with companion in outer group)", async () => {
    // 1. Both thread and companion in inner group.
    const inner = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      threadShape("thread", 97, 4, 25, { hole: true }),
    ], { id: "inner" });
    const outer = makeGroup([inner], { id: "outer" });
    const recutOuter = (await threadRecutGroup({ ...outer, width: 112, depth: 112, size: 112 }, mockBuild))!;
    const innerAfter = restoreGroupedChildren(recutOuter)[0];
    const thread1 = restoreGroupedChildren(innerAfter).find((p) => p.kind === "thread")!;
    expect(thread1.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);

    // 2. Thread in inner group, companion bore in outer group.
    const innerThreadOnly = makeGroup([threadShape("thread", 97, 4, 25, { hole: true })], { id: "inner-t" });
    const outerSplit = makeGroup([
      cyl("body", 102, 25),
      cyl("bore", 94, 25, { hole: true }),
      innerThreadOnly,
    ], { id: "outer-split" });
    const recutSplit = (await threadRecutGroup({ ...outerSplit, width: 112, depth: 112, size: 112 }, mockBuild))!;
    const innerSplitAfter = restoreGroupedChildren(recutSplit).find((p) => p.groupedShapes?.length)!;
    const thread2 = restoreGroupedChildren(innerSplitAfter).find((p) => p.kind === "thread")!;
    expect(thread2.threadDiameter).toBeCloseTo(97 * (112 / 102), 4);
  });

  it("drops the standard threadSize name once the diameter no longer matches it", () => {
    const m24 = threadShape("m24", 24, 3, 20, { threadRole: "bore", hole: true });
    expect(threadStandardSize(threadSettings(m24))?.id).toBe("M24");
    expect(mcpShapeSummary(m24).settings?.threadSize).toBe("M24");

    const group = makeGroup([cyl("body", 32, 20), cyl("bore", 22, 20, { hole: true }), m24]);
    const resizedThread = threadRecutParts({ ...group, width: 38, depth: 38, size: 38 }).find((p) => p.kind === "thread")!;
    expect(resizedThread.threadDiameter).toBeCloseTo(24 * (38 / 32), 4);
    expect(threadStandardSize(threadSettings(resizedThread))).toBeNull();
    expect(mcpShapeSummary(resizedThread).settings?.threadSize).toBeUndefined();
  });

  it("keeps heads, drives, nuts, knobs, tapered (NPT) and multi-start threads sound when diameter changes", () => {
    const cases: WorkplaneShape[] = [
      threadShape("screw", 12, 1.75, 25, { threadRole: "screw", threadHead: "hex", threadDrive: "torx" }),
      threadShape("knob", 12, 1.75, 25, { threadRole: "screw", threadHead: "knob", threadKnobLobes: 5 }),
      threadShape("nut", 12, 1.75, 10, { threadRole: "nut", threadHead: "round", threadNutSize: 22 }),
      threadShape("npt", 21.336, 25.4 / 14, 20, { threadTaper: true, threadProfile: "custom", threadDepth: (25.4 / 14) * 0.779, threadFlankAngle: 60 }),
      threadShape("multi", 20, 2, 25, { threadStarts: 4 }),
    ];
    for (const shape of cases) {
      const nextDiameter = (shape.threadDiameter ?? 12) * 1.25;
      const patch = threadWithDiameter(shape, nextDiameter);
      expect(patch.threadDiameter).toBeCloseTo(nextDiameter, 4);
      const next = { ...shape, ...patch };
      const geom = createThreadGeometry(next);
      expect(geom.getAttribute("position").count).toBeGreaterThan(100);
      geom.dispose();
    }
  });

  function cylinderWallMesh(id: string, radius: number, height: number, segs: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const positions: number[] = [];
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
      positions.push(x0, 0, z0, x1, 0, z1, x1, height, z1);
      positions.push(x0, 0, z0, x1, height, z1, x0, height, z0);
    }
    const dia = radius * 2;
    return {
      id, name: id, kind: "mesh", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: dia, depth: dia, height, size: dia,
      importedMesh: { positions, baseWidth: dia, baseDepth: dia, baseHeight: height, triangleCount: segs * 2 },
      ...extra,
    } as WorkplaneShape;
  }

  it("reads mesh companion turn, mirror and stretch, supports outer mesh companion into inner thread group, and rejects a rib or flat plate edge", async () => {
    // Turned 90° and mirrored mesh companion, pre-stretched from baseWidth 47*2 to 94*1 (here base 80 stretched to 94)
    const turnedMesh = cylinderWallMesh("m-turned", 40, 25, 32, {
      width: 94, depth: 94, size: 94,
      rotationX: 90, mirrorZ: true,
    });
    const turnedThread = threadShape("t-turned", 97, 4, 25, { hole: true, rotationX: 90 });
    const gTurned = makeGroup([turnedMesh, turnedThread]);
    const resizedTurned = threadRecutParts({ ...gTurned, width: 106.7, height: 106.7, size: 106.7 }).find((p) => p.kind === "thread")!;
    expect(resizedTurned.threadDiameter).toBeCloseTo(97 * (106.7 / 97), 2);

    // Outer mesh companion with thread inside an inner group
    const outerMesh = cylinderWallMesh("m-outer", 47, 25, 32);
    const innerT = makeGroup([threadShape("t-in", 97, 4, 25, { hole: true })], { id: "inner-t" });
    const outerWithMesh = makeGroup([outerMesh, innerT], { id: "outer-m" });
    const recutOuter = (await threadRecutGroup({ ...outerWithMesh, width: 106.7, depth: 106.7, size: 106.7 }, mockBuild))!;
    const innerAfter = restoreGroupedChildren(recutOuter).find((p) => p.groupedShapes?.length)!;
    const tAfter = restoreGroupedChildren(innerAfter).find((p) => p.kind === "thread")!;
    expect(tAfter.threadDiameter).toBeCloseTo(106.7, 2);

    // Single radial rib spanning [45..49] at z=0 must NOT count as a round wall
    const ribMesh: WorkplaneShape = {
      id: "rib", name: "rib", kind: "mesh", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: 100, depth: 100, height: 25, size: 100,
      importedMesh: {
        positions: [45, 0, 0, 49, 0, 0, 49, 25, 0, 45, 0, 0, 49, 25, 0, 45, 25, 0],
        baseWidth: 100, baseDepth: 100, baseHeight: 25, triangleCount: 2,
      },
    } as WorkplaneShape;
    const gRib = makeGroup([ribMesh, threadShape("t-rib", 97, 4, 25, { hole: true })]);
    const tRib = threadRecutParts({ ...gRib, width: 112, depth: 112, size: 112 }).find((p) => p.kind === "thread")!;
    expect(tRib.threadDiameter).toBeCloseTo(97, 4);

    // Flat plate edge tangent to radius 47 (z = 47, x = -20..20) must NOT count
    const edgeMesh: WorkplaneShape = {
      id: "edge", name: "edge", kind: "mesh", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: 100, depth: 100, height: 25, size: 100,
      importedMesh: {
        positions: [-10, 0, 47, 10, 0, 47, 10, 25, 47, -10, 0, 47, 10, 25, 47, -10, 25, 47],
        baseWidth: 100, baseDepth: 100, baseHeight: 25, triangleCount: 2,
      },
    } as WorkplaneShape;
    const gEdge = makeGroup([edgeMesh, threadShape("t-edge", 97, 4, 25, { hole: true })]);
    const tEdge = threadRecutParts({ ...gEdge, width: 112, depth: 112, size: 112 }).find((p) => p.kind === "thread")!;
    expect(tEdge.threadDiameter).toBeCloseTo(97, 4);
  });
});

describe("a thread standing out of a cylinder, the group not quite square (#3213)", () => {
  const sizeOf = (group: WorkplaneShape, width: number, depth: number, height: number): WorkplaneShape => ({
    ...group,
    width,
    depth,
    height,
    size: resizedShapeSize(width, depth),
  });
  const ringOf = (parts: WorkplaneShape[]) => parts.find((part) => part.kind === "thread")!;
  const made = (diameter: number) => {
    const group = makeGroup([cyl("body", 20, 20), threadShape("ring", diameter, 4.5, 5)]);
    expect(Math.abs(group.width - group.depth)).toBeGreaterThan(0.02);
    return group;
  };

  it("grows with the body when the same size is typed for width and depth", () => {
    const group = made(27);
    const parts = threadRecutParts(sizeOf(group, 49, 49, 38));
    expect(threadSettings(ringOf(parts)).diameter).toBeCloseTo((27 * 49) / group.width, 0);
  });

  it("grows again after the cylinder came out of the first resize as an ellipse", () => {
    const group = made(24);
    const parts = threadRecutParts(sizeOf(group, 45, 45, 38));
    expect(parts.find((part) => part.kind !== "thread")!.kind).toBe("ellipse");
    const again = makeGroup(parts);
    const larger = threadRecutParts(sizeOf(again, again.width * 1.2, again.depth * 1.2, again.height * 1.2));
    expect(threadSettings(ringOf(larger)).diameter).toBeCloseTo(threadSettings(ringOf(parts)).diameter * 1.2, 0);
  });

  it("keeps its size when the cylinder is stretched oval", () => {
    const parts = threadRecutParts(sizeOf(made(27), 49, 40, 20));
    expect(threadSettings(ringOf(parts)).diameter).toBeCloseTo(27, 6);
  });

  it("keeps its size when the cylinder is shrunk slightly oval", () => {
    const group = made(27);
    const parts = threadRecutParts(sizeOf(group, group.width * 0.2, group.depth * 0.21, 20));
    expect(threadSettings(ringOf(parts)).diameter).toBeCloseTo(27, 6);
  });
});

describe("a threaded hole cut straight into a thin ring, with no bore of its own (#3213)", () => {
  const holeAfter = (group: WorkplaneShape, factor: number) => threadSettings(threadRecutParts({
    ...group, width: group.width! * factor, depth: group.depth! * factor, height: group.height * factor, size: group.size * factor,
  }).find((part) => part.kind === "thread")!).diameter;
  const hole = (diameter: number, pitch: number, height: number, extra: Partial<WorkplaneShape> = {}) => threadShape("thread", diameter, pitch, height, { hole: true, ...extra });

  it("grows with the reporter's collar: an ellipse, turned, a hair off the axis, the thread tapered and longer than the ring", () => {
    const collar = makeGroup([
      cyl("collar", 101, 24.755, { kind: "ellipse", rotation: 308 }),
      hole(97.5, 6.23, 47.713, { x: -0.049, z: -0.039, elevation: -14.161, rotation: 308, threadTaper: true }),
    ]);
    // The group of the cut body is as wide as the collar; the parts alone reach further up and down.
    expect(holeAfter(collar, 104 / 101)).toBeCloseTo(97.5 * (104 / 101), 2);
  });

  it("grows and shrinks with a cylinder, a tube, a slight cone and a blind cap", () => {
    const thread = hole(94, 4, 20);
    for (const body of [
      cyl("body", 102, 20),
      { ...cyl("body", 102, 20), kind: "tube", bevel: 6 } as WorkplaneShape,
      { ...cyl("body", 104, 20), kind: "cone", baseRadius: 52, topRadius: 50 } as WorkplaneShape,
    ]) {
      const group = makeGroup([body, thread]);
      expect(holeAfter(group, 1.1), body.kind).toBeCloseTo(103.4, 1);
      expect(holeAfter(group, 0.9), body.kind).toBeCloseTo(84.6, 1);
    }
    expect(holeAfter(makeGroup([cyl("cap", 102, 24), { ...thread, elevation: 4 }]), 1.1)).toBeCloseTo(103.4, 1);
  });

  it("decides the same way at every one of several resizes", async () => {
    let group = makeGroup([cyl("body", 102, 25), hole(94, 4, 25)]);
    for (const width of [104, 107, 60, 112]) group = (await threadRecutGroup({ ...group, width, depth: width, size: width }, mockBuild))!;
    expect(restoreGroupedChildren(group).find((part) => part.kind === "thread")!.threadDiameter).toBeCloseTo(94 * (112 / 102), 3);
  });

  it("leaves a screw hole in a boss or a disc, a solid thread, and a thread beside another hole at their size", () => {
    for (const diameter of [8, 10, 14, 60]) {
      expect(holeAfter(makeGroup([cyl("boss", diameter, 10), hole(6, 1, 10, { threadRole: "bore" })]), 1.5), `M6 in ${diameter}`).toBeCloseTo(6, 4);
    }
    expect(holeAfter(makeGroup([cyl("sleeve", 102, 20), threadShape("rod", 94, 4, 30)]), 1.1)).toBeCloseTo(94, 4);
    const plate = { ...cyl("plate", 200, 20), kind: "box" } as WorkplaneShape;
    expect(holeAfter(makeGroup([plate, cyl("recess", 102, 20, { hole: true }), hole(94, 4, 20)]), 1.1)).toBeCloseTo(94, 4);
  });

  it("keeps its size when the ring is stretched oval or lies off the axis", () => {
    const ring = makeGroup([cyl("body", 102, 20), hole(94, 4, 20)]);
    expect(threadSettings(threadRecutParts({ ...ring, width: 120 }).find((part) => part.kind === "thread")!).diameter).toBeCloseTo(94, 4);
    expect(holeAfter(makeGroup([cyl("body", 102, 20), hole(94, 4, 20, { x: 2 })]), 1.1)).toBeCloseTo(94, 4);
  });

  it("reads a mirrored imported ring from the outside, and a mirrored bore not as a ring", () => {
    const wall = (inward: boolean, extra: Partial<WorkplaneShape>): WorkplaneShape => {
      const positions: number[] = [];
      for (let i = 0; i < 48; i += 1) {
        const [x0, z0, x1, z1] = [i, i + 1].flatMap((k) => [Math.cos((k * Math.PI) / 24) * 51, Math.sin((k * Math.PI) / 24) * 51]);
        const corners = [[x0, 0, z0], [x0, 25, z0], [x1, 25, z1], [x0, 0, z0], [x1, 25, z1], [x1, 0, z1]];
        if (inward) corners.reverse();
        positions.push(...corners.flat());
      }
      return { ...cyl("wall", 102, 25), kind: "mesh", importedMesh: { positions, baseWidth: 102, baseDepth: 102, baseHeight: 25, triangleCount: 96 }, ...extra } as WorkplaneShape;
    };
    for (const extra of [{}, { mirrorX: true }, { mirrorY: true }, { mirrorX: true, mirrorZ: true }, { mirrorX: true, mirrorY: true, mirrorZ: true }]) {
      expect(holeAfter(makeGroup([wall(false, extra), hole(94, 4, 25)]), 1.1), `ring ${JSON.stringify(extra)}`).toBeCloseTo(103.4, 1);
      expect(holeAfter(makeGroup([wall(true, extra), hole(94, 4, 25)]), 1.1), `bore ${JSON.stringify(extra)}`).toBeCloseTo(94, 4);
    }
  });

  it("takes no ring from a group that is itself a hole", () => {
    const cutter = { ...makeGroup([cyl("c", 102, 25), threadShape("inner", 20, 2, 25, { x: 30, hole: true })]), hole: true };
    expect(holeAfter(makeGroup([cutter, hole(94, 4, 25)]), 1.1)).toBeCloseTo(94, 4);
  });

  it("counts a pipe's bell only where the bell is", () => {
    const pipe = (extra: Partial<WorkplaneShape>) => ({ ...cyl("pipe", 104, 80), kind: "tube", bevel: 12, bellDepth: 15, ...extra }) as WorkplaneShape;
    const at = (body: WorkplaneShape, elevation: number) => holeAfter(makeGroup([body, hole(88, 2, 12, { elevation })]), 1.1);
    for (const [name, body, bellAtTop] of [
      ["end", pipe({ bellEnd: "end" }), true],
      ["start", pipe({ bellEnd: "start" }), false],
      ["end, mirrored", pipe({ bellEnd: "end", mirrorY: true }), false],
    ] as const) {
      expect(at(body, bellAtTop ? 0 : 68), `${name}, pipe side`).toBeCloseTo(88, 4);
      expect(at(body, bellAtTop ? 68 : 0), `${name}, bell side`).toBeCloseTo(96.8, 1);
    }
  });

  it("leaves a screw hole in a pointed cone at its size", () => {
    const cone = { ...cyl("cone", 19, 20), kind: "cone", baseRadius: 9.5, topRadius: 0 } as WorkplaneShape;
    expect(holeAfter(makeGroup([cone, hole(8, 1.25, 20, { threadRole: "bore" })]), 1.5)).toBeCloseTo(8, 4);
  });
});
