import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import { TAG_CABLE_ROOF, tagCableThickness } from "@/lib/tagCable";
import { textDisplayGeometry } from "@/lib/textFill";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import type { TagCable, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const word: WorkplaneShape = {
  id: "t", name: "Tag", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 14, height: 1.2, size: 60, text: "Anna", font: "Sans",
};

describe("Audit gp33-01: cable channel roof under deep flush inlay and back-text fill cut away by channel", () => {
  it("keeps full TAG_CABLE_ROOF above the cable channel when a deep flat inlay raises a thin bottom layer", () => {
    const cable: TagCable = { diameter: 4, grip: 1, play: 0.2 };
    const parts = textLayerShapes({ ...word, textCable: cable }, DEFAULT_TEXT_LAYERS, [], null, { depth: 3 });
    const bottom = parts.find((part) => part.textCable)!;
    const flushDepth = bottom.textFlush!.depth;
    expect(flushDepth).toBe(3);
    expect(bottom.height).toBeCloseTo(tagCableThickness(cable, flushDepth), 3);
    expect(bottom.height - flushDepth).toBeGreaterThanOrEqual(tagCableThickness(cable, 0) - 1e-3);
    expect(TAG_CABLE_ROOF).toBe(1.2);
  });

  it("keeps ordinary shallow flush inlay (0.8 mm) unchanged", () => {
    const cable: TagCable = { diameter: 4, grip: 1, play: 0.2 };
    const parts = textLayerShapes({ ...word, textCable: cable }, DEFAULT_TEXT_LAYERS, [], null, { depth: 0.8 });
    const bottom = parts.find((part) => part.textCable)!;
    expect(bottom.textFlush!.depth).toBe(0.8);
    expect(bottom.height).toBeCloseTo(tagCableThickness(cable, 0.8), 3);
  });

  it("does not leave uncut back-text fill floating inside the cable channel when the channel cuts it away whole", () => {
    const cable: TagCable = { diameter: 6, grip: 1.2, play: 0.2 };
    const parts = textLayerShapes({ ...word, textCable: cable }, DEFAULT_TEXT_LAYERS, [], null, null, { text: "Hi", size: 3, font: "Sans", depth: 0.8, fill: "#ff0000" });
    const fill = parts.find((part) => part.textBackFill)!;
    expect(fill.textCable).toBeTruthy();
    const geometry = textDisplayGeometry(fill);
    const pos = geometry.getAttribute("position");
    const idx = geometry.getIndex();
    const vertices = Array.from({ length: pos.count }, (_, i) => [pos.getX(i), pos.getY(i), pos.getZ(i)] as [number, number, number]);
    const count = (idx?.count ?? pos.count) / 3;
    const faces = Array.from({ length: count }, (_, f) => [0, 1, 2].map((c) => (idx ? idx.getX(f * 3 + c) : f * 3 + c)) as [number, number, number]);
    const vol = Math.abs(closedMeshVolume(vertices, faces));
    geometry.dispose();
    // Previously returned uncut geometry (~4.91 mm3) floating inside the 4.8 mm channel opening while STEP omitted it.
    expect(vol).toBeLessThan(1e-4);
  });
});
