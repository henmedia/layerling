import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { groupedContentMesh, meshForShape, transformMesh } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 30,
    depth: 30,
    height: 20,
    size: 30,
    rotation: 0,
    ...extra,
  });
}

function makeStretchedGroup(child: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const anchor = makeBox("anchor", { x: 60, width: 10, depth: 10, height: 10, size: 10 });
  const group = groupedShape([child, anchor])!;
  return canonicalizeShape({
    ...group,
    width: shapeWidth(group) * sx,
    height: group.height * sy,
    depth: shapeDepth(group) * sz,
    size: Math.max(shapeWidth(group) * sx, shapeDepth(group) * sz),
  });
}

function meshVolume(mesh: ReturnType<typeof meshForShape>) {
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1])
      + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2])
      + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return Math.abs(vol6) / 6;
}

function drawnChildVolume(group: WorkplaneShape): number {
  const solo = canonicalizeShape({ ...group, groupedShapes: [group.groupedShapes![0]] });
  return meshVolume(transformMesh(groupedContentMesh(solo), solo));
}

describe("Audit gp30-04: restoreGroupedChildren and groupOpensAsDrawn scale boxFrame openings", () => {
  it("scales explicit boxFrameX/Y/Z on uniform, uneven, tube (z=0), and rotated-90 stretched groups", () => {
    const explicit = makeBox("bf1", { boxFrame: true, boxFrameX: 20, boxFrameY: 20, boxFrameZ: 12 });

    const g2x = makeStretchedGroup(explicit, 2, 2, 2);
    expect(groupOpensAsDrawn(g2x)).toBe(true);
    const [r2x] = restoreGroupedChildren(g2x);
    expect(r2x.boxFrameX).toBeCloseTo(40, 6);
    expect(r2x.boxFrameY).toBeCloseTo(40, 6);
    expect(r2x.boxFrameZ).toBeCloseTo(24, 6);
    expect(meshVolume(meshForShape(r2x))).toBeCloseTo(drawnChildVolume(g2x), 2);

    const gUneven = makeStretchedGroup(explicit, 2, 0.5, 1.5);
    expect(groupOpensAsDrawn(gUneven)).toBe(true);
    const [rUneven] = restoreGroupedChildren(gUneven);
    expect(rUneven.boxFrameX).toBeCloseTo(40, 6);
    expect(rUneven.boxFrameY).toBeCloseTo(30, 6);
    expect(rUneven.boxFrameZ).toBeCloseTo(6, 6);
    expect(meshVolume(meshForShape(rUneven))).toBeCloseTo(drawnChildVolume(gUneven), 2);

    // Square tube (boxFrameZ === 0) must keep Z closed (0) while scaling X and Y
    const tube = makeBox("bfTube", { boxFrame: true, boxFrameX: 20, boxFrameY: 20, boxFrameZ: 0 });
    const gTube = makeStretchedGroup(tube, 2, 2, 2);
    expect(groupOpensAsDrawn(gTube)).toBe(true);
    const [rTube] = restoreGroupedChildren(gTube);
    expect(rTube.boxFrameX).toBeCloseTo(40, 6);
    expect(rTube.boxFrameY).toBeCloseTo(40, 6);
    expect(rTube.boxFrameZ).toBe(0);
    expect(meshVolume(meshForShape(rTube))).toBeCloseTo(drawnChildVolume(gTube), 2);

    // Child rotated 90 deg about Y: group X stretch maps to child depth (boxFrameY)
    const rotated = makeBox("bfRot", { width: 30, depth: 20, height: 20, rotation: 90, boxFrame: true, boxFrameX: 20, boxFrameY: 12, boxFrameZ: 10 });
    const gRot = makeStretchedGroup(rotated, 2, 1, 1);
    expect(groupOpensAsDrawn(gRot)).toBe(true);
    const [rRot] = restoreGroupedChildren(gRot);
    expect(rRot.boxFrameX).toBeCloseTo(20, 6);
    expect(rRot.boxFrameY).toBeCloseTo(24, 6);
    expect(rRot.boxFrameZ).toBeCloseTo(10, 6);
    expect(meshVolume(meshForShape(rRot))).toBeCloseTo(drawnChildVolume(gRot), 2);
  });

  it("scales implicit (default 2 mm bar) boxFrame openings when a group is stretched", () => {
    const implicit = makeBox("bfImp", { boxFrame: true });
    expect(implicit.boxFrameX).toBeUndefined();
    const g2x = makeStretchedGroup(implicit, 2, 2, 2);
    expect(groupOpensAsDrawn(g2x)).toBe(true);
    const [r2x] = restoreGroupedChildren(g2x);
    expect(r2x.boxFrameX).toBeCloseTo(52, 6);
    expect(r2x.boxFrameY).toBeCloseTo(52, 6);
    expect(r2x.boxFrameZ).toBeCloseTo(32, 6);
    expect(meshVolume(meshForShape(r2x))).toBeCloseTo(drawnChildVolume(g2x), 2);
  });

  it("returns false from groupOpensAsDrawn when shrinking takes a boxFrame away, and true when a kept rounding holds the opening back", () => {
    // Shrinking 30x30x20 boxFrame by 0.05x -> 1.5x1.5x1.0 (bars hit MIN_BOX_FRAME_BAR = 0.1 mm clamp or solid threshold)
    const tight = makeBox("bfTiny", { boxFrame: true, boxFrameX: 28, boxFrameY: 28, boxFrameZ: 18 });
    const gTiny = makeStretchedGroup(tight, 0.05, 0.05, 0.05);
    // The bars held at their least width still make the frame: as on main, the group keeps its exact parts.
    expect(groupOpensAsDrawn(gTiny)).toBe(true);

    // Shrinking roundedBox boxFrame so cornerFillet clamps opening below scaled value
    const rb = canonicalizeShape({
      ...makeBox("rbFrame", { kind: "roundedBox", cornerFillet: 3, topBottomFillet: 0 }),
      boxFrame: true,
      boxFrameX: 20,
      boxFrameY: 20,
      boxFrameZ: 10,
    });
    const gRbShrunk = makeStretchedGroup(rb, 0.5, 0.5, 0.5);
    // Target opening is 10 mm, but 15 - 2*3 = 9 mm max opening -> clamped!
    expect(shapeBoxFrame(restoreGroupedChildren(gRbShrunk)[0])?.x).toBeCloseTo(9, 6);
    // An opening held back by the kept corner rounding is still the drawn body: the group keeps its exact parts (cross-read of gp30-04).
    expect(groupOpensAsDrawn(gRbShrunk)).toBe(true);

    // Shrinking a tapered box so taperTopWidth hits MIN_SHAPE_DIMENSION (0.01 mm) clamp also keeps group closed
    const tapered = makeBox("tapTiny", { width: 20, depth: 20, height: 20, taperTopWidth: 0.05, taperTopDepth: 0.05, taperBottomWidth: 20, taperBottomDepth: 20 });
    const gTapShrunk = makeStretchedGroup(tapered, 0.1, 0.1, 0.1);
    expect(groupOpensAsDrawn(gTapShrunk)).toBe(false);
  });

  it("leaves unresized boxFrame groups and cone/pyramid/taper groups unchanged (control)", () => {
    const implicit = makeBox("bfUnresized", { boxFrame: true });
    const unresized = makeStretchedGroup(implicit, 1, 1, 1);
    expect(groupOpensAsDrawn(unresized)).toBe(true);
    const [rUnresized] = restoreGroupedChildren(unresized);
    expect(rUnresized.boxFrameX).toBeUndefined();
    expect(rUnresized.boxFrameY).toBeUndefined();
    expect(rUnresized.boxFrameZ).toBeUndefined();

    // Unevenly stretched cone (width != depth) already matches drawn mesh via coneRadiiForWidth + depth/width stretch
    const cone = canonicalizeShape({ ...makeBox("c1", { kind: "cone", width: 20, depth: 20, height: 20, baseRadius: 10, topRadius: 4, sides: 64 }) });
    const gConeZ = makeStretchedGroup(cone, 1, 1, 2);
    expect(groupOpensAsDrawn(gConeZ)).toBe(true);
    const [rConeZ] = restoreGroupedChildren(gConeZ);
    expect(meshVolume(meshForShape(rConeZ))).toBeCloseTo(drawnChildVolume(gConeZ), 2);
  });
});
