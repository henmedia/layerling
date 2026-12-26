import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { CANNOT_OFFSET_MESSAGE, offsetSolid, offsetSolidSideways, shellSolidOutward } from "@/lib/cadShell";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

function cableBottomLayer(label: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base: WorkplaneShape = {
    id: `tag-${label}`,
    name: label,
    kind: "text",
    text: label,
    font: "Sans",
    color: "#2266cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 60,
    width: label.length > 2 ? 60 : 20,
    depth: 14,
    height: 1.2,
    rotation: 0,
    textCable: { diameter: 4, grip: 1, play: 0.2 },
    ...extra,
  };
  const layers = textLayerShapes(base, DEFAULT_TEXT_LAYERS);
  return layers[layers.length - 1];
}

function exactCableSolid(cad: OcctKernel, label: string, extra: Partial<WorkplaneShape> = {}) {
  const mesh = meshForShape(cableBottomLayer(label, extra));
  const pos = new Float32Array(mesh.vertices.length * 3);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    pos[i * 3] = mesh.vertices[i][0];
    pos[i * 3 + 1] = mesh.vertices[i][1];
    pos[i * 3 + 2] = mesh.vertices[i][2];
  }
  const idx = new Uint32Array(mesh.faces.length * 3);
  for (let i = 0; i < mesh.faces.length; i += 1) {
    idx[i * 3] = mesh.faces[i][0];
    idx[i * 3 + 1] = mesh.faces[i][1];
    idx[i * 3 + 2] = mesh.faces[i][2];
  }
  const exact = exactSolidFromMesh(cad, pos, idx);
  if (!exact) throw new Error(`exactSolidFromMesh failed for ${label}`);
  return exact;
}

describe("Audit gp35-83: cable-channel name tag offset does not hang OCCT", () => {
  it("refuses 86-face Anna immediately, stops 40-face AB Sans retry after budget, and keeps 15-face I working", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
    const cad = await OcctKernel.init({
      wasm: resolve("node_modules/occt-wasm/dist/occt-wasm.wasm"),
    });

    const anna = exactCableSolid(cad, "Anna");
    const abSans = exactCableSolid(cad, "AB");
    const iTall = exactCableSolid(cad, "I", { font: undefined, size: 15, width: 20, depth: 15, height: 8 });
    try {
      expect(cad.subShapeCount(anna.solid, "face")).toBeGreaterThan(48);
      const beforeAnna = cad.shapeCount;
      const tAnna = performance.now();
      expect(() => offsetSolid(cad, anna.solid, 0.5, false, "round", { meshRebuilt: true })).toThrow(CANNOT_OFFSET_MESSAGE);
      expect(() => offsetSolidSideways(cad, anna.solid, 0.5, false, "round", { meshRebuilt: true })).toThrow(CANNOT_OFFSET_MESSAGE);
      expect(() => shellSolidOutward(cad, anna.solid, 1, "none", "round", undefined, { meshRebuilt: true })).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
      expect(performance.now() - tAnna).toBeLessThan(1000);
      expect(cad.shapeCount).toBe(beforeAnna);

      // 40-face Sans cable tag fails Arc 1e-6 in ~2.4 s; retry budget prevents entering the hanging Intersection retry.
      expect(cad.subShapeCount(abSans.solid, "face")).toBeLessThanOrEqual(48);
      const beforeAbSans = cad.shapeCount;
      const tAbSans = performance.now();
      expect(() => offsetSolid(cad, abSans.solid, 0.5, false, "round", { meshRetryBudget: true })).toThrow(CANNOT_OFFSET_MESSAGE);
      expect(performance.now() - tAbSans).toBeLessThan(15_000);
      expect(cad.shapeCount).toBe(beforeAbSans);

      // Clean <=48-face cable tag still offsets cleanly through OCCT.
      expect(cad.subShapeCount(iTall.solid, "face")).toBeLessThanOrEqual(48);
      const beforeITall = cad.shapeCount;
      const grown = offsetSolid(cad, iTall.solid, 0.5, false, "round", { meshRetryBudget: true });
      try {
        expect(cad.isValid(grown)).toBe(true);
        expect(cad.getVolume(grown)).toBeGreaterThan(cad.getVolume(iTall.solid));
      } finally {
        cad.release(grown);
      }
      expect(cad.shapeCount).toBe(beforeITall);
    } finally {
      cad.release(anna.solid);
      cad.release(abSans.solid);
      cad.release(iTall.solid);
    }
  }, 60_000);
});
