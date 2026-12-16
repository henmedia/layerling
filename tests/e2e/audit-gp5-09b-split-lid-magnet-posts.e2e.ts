import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import Module from "manifold-3d";
import { lidForShapes, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

/*
 * Regression test for split lids with magnets on a rounded-corner multi-compartment box:
 * Outer compartments have rounded corners so their magnet posts are built as a mesh (`magnets.posts`),
 * while middle compartments between straight dividers have square corners so their posts are exact
 * pieces (`magnets.postParts`). `lidForShapes` must keep both instead of dropping `postParts` when
 * `magnets.posts` is present.
 */

function positionsOf(mesh: { vertProperties: Float32Array; triVerts: Uint32Array; numProp: number }) {
  const { vertProperties: vertices, triVerts: triangles, numProp: stride } = mesh;
  const out = new Float32Array(triangles.length * 3);
  for (let i = 0; i < triangles.length; i += 1) {
    const offset = triangles[i] * stride;
    out[i * 3] = vertices[offset];
    out[i * 3 + 1] = vertices[offset + 1];
    out[i * 3 + 2] = vertices[offset + 2];
  }
  return out;
}

describe("split lid magnet posts on mixed rounded/square compartments", () => {
  it("keeps exact postParts from middle compartments alongside mesh posts from rounded outer compartments", async () => {
    const runtime = await Module();
    runtime.setup();
    const created: Array<{ delete?: () => void }> = [];
    try {
      // 90 x 40 x 25 box whose outer left/right ends taper inward at the bottom (like a drafted tray) while the
      // two dividers stand upright, making 3 compartments along X: outer compartments need trimmed mesh posts,
      // middle compartment has upright walls and produces exact postParts.
      const bottom = runtime.CrossSection.square([76, 40], true);
      const top = runtime.CrossSection.square([90, 40], true);
      const outer = runtime.Manifold.hull([
        bottom.extrude(0.1),
        top.extrude(0.1).translate([0, 0, 24.9]),
      ]).rotate([-90, 0, 0]);
      const innerBottom = runtime.CrossSection.square([73.6, 37.6], true);
      const innerTop = runtime.CrossSection.square([87.6, 37.6], true);
      const inner = runtime.Manifold.hull([
        innerBottom.extrude(0.1).translate([0, 0, 1.2]),
        innerTop.extrude(0.1).translate([0, 0, 26]),
      ]).rotate([-90, 0, 0]);
      const d1 = runtime.Manifold.cube([1.6, 25, 38], true).translate([-15, 12.5, 0]);
      const d2 = runtime.Manifold.cube([1.6, 25, 38], true).translate([15, 12.5, 0]);
      const body = outer.subtract(inner).add(d1).add(d2);
      created.push(bottom, top, innerBottom, innerTop, outer, inner, d1, d2, body);

      const options = normalizeLidOptions({
        type: "plug",
        split: "each",
        magnets: true,
        magnetDiameter: 6,
        magnetHeight: 2,
        thickness: 3.5,
        gap: 0.2,
      });

      const raw = lidForSolid(runtime, body, options);
      expect("error" in raw).toBe(false);
      if ("error" in raw) return;
      created.push(raw.lid);
      if (raw.magnets?.posts) created.push(raw.magnets.posts);

      // Confirm the mixed condition: outer compartments produced mesh posts, middle compartment produced exact postParts.
      expect(raw.magnets?.posts).not.toBeNull();
      expect(raw.magnets?.postParts.length).toBeGreaterThan(0);

      // Now run lidForShapes on the same body and verify the middle compartment's posts are NOT dropped.
      const base: WorkplaneShape = {
        id: "box",
        name: "Box",
        kind: "box",
        color: "#cccccc",
        x: 0,
        z: 0,
        width: 90,
        depth: 40,
        height: 25,
        rotation: 0,
      };
      const meshShape = splitShapeFromWorldPositions(base, positionsOf(body.getMesh()), "box-mesh", "Box");
      expect(meshShape).not.toBeNull();

      const shapesResult = await lidForShapes([meshShape!], options);
      expect(shapesResult.error).toBeUndefined();
      expect(shapesResult.magnets).toBeDefined();
      const posts = shapesResult.magnets!.posts;
      // Must include both the mesh post shape AND the exact cylinder/box postParts from the middle compartment.
      expect(posts.some((p) => Boolean(p.importedMesh))).toBe(true);
      expect(posts.some((p) => p.kind === "cylinder" && Math.abs(p.x) < 15)).toBe(true);
    } finally {
      Array.from(new Set(created)).forEach((value) => value.delete?.());
    }
  });
});
