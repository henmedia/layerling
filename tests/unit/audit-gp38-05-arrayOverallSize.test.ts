import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { arrayOverallSize, boxFootprint, turnedFootprint, type ArrayPlacement } from "@/lib/arrayOverallSize";
import { boundsForShapes, boundsForShapesOfVertices, forEachFramingWorldPoint } from "@/lib/editorMeshCore";
import { rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { arrayWithRingRadius, moveAlongRadius, ringStepDegrees, type ArraySettings } from "@/lib/shapeArray";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp38-05: arrayOverallSize matches built pattern AABB for zero-vertex shapes", () => {
  it("keeps an axis-aligned fallback box unrotated around each copy's rotated center", () => {
    const box = { minX: 10, maxX: 50, minY: 0, maxY: 6, minZ: 0, maxZ: 20 };
    const center = { x: 10, y: -5 };
    const placements: ArrayPlacement[] = [72, 144, 216, 288].map((degrees) => ({
      at: 0,
      degrees,
      dx: 0,
      dy: 0,
      dz: 0,
    }));
    const unrotatedSize = arrayOverallSize([boxFootprint(box, true)], placements, center)!;
    // Every copy is an unrotated 40x20 box centered at rotateAroundVertical((30, 10), (10, -5), degrees).
    const angles = [0, 72, 144, 216, 288];
    const centers = angles.map((deg) => {
      const r = (deg * Math.PI) / 180;
      const rx = 30 - 10;
      const ry = -10 - -5;
      return { x: 10 + rx * Math.cos(r) - ry * Math.sin(r), z: -(-5 + rx * Math.sin(r) + ry * Math.cos(r)) };
    });
    const expectedX = Math.max(...centers.map((c) => c.x + 20)) - Math.min(...centers.map((c) => c.x - 20));
    const expectedY = Math.max(...centers.map((c) => c.z + 10)) - Math.min(...centers.map((c) => c.z - 10));
    expect(unrotatedSize.x).toBeCloseTo(expectedX, 6);
    expect(unrotatedSize.y).toBeCloseTo(expectedY, 6);
    expect(unrotatedSize.z).toBeCloseTo(6, 6);
  });

  it("matches boundsForShapesOfVertices for an emptied text rotated in a circle pattern", async () => {
    await loadTextFonts();
    const emptyText: WorkplaneShape = canonicalizeShape({
      ...makeShapeFromAsset(shapeDefaultsAsset("text")!),
      id: "empty-text",
      x: 30,
      z: 10,
      width: 40,
      depth: 20,
      height: 6,
      text: "   ",
    });
    const settings: ArraySettings = {
      mode: "circle",
      count: 5,
      angle: 360,
      centerX: 10,
      centerY: -5,
      rotateCopies: true,
      rise: 0,
      radiusChange: 0,
      spacingX: 0,
      spacingY: 0,
      spacingZ: 0,
    };
    const resolved = arrayWithRingRadius(settings, boundsForShapes([emptyText]));
    const center = { x: resolved.centerX, y: resolved.centerY };
    const step = ringStepDegrees(resolved.count, resolved.angle);
    const copies: WorkplaneShape[] = [];
    const placements: ArrayPlacement[] = [];
    for (let index = 1; index < resolved.count; index += 1) {
      const degrees = step * index;
      const [clone] = cloneWorkplaneShapesWithFreshIds([emptyText], `copy-${index}`);
      const delta = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(degrees));
      const pivot = new THREE.Vector3(center.x, (clone.elevation ?? 0) + clone.height / 2, -center.y);
      const rotated = canonicalizeShape({ ...clone, ...rotatedGeometryShapePatch(clone, delta, pivot) });
      const placed = moveAlongRadius(rotated, center, degrees, 0);
      placements.push({ at: 0, degrees, dx: placed.x - rotated.x, dy: 0, dz: placed.z - rotated.z });
      copies.push(rotated);
    }

    const footprint = turnedFootprint((visit) => forEachFramingWorldPoint(emptyText, visit)) ?? boxFootprint(boundsForShapesOfVertices([emptyText]), true);
    const predicted = arrayOverallSize([footprint], placements, center)!;
    const actualBox = boundsForShapesOfVertices([emptyText, ...copies]);
    expect(Math.abs(predicted.x - (actualBox.maxX - actualBox.minX))).toBeLessThan(0.01);
    expect(Math.abs(predicted.y - (actualBox.maxZ - actualBox.minZ))).toBeLessThan(0.01);
    expect(Math.abs(predicted.z - (actualBox.maxY - actualBox.minY))).toBeLessThan(0.01);
  });
});
