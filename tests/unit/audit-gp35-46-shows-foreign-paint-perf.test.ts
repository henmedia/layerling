import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { twistedFaceCount, twistedFaceSources } from "@/lib/editorMeshCore";
import { showsForeignPaint } from "@/lib/groupPaint";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function importedShape(positions: number[], extrudeTwist: number, width = 20, height = 20, depth = 20): WorkplaneShape {
  const triCount = positions.length / 9;
  return canonicalizeShape({
    id: "mesh",
    name: "Mesh",
    kind: "mesh",
    color: "#1c7ed6",
    x: 0,
    z: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    extrudeTwist,
    importedMesh: {
      positions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: triCount,
      sourceFormat: "json",
    },
  } as WorkplaneShape);
}

describe("Audit gp35-46: twistedFaceCount parity and fast showsForeignPaint on large twisted meshes", () => {
  it("matches twistedFaceSources.length on small, medium, scaled, and 179,400-triangle twisted meshes including degenerate faces", () => {
    // Small box (12 triangles, goes through subdivision path)
    const boxGeom = new THREE.BoxGeometry(10, 10, 10, 1, 1, 1).translate(0, 5, 0).toNonIndexed();
    const boxPos = Array.from(boxGeom.getAttribute("position").array);
    boxGeom.dispose();
    const box = importedShape(boxPos, 15, 10, 10, 10);
    expect(twistedFaceCount(box)).toBe(twistedFaceSources(box)!.length);
    // Stretched copy on the same importedMesh hits a separate cache entry.
    const stretched = { ...box, width: 25, height: 15, extrudeTwist: 45 };
    expect(twistedFaceCount(stretched)).toBe(twistedFaceSources(stretched)!.length);

    // 179,400-triangle sphere + 2 degenerate triangles (takes the fast countSlicedFacesForTwist path)
    const sphereGeom = new THREE.SphereGeometry(10, 300, 300).translate(0, 10, 0).toNonIndexed();
    const spherePos = Array.from(sphereGeom.getAttribute("position").array);
    sphereGeom.dispose();
    // Append a zero-area degenerate triangle (two identical corners) to verify degenerate filtering matches.
    spherePos.push(0, 5, 0, 0, 5, 0, 1, 5, 0);
    const sphere = importedShape(spherePos, 15, 20, 20, 20);
    // Compute twistedFaceCount BEFORE twistedFaceSources so the fast path runs cold.
    const fastCount = twistedFaceCount(sphere);
    const exactSources = twistedFaceSources(sphere)!;
    expect(fastCount).toBe(exactSources.length);

    // showsForeignPaint matches band faceCount and rejects wrong faceCount, including across cloned shapes.
    const painted: WorkplaneShape = {
      ...sphere,
      paint: [{ mode: "faces", color: "#e03131", size: [20, 20, 20], faces: [0, 10], faceCount: fastCount! }],
    };
    expect(showsForeignPaint(painted)).toBe(true);
    expect(showsForeignPaint({ ...painted, hidden: false })).toBe(true);
    expect(showsForeignPaint({ ...painted, paint: [{ ...painted.paint![0], faceCount: fastCount! + 1 }] })).toBe(false);
    // Untwisted mesh returns null.
    expect(twistedFaceCount({ ...box, extrudeTwist: 0 })).toBeNull();
  }, 30_000);
});
