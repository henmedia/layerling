import { beforeAll, describe, expect, it } from "vitest";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textEdgeGeometry } from "@/lib/textFill";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp5-32: textEdgeGeometry manifold fallback", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    const mod = await import(pathToFileURL(join(process.cwd(), "node_modules/manifold-3d/manifold.js")).href);
    const wasm = await mod.default({ locateFile: () => join(process.cwd(), "node_modules/manifold-3d/manifold.wasm") });
    wasm.setup();
    runtime = wasm;
    rememberManifoldRuntime(wasm);
    await loadTextFonts();
  });

  it("produces a closed manifold solid for chamfered '#f/AV' in Multilanguage, Sans, Monospace, and Stencil", () => {
    for (const font of ["Multilanguage", "Sans", "Monospace", "Stencil"]) {
      const shape: WorkplaneShape = {
        id: `text-chamfer-${font}`,
        kind: "text",
        name: "Text",
        color: "#3b82f6",
        x: 0,
        z: 0,
        elevation: 0,
        width: 60,
        depth: 16,
        height: 4,
        size: 60,
        rotation: 0,
        text: "#f/AV",
        font,
        textEdge: { kind: "chamfer", size: 0.6, side: "top" },
      };
      const geom = textEdgeGeometry(runtime, shape);
      expect(geom).not.toBeNull();
      const pos = geom!.getAttribute("position");
      const idx = geom!.getIndex();
      const count = idx ? idx.count : pos.count;
      const vertProperties = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i += 1) {
        vertProperties[i * 3] = pos.getX(i);
        vertProperties[i * 3 + 1] = pos.getY(i);
        vertProperties[i * 3 + 2] = pos.getZ(i);
      }
      const triVerts = new Uint32Array(count);
      for (let i = 0; i < count; i += 1) triVerts[i] = idx ? idx.getX(i) : i;
      geom!.dispose();
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
      mesh.merge();
      const solid = runtime.Manifold.ofMesh(mesh);
      try {
        expect(solid.status(), font).toBe("NoError");
        expect(solid.volume(), font).toBeGreaterThan(0);
      } finally {
        solid.delete();
      }
    }
  });
});
