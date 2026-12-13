import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { gratingPlatformNaturalSize, gratingPlatformSettings } from "@/lib/gratingPlatform";
import { meshForShape } from "@/lib/editorMeshCore";

// A grating platform (Discussion #2637) read before the kernel has loaded is loose overlapping pieces; that mesh must not be
// kept, or every later boolean, cut and export would take the pieces instead of the joined body.

describe("a grating platform read before the kernel", () => {
  it("is built again as one body once the kernel is there", async () => {
    expect(loadedManifoldRuntime()).toBeNull();
    const natural = gratingPlatformNaturalSize({});
    const shape = { id: "platform-early", name: "Grating platform", kind: "gratingPlatform", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: natural.height, rotation: 0, color: "#8f969c", ...gratingPlatformSettings({}) } as WorkplaneShape;
    const early = meshForShape(shape);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const late = meshForShape(shape);
    expect(late.faces.length).not.toBe(early.faces.length);
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(late.vertices.flat()), triVerts: Uint32Array.from(late.faces.flat()) });
    mesh.merge();
    const body = runtime.Manifold.ofMesh(mesh);
    expect(body.status()).toBe("NoError");
    expect(body.decompose()).toHaveLength(1);
  });
});
