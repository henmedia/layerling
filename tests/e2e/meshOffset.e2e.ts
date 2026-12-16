import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { manifoldMeshToPositions } from "@/lib/editorBooleans";
import { MESH_OFFSET_MAX_TRIANGLES, meshOffsetPositions, offersMeshOffset } from "@/lib/meshOffset";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

// Issue #1562: the CAD kernel cannot offset a body made of flat triangles at all (a ball of 226 triangles fails as a
// texture of 20,000 does), so a mesh body is grown or shrunk by rolling a ball over it.
describe("offsetting a mesh body by a Minkowski sum", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const source = { id: "src", name: "Pattern", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape;

  function meshShape(solid: InstanceType<typeof runtime.Manifold>): WorkplaneShape {
    const shape = splitShapeFromWorldPositions(source, manifoldMeshToPositions(solid.getMesh()), "mesh", "Pattern");
    if (!shape) throw new Error("no shape");
    return shape;
  }

  it("grows and shrinks a faceted box by the distance on every side", async () => {
    const box = runtime.Manifold.cube([10, 6, 8], true).translate([0, 3, 0]);
    const shape = meshShape(box);
    expect(offersMeshOffset(shape)).toBe(true);
    for (const shrink of [false, true]) {
      const made = await meshOffsetPositions(shape, 0.5, shrink, runtime);
      if (!("positions" in made)) throw new Error(`no offset: ${JSON.stringify(made)}`);
      const result = splitShapeFromWorldPositions(source, made.positions, "result", "Pattern")!;
      // Each side moved by the distance; the rounded edges of a grown box stay inside its box.
      expect(result.width).toBeCloseTo(shrink ? 9 : 11, 2);
      expect(result.height).toBeCloseTo(shrink ? 5 : 7, 2);
      expect(result.depth).toBeCloseTo(shrink ? 7 : 9, 2);
      expect(result.elevation).toBeCloseTo(shrink ? 0.5 : -0.5, 2);
    }
  });

  it("offsets a coarse ball, which the CAD kernel refuses", async () => {
    const ball = runtime.Manifold.sphere(10, 12);
    const shape = meshShape(ball);
    const grown = await meshOffsetPositions(shape, 0.2, false, runtime);
    const shrunk = await meshOffsetPositions(shape, 0.2, true, runtime);
    expect("positions" in grown && grown.positions.length > 0).toBe(true);
    expect("positions" in shrunk && shrunk.positions.length > 0).toBe(true);
  });

  it("sends a dense mesh to Simplify mesh, and refuses a shrink that leaves nothing", async () => {
    const dense = meshShape(runtime.Manifold.sphere(10, 128));
    expect(dense.importedMesh!.triangleCount).toBeGreaterThan(MESH_OFFSET_MAX_TRIANGLES);
    expect(await meshOffsetPositions(dense, 0.2, false, runtime)).toEqual({ tooDense: dense.importedMesh!.triangleCount });
    const thin = meshShape(runtime.Manifold.cube([10, 0.4, 10], true));
    expect(await meshOffsetPositions(thin, 0.5, true, runtime)).toEqual({ failed: true });
  });

  it("is offered for a plain mesh and a joined group only", () => {
    expect(offersMeshOffset(source)).toBe(false);
    // A group joined to one mesh, its holes cut, goes this way too (Discussion #2761); a bundle is no one body.
    const group = { ...meshShape(runtime.Manifold.cube([10, 6, 8], true)), groupedShapes: [source, { ...source, id: "hole", hole: true }] } as WorkplaneShape;
    expect(offersMeshOffset({ ...group, groupOperation: "group" })).toBe(true);
    expect(offersMeshOffset({ ...group, groupOperation: "bundle" })).toBe(false);
  });

  it("carries the paint over to the offset mesh in the editor (#2761)", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const way = editor.slice(editor.indexOf("const meshOffset = async"), editor.indexOf("offersMeshOffset(source) && source.surfaceTexture"));
    expect(way).toContain("rebasePaintStrokes(source.paint, source, offset)");
  });
});
