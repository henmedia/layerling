import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textDisplayGeometry, textEdgeGeometry, textFillClosedGeometry } from "@/lib/textFill";
import { textLayerShapes, type TextLayer } from "@/lib/textLayers";
import { NAME_TAG_LAYERS, textLetterSizePatch } from "@/lib/nameTag";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const RING: [number, number][][] = [
  [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  [[-0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0.2, -0.2]],
];

function tag(withLogo: boolean): WorkplaneShape {
  const base: WorkplaneShape = {
    id: "t", name: "Anna", kind: "text", color: "#fff", x: 0, z: 0, rotation: 0,
    width: 60, depth: 14, height: 1.2, size: 60, text: "Anna",
    ...(withLogo ? { textLogo: { rings: RING, size: 20, place: "left", draw: "with", color: "#f28c28" } } : {}),
  } as WorkplaneShape;
  return { ...base, ...textLetterSizePatch(base, 9) } as WorkplaneShape;
}

function volume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const at = (k: number) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(k) : k);
  let sum = 0;
  for (let k = 0; k < count; k += 3) sum += at(k).dot(at(k + 1).cross(at(k + 2))) / 6;
  return Math.abs(sum);
}

describe("name tag parts (Antigravity round 36)", () => {
  it("draws the key ring ear once on a one-layer tag with a logo: the logo part leaves it out", () => {
    const parts = textLayerShapes(tag(true), [NAME_TAG_LAYERS[0]], [], { side: "right", diameter: 4 });
    const letters = parts.find((part) => part.textLogo?.draw === "without")!;
    const logo = parts.find((part) => part.textLogo?.draw === "only")!;
    expect(letters.textKeyring?.ear).toBe(true);
    expect(logo.textKeyring?.ear).toBe(false);
    // The logo sits on the left; without the ear its part ends well left of the ear on the right.
    const logoBox = new THREE.Box3().setFromBufferAttribute(textFillClosedGeometry(runtime, logo)!.getAttribute("position") as THREE.BufferAttribute);
    const lettersBox = new THREE.Box3().setFromBufferAttribute(textFillClosedGeometry(runtime, letters)!.getAttribute("position") as THREE.BufferAttribute);
    expect(logoBox.max.x + logo.x).toBeLessThan(lettersBox.max.x + letters.x - 5);
  });

  it("keeps the back text of a layer that also has a letter edge", () => {
    // A one-layer tag on its wide base layer, so the back text fits under the letters.
    const layer: TextLayer = { ...NAME_TAG_LAYERS[NAME_TAG_LAYERS.length - 1], edge: { kind: "round", size: 0.3 } };
    const parts = textLayerShapes(tag(false), [layer], [], null, null, { text: "Back", size: 4, depth: 0.4 });
    const carrier = parts.find((part) => part.textBack && !part.textBackFill)!;
    expect(carrier.textEdge).toBeDefined();
    const shown = volume(textDisplayGeometry(carrier));
    const withBack = volume(textFillClosedGeometry(runtime, carrier)!);
    const edgedOnly = volume(textEdgeGeometry(runtime, carrier)!);
    expect(shown).toBeCloseTo(withBack, 3);
    // Before, the layer was drawn as the edge alone, which knows nothing of the back text.
    expect(Math.abs(edgedOnly - shown)).toBeGreaterThan(0.5);
    // And the back text is really cut: the same layer without it holds more.
    const { textBack: _back, ...plain } = carrier;
    const full = textFillClosedGeometry(runtime, plain as WorkplaneShape) ?? textDisplayGeometry({ ...plain, textEdge: undefined } as WorkplaneShape);
    expect(volume(full)).toBeGreaterThan(withBack + 0.1);
  });
});
