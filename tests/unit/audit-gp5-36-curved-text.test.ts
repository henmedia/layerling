import { beforeAll, describe, expect, it, vi } from "vitest";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import { loadTextFonts } from "@/lib/textFonts";
import { loadedManifoldRuntime, rememberManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";
import { textDisplayGeometry } from "@/lib/textFill";
import { createTextGeometry } from "@/lib/textGeometry";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

const baseCurved = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "curved-1",
  kind: "text",
  name: "Text",
  color: "#3b82f6",
  x: 0,
  z: 0,
  elevation: 0,
  width: 60,
  depth: 20,
  height: 4,
  size: 60,
  rotation: 0,
  text: "Hello",
  font: "Multilanguage",
  textCurved: true,
  textRadius: 30,
  textSize: 8,
  textArcTight: true,
  ...overrides,
});

function checkSolid(runtime: ManifoldToplevel, geom: ReturnType<typeof textDisplayGeometry>) {
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  const count = idx ? idx.count : pos.count;
  const vertProperties = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    vertProperties[i * 3] = pos.getX(i);
    vertProperties[i * 3 + 1] = pos.getY(i);
    vertProperties[i * 3 + 2] = pos.getZ(i);
  }
  const triVerts = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) triVerts[i] = idx ? idx.getX(i) : i;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
  mesh.merge();
  const solid = runtime.Manifold.ofMesh(mesh);
  try {
    return { status: solid.status(), volume: solid.status() === "NoError" ? solid.volume() : 0 };
  } finally {
    solid.delete();
  }
}

describe("Audit gp5-36: curved text closed mesh", () => {
  let runtime: ManifoldToplevel;
  let beforeSignature = "";
  let beforeTopology = "";
  let loaderCalls = 0;

  beforeAll(async () => {
    await loadTextFonts();
    const shape = baseCurved({ text: "#f/AV" });
    if (!loadedManifoldRuntime()) {
      beforeSignature = shapeGeometrySignature(shape);
      beforeTopology = tapeShapeTopologyKey(shape);
      setManifoldLoader(async () => {
        loaderCalls += 1;
        return runtime;
      });
      // Without kernel loaded yet, plain fallback still works and triggers loader request.
      const pre = textDisplayGeometry(shape);
      const plain = createTextGeometry(shape);
      expect(Array.from(pre.getAttribute("position").array)).toEqual(Array.from(plain.getAttribute("position").array));
      pre.dispose();
      plain.dispose();
    }
    const mod = await import(pathToFileURL(join(process.cwd(), "node_modules/manifold-3d/manifold.js")).href);
    const wasm = await mod.default({ locateFile: () => join(process.cwd(), "node_modules/manifold-3d/manifold.wasm") });
    wasm.setup();
    runtime = wasm;
    rememberManifoldRuntime(wasm);
  });

  it("invalidates viewport geometry signature and topology key once the kernel loads", () => {
    const shape = baseCurved({ text: "#f/AV" });
    if (beforeSignature) {
      expect(loaderCalls).toBeGreaterThanOrEqual(1);
      expect(shapeGeometrySignature(shape)).not.toBe(beforeSignature);
      expect(tapeShapeTopologyKey(shape)).not.toBe(beforeTopology);
    }
  });

  it("keeps already-solid curved text byte-for-byte identical to createTextGeometry", () => {
    const modes: Partial<WorkplaneShape>[] = [
      {},
      { textInward: true },
      { textFullCircle: true, textArcTight: false },
      { textVertical: true },
    ];
    for (const mode of modes) {
      const shape = baseCurved({ text: "Hello 123", ...mode });
      const plain = createTextGeometry(shape);
      const shown = textDisplayGeometry(shape);
      expect(Array.from(shown.getAttribute("position").array)).toEqual(Array.from(plain.getAttribute("position").array));
      plain.dispose();
      shown.dispose();
    }
  });

  it("joins non-solid curved text ('#f/AV') into a closed solid matching bounding box within 0.01 mm", () => {
    const modes: Array<{ name: string; patch: Partial<WorkplaneShape> }> = [
      { name: "outward", patch: {} },
      { name: "inward", patch: { textInward: true } },
      { name: "full_circle", patch: { textFullCircle: true, textArcTight: false } },
      { name: "vertical", patch: { textVertical: true } },
    ];
    for (const font of ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Stencil"]) {
      for (const mode of modes) {
        const shape = baseCurved({ id: `h-${font}-${mode.name}`, font, text: "#f/AV", ...mode.patch });
        const plain = createTextGeometry(shape);
        plain.computeBoundingBox();
        const shown = textDisplayGeometry(shape);
        shown.computeBoundingBox();
        const solid = checkSolid(runtime, shown);
        expect(solid.status, `${font}/${mode.name}`).toBe("NoError");
        expect(solid.volume, `${font}/${mode.name}`).toBeGreaterThan(0);
        const pb = plain.boundingBox!;
        const sb = shown.boundingBox!;
        expect(Math.abs(pb.min.x - sb.min.x), `${font}/${mode.name} min.x`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(pb.min.y - sb.min.y), `${font}/${mode.name} min.y`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(pb.min.z - sb.min.z), `${font}/${mode.name} min.z`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(pb.max.x - sb.max.x), `${font}/${mode.name} max.x`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(pb.max.y - sb.max.y), `${font}/${mode.name} max.y`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(pb.max.z - sb.max.z), `${font}/${mode.name} max.z`).toBeLessThanOrEqual(0.01);
        plain.dispose();
        shown.dispose();
      }
    }
  });
});
