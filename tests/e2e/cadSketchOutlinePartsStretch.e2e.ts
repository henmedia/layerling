import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { cadBrepTransformForShape } from "@/lib/cadBakeMetadata";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import { separatesBySketch, sketchPartAxes, sketchPartsForBody } from "@/lib/sketchOutlineParts";
import { movedWithEditedOutline, placedLikeExisting, sketchPoseOf } from "@/lib/sketchPlacement";
import { stretchedSketchProfile } from "@/lib/sketchResize";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

const K = 0.5522847498;

function rect(name: string, x0: number, z0: number, w: number, d: number): SketchProfile {
  const corners = [[x0, z0], [x0 + w, z0], [x0 + w, z0 + d], [x0, z0 + d]];
  const points: SketchPoint[] = corners.map(([x, z], index) => ({ id: `${name}p${index}`, x, z, mode: "corner" }));
  const segments: SketchSegment[] = corners.map((_, index) => ({ id: `${name}s${index}`, kind: "line", startId: `${name}p${index}`, endId: `${name}p${(index + 1) % 4}` }));
  return { points, segments };
}

function circle(name: string, cx: number, cz: number, r: number): SketchProfile {
  const at = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const points: SketchPoint[] = at.map(([x, z], index) => ({
    id: `${name}p${index}`,
    x: cx + x * r,
    z: cz + z * r,
    mode: "smooth",
    handleIn: { x: cx + x * r + z * r * K, z: cz + z * r - x * r * K },
    handleOut: { x: cx + x * r - z * r * K, z: cz + z * r + x * r * K },
  }));
  const segments: SketchSegment[] = at.map((_, index) => ({ id: `${name}s${index}`, kind: "bezier", startId: `${name}p${index}`, endId: `${name}p${(index + 1) % 4}` }));
  return { points, segments };
}

function joined(...profiles: SketchProfile[]): SketchProfile {
  return { points: profiles.flatMap((p) => p.points), segments: profiles.flatMap((p) => p.segments) };
}

function extrudeProfile(cad: OcctKernel, profile: SketchProfile, height: number): ShapeHandle[] {
  return cadSketchRegions(profile).map((region) => {
    let face = cad.makeFace(pathWire(cad, region.outer));
    if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
    return cad.extrude(face, 0, height, 0);
  });
}

function shapeFromSolid(cad: OcctKernel, profile: SketchProfile, solid: ShapeHandle, id: string): WorkplaneShape {
  const box = cad.getBoundingBox(solid, true);
  const cx = (box.xmin + box.xmax) / 2;
  const cz = (box.zmin + box.zmax) / 2;
  const width = box.xmax - box.xmin;
  const depth = box.zmax - box.zmin;
  const height = box.ymax - box.ymin;
  return canonicalizeShape({
    id,
    name: id,
    kind: "mesh",
    x: cx,
    z: cz,
    elevation: box.ymin,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    color: "#d41721",
    sketchOperation: "extrude",
    sketchProfile: profile,
    cadBrep: cad.toBREP(solid),
    cadBrepFrame: { x: cx, z: cz, elevation: box.ymin, width, depth, height },
  });
}

function applyTransform(cad: OcctKernel, solid: ShapeHandle, transform: number[] | undefined): ShapeHandle {
  if (!transform) return solid;
  return cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(solid, transform) : cad.transform(solid, transform);
}

describe("separating a resized extruded sketch body with the real OCCT kernel (Discussion #2521)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function multiOutlineProfile(): SketchProfile {
    const base = joined(
      rect("plate", 0, 0, 40, 30),
      rect("hole", 10, 8, 12, 10),
      circle("disc", 65, 18, 12),
    );
    // A construction line extending far outside shifts the points' midpoint away from the solid's frame center.
    base.points.push({ id: "g0", x: -80, z: 15 }, { id: "g1", x: 180, z: 15 });
    base.segments.push({ id: "guide", startId: "g0", endId: "g1", construction: true });
    base.images = [{ id: "tpl", src: "data:image/png;base64,", x: 35, z: 15, width: 90, depth: 40, opacity: 0.6, rotation: 20 }];
    return base;
  }

  function verifySeparation(pose: Partial<WorkplaneShape>, sx: number, sz: number, newHeight: number) {
    kernel.releaseAll();
    const profile = multiOutlineProfile();
    const originalSolids = extrudeProfile(kernel, profile, 10);
    expect(originalSolids).toHaveLength(2);
    const compound = kernel.makeCompound(originalSolids);
    const built = shapeFromSolid(kernel, profile, compound, "orig");

    const resized = canonicalizeShape({
      ...built,
      ...pose,
      width: built.width * sx,
      depth: built.depth * sz,
      height: newHeight,
    });

    expect(separatesBySketch(resized)).toBe(true);

    // Expected pieces: each original outline solid transformed by the resized body's BRep transform.
    const originalTransform = cadBrepTransformForShape(resized);
    const expectedPieces = originalSolids.map((solid) => {
      const world = applyTransform(kernel, solid, originalTransform);
      return {
        box: kernel.getBoundingBox(world, true),
        volume: Math.abs(kernel.getVolume(world)),
      };
    });

    // Separated parts: exact same flow as separateSketchBodyParts in LayerlingEditor.tsx.
    const posed = sketchPoseOf(resized);
    const plan = sketchPartsForBody(posed);
    expect(plan).not.toBeNull();
    expect(plan!.profiles).toHaveLength(2);

    const axes = sketchPartAxes(posed);
    const parts = plan!.profiles.map((partProfile, index) => {
      const solids = extrudeProfile(kernel, partProfile, posed.height);
      expect(solids).toHaveLength(1);
      expect(kernel.isValid(solids[0])).toBe(true);
      const extrusion = shapeFromSolid(kernel, partProfile, solids[0], `part-${index}`);
      const placed = placedLikeExisting(extrusion, posed);
      const part = movedWithEditedOutline(placed, posed, plan!.anchor, { x: extrusion.x, z: extrusion.z }, axes);
      const world = applyTransform(kernel, solids[0], cadBrepTransformForShape(part));
      return { part, box: kernel.getBoundingBox(world, true), volume: Math.abs(kernel.getVolume(world)) };
    });

    // Compare each part's world bounding box and volume with the stretched original piece.
    // Note: an unstretched 4-Bézier circle is recognized as an exact circular arc, while an unevenly
    // stretched ellipse uses the 4 cubic Bézier curves (~0.028% area difference for K = 0.5522847498).
    for (let i = 0; i < parts.length; i += 1) {
      expect(parts[i].part.height).toBeCloseTo(newHeight, 5);
      const relVolDiff = Math.abs(parts[i].volume - expectedPieces[i].volume) / expectedPieces[i].volume;
      expect(relVolDiff).toBeLessThan(i === 0 ? 1e-5 : 5e-4);
      const boxDigits = i === 0 ? 3 : 2;
      expect(parts[i].box.xmin).toBeCloseTo(expectedPieces[i].box.xmin, boxDigits);
      expect(parts[i].box.xmax).toBeCloseTo(expectedPieces[i].box.xmax, boxDigits);
      expect(parts[i].box.ymin).toBeCloseTo(expectedPieces[i].box.ymin, boxDigits);
      expect(parts[i].box.ymax).toBeCloseTo(expectedPieces[i].box.ymax, boxDigits);
      expect(parts[i].box.zmin).toBeCloseTo(expectedPieces[i].box.zmin, boxDigits);
      expect(parts[i].box.zmax).toBeCloseTo(expectedPieces[i].box.zmax, boxDigits);
    }

    // Total volume matches the stretched original.
    const totalParts = parts.reduce((sum, item) => sum + item.volume, 0);
    const totalExpected = expectedPieces.reduce((sum, item) => sum + item.volume, 0);
    expect(Math.abs(totalParts - totalExpected) / totalExpected).toBeLessThan(5e-4);

    // Template picture on part 0 matches stretchedSketchProfile (same as Edit sketch on the stretched body).
    const expectedImages = stretchedSketchProfile(profile, sx, sz).images;
    expect(parts[0].part.sketchProfile?.images).toEqual(expectedImages);
    expect(parts[1].part.sketchProfile?.images).toBeUndefined();
  }

  it("matches each piece's bounding box and volume when stretched in width, depth and height", () => {
    verifySeparation({ x: 25, z: -15, elevation: 0 }, 1.6, 0.75, 18);
  });

  it("matches each piece when the stretched body is rotated, flipped and lifted", () => {
    verifySeparation(
      { x: -30, z: 40, elevation: 14, rotation: 35, rotationX: 20, rotationZ: -15, mirrorX: true, mirrorY: true, mirrorZ: false },
      1.4,
      1.25,
      22,
    );
  });

  it("matches each piece when only height changed and mirrored on Z", () => {
    verifySeparation(
      { x: 10, z: 5, elevation: 6, rotation: 90, mirrorZ: true },
      1,
      1,
      4.5,
    );
  });
});
