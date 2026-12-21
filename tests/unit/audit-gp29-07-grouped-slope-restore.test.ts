import { describe, expect, it } from "vitest";
import { expandBundles, groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { shapeHasNarrow, shapeHasSideDrop, shapeHasSlope } from "@/lib/slopeAlong";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { surfacePatternBundle } from "@/lib/surfaceTextureShape";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp29-07: Neighbour of GP27-02 (`scaledSlopePatch` in `edgeTreatmentHistory.ts`):
 * `restoreGroupedChildren` in `editorBooleans.ts` scales `width`/`depth`/`height` and `taperedPartPatch`,
 * but omitted `slopeEnd`, `sideDrop`, and `narrowEnd`. Stretching a group or a `surfacePatternBundle`
 * (raised surface texture with "Pattern as separate part") containing a sloped/narrowed body and then
 * ungrouping, exporting 3MF/STL (`bundleExportParts`), or exporting STEP (`groupOpensAsDrawn` === true)
 * left `slopeEnd`/`sideDrop`/`narrowEnd` unscaled — flattening shrunk slopes, inventing phantom slopes on
 * stretched flat bodies, and misaligning a `surfacePatternBundle` body from its pattern mesh.
 */

function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Body",
    kind,
    color: "#f2b632",
    x: 0,
    z: 0,
    elevation: 0,
    size: 50,
    width: 50,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });
}

function makeGroup(children: WorkplaneShape[], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const anchor = makeShape("box", { id: "anchor", name: "Anchor", width: 1, depth: 1, height: 1, size: 1 });
  const list = children.length >= 2 ? children : [...children, anchor];
  const group = groupedShape(list);
  if (!group) throw new Error("groupedShape returned null");
  return canonicalizeShape({ ...group, ...overrides });
}

describe("Audit gp29-07: restoreGroupedChildren scales slopeEnd, sideDrop, and narrowEnd on stretched groups and pattern bundles", () => {
  it("scales slopeEnd and sideDrop when shrinking or stretching a group and avoids phantom slopes", () => {
    // width=40 < depth=50 so sideDrop runs across width and slope runs along depth: box peak at (x=0, z=+25) is full 30 mm.
    const sloped = makeShape("box", { width: 40, depth: 50, height: 30, size: 50, slopeEnd: 15, sideDrop: 6 });
    const shrunkGroup = makeGroup([sloped], { height: 12 });
    expect(groupOpensAsDrawn(shrunkGroup)).toBe(true);
    const [restoredShrunk] = restoreGroupedChildren(shrunkGroup);
    expect(restoredShrunk.height).toBeCloseTo(12, 6);
    expect(restoredShrunk.slopeEnd).toBeCloseTo(6, 6);
    expect(restoredShrunk.sideDrop).toBeCloseTo(2.4, 6);
    expect(shapeHasSlope(restoredShrunk)).toBe(true);
    expect(shapeHasSideDrop(restoredShrunk)).toBe(true);

    // Flat box with explicit slopeEnd === height must NOT gain a phantom slope when stretched taller.
    const flat = makeShape("box", { width: 50, depth: 40, height: 30, slopeEnd: 30, sideDrop: 0 });
    const tallGroup = makeGroup([flat], { height: 60 });
    const [restoredTall] = restoreGroupedChildren(tallGroup);
    expect(restoredTall.height).toBeCloseTo(60, 6);
    expect(restoredTall.slopeEnd).toBeCloseTo(60, 6);
    expect(restoredTall.sideDrop).toBe(0);
    expect(shapeHasSlope(restoredTall)).toBe(false);
    expect(shapeHasSideDrop(restoredTall)).toBe(false);
  });

  it("scales narrowEnd along the perpendicular axis for front/back, left/right, rotated children, and cylinders", () => {
    // Front/back narrowing scales with width (stretch.x)
    const boxBack = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide: "back", narrowEnd: 20 });
    const [restoredNarrow] = restoreGroupedChildren(makeGroup([boxBack], { width: 15, size: 40 }));
    expect(restoredNarrow.width).toBeCloseTo(15, 6);
    expect(restoredNarrow.narrowEnd).toBeCloseTo(6, 6);
    expect(shapeHasNarrow(restoredNarrow)).toBe(true);

    // Left/right narrowing scales with depth (stretch.z)
    const boxLeft = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide: "left", narrowEnd: 16, narrowBoth: true });
    const [restoredShallow] = restoreGroupedChildren(makeGroup([boxLeft], { depth: 10, size: 50 }));
    expect(restoredShallow.depth).toBeCloseTo(10, 6);
    expect(restoredShallow.narrowEnd).toBeCloseTo(4, 6);
    expect(shapeHasNarrow(restoredShallow)).toBe(true);

    // Child rotated 90 deg inside group: slope runs along width (left) while sideDrop runs across depth (width > depth),
    // so the peak stays full 20 mm. Group bbox is 30 wide x 50 deep x 20 high; shrink depth 50 -> 20 (child width 0.4x) and height 20 -> 10 (0.5x).
    const turned = makeShape("box", { width: 50, depth: 30, height: 20, rotation: 90, slopeSide: "left", slopeEnd: 10, sideDrop: 4, narrowSide: "back", narrowEnd: 25 });
    const turnedGroup = makeGroup([turned]);
    const [restoredTurned] = restoreGroupedChildren(canonicalizeShape({ ...turnedGroup, depth: 20, height: 10, size: 30 }));
    expect(restoredTurned.width).toBeCloseTo(20, 6);
    expect(restoredTurned.depth).toBeCloseTo(30, 6);
    expect(restoredTurned.height).toBeCloseTo(10, 6);
    expect(restoredTurned.slopeEnd).toBeCloseTo(5, 6);
    expect(restoredTurned.sideDrop).toBeCloseTo(2, 6);
    expect(restoredTurned.narrowEnd).toBeCloseTo(10, 6);

    // Plain cylinder stretched unevenly becomes an ellipse (asEllipse): narrowSide "left" narrows across depth!
    const cyl = makeShape("cylinder", { width: 40, depth: 40, height: 30, narrowSide: "left", narrowEnd: 20 });
    const cylGroup = makeGroup([cyl]);
    const [restoredEllipse] = restoreGroupedChildren(canonicalizeShape({ ...cylGroup, width: cylGroup.width * 2, depth: cylGroup.depth * 0.5, size: Math.max(cylGroup.width * 2, cylGroup.depth * 0.5) }));
    expect(restoredEllipse.kind).toBe("ellipse");
    expect(restoredEllipse.width).toBeCloseTo(80, 6);
    expect(restoredEllipse.depth).toBeCloseTo(20, 6);
    expect(restoredEllipse.narrowEnd).toBeCloseTo(10, 6);
    expect(shapeHasNarrow(restoredEllipse)).toBe(true);

    // Sliced cylinder stays a cylinder (asEllipse is null, keepsRoundFootprint forces depth = width): narrowEnd follows width!
    const slicedCyl = makeShape("cylinder", { width: 40, depth: 40, height: 30, cylinderAngle: 90, narrowSide: "left", narrowEnd: 20 });
    const slicedGroup = makeGroup([slicedCyl]);
    const [restoredSliced] = restoreGroupedChildren(canonicalizeShape({ ...slicedGroup, width: slicedGroup.width * 2, depth: slicedGroup.depth * 0.5, size: Math.max(slicedGroup.width * 2, slicedGroup.depth * 0.5) }));
    expect(restoredSliced.kind).toBe("cylinder");
    expect(restoredSliced.width).toBeCloseTo(80, 6);
    expect(restoredSliced.depth).toBeCloseTo(80, 6);
    expect(restoredSliced.narrowEnd).toBeCloseTo(40, 6);
  });

  it("keeps a stretched surfacePatternBundle's exported body aligned with its sloped mesh", () => {
    const sloped = makeShape("box", { width: 50, depth: 40, height: 30, slopeSide: "back", slopeEnd: 15 });
    const stubPatternPositions = new Float64Array([
      -25, 0, -20, 25, 0, -20, 25, 15, -20,
      -25, 0, 20, 25, 0, 20, 25, 30, 20,
    ]);
    const settings = normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", depth: 0.8, patternPart: true });
    const bundle = surfacePatternBundle(sloped, stubPatternPositions, stubPatternPositions, settings, { color: "#ffffff", patternName: "Body – Pattern" })!;
    expect(bundle).not.toBeNull();

    // Shrink the textured pattern bundle vertically from height 30 -> 12
    const shrunk = canonicalizeShape({ ...bundle, height: 12 });
    const exported = expandBundles([shrunk]);
    const bodyPart = exported.find((part) => part.kind === "box")!;
    expect(bodyPart).toBeDefined();
    expect(bodyPart.height).toBeCloseTo(12, 6);
    expect(bodyPart.slopeEnd).toBeCloseTo(6, 6);
    expect(shapeHasSlope(bodyPart)).toBe(true);

    // Verify back end (z = -20) top vertex height matches the scaled slope (~6 mm, NOT flat 12 mm).
    const mesh = meshForShape(bodyPart);
    const backTopY = Math.max(...mesh.vertices.filter(([, , z]) => z < -19.5).map(([, y]) => y));
    expect(backTopY).toBeCloseTo(6, 2);
    expect(meshAabb(bodyPart).maxY).toBeCloseTo(12, 2);
    // Tube/ring scales slopeEnd and sideDrop without touching stray narrowEnd (slopeSide "left" keeps peak at 40 mm).
    const tube = makeShape("tube", { width: 30, depth: 30, height: 40, bevel: 3, slopeSide: "left", slopeEnd: 20, sideDrop: 4, narrowEnd: 12 });
    const [restoredTube] = restoreGroupedChildren(makeGroup([tube], { width: 60, depth: 60, height: 20, size: 60 }));
    expect(restoredTube.slopeEnd).toBeCloseTo(10, 6);
    expect(restoredTube.sideDrop).toBeCloseTo(2, 6);
    expect(restoredTube.narrowEnd).toBe(12);
  });

  it("leaves unresized groups and plain children unchanged (control cases)", () => {
    const sloped = makeShape("ellipse", { width: 50, depth: 40, height: 30, slopeEnd: 18, sideDrop: 5, narrowSide: "left", narrowEnd: 16 });
    const moved = makeGroup([sloped], { x: 25, z: -10, elevation: 5, rotation: 30 });
    const [restoredMoved] = restoreGroupedChildren(moved);
    expect(restoredMoved.slopeEnd).toBe(18);
    expect(restoredMoved.sideDrop).toBe(5);
    expect(restoredMoved.narrowEnd).toBe(16);

    const plain = makeShape("box", { width: 50, depth: 40, height: 30 });
    const [restoredPlain] = restoreGroupedChildren(makeGroup([plain], { width: 80, depth: 60, height: 15, size: 80 }));
    expect(shapeWidth(restoredPlain)).toBeCloseTo(80, 6);
    expect(shapeDepth(restoredPlain)).toBeCloseTo(60, 6);
    expect(restoredPlain.height).toBeCloseTo(15, 6);
    expect("slopeEnd" in restoredPlain).toBe(false);
    expect("sideDrop" in restoredPlain).toBe(false);
    expect("narrowEnd" in restoredPlain).toBe(false);
  });
});
