import * as THREE from "three";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textDisplayGeometry } from "@/lib/textFill";
import { DEFAULT_TEXT_LAYERS, textLayerShapes, textLayersOf } from "@/lib/textLayers";
import { minTagCableGrip, MIN_TAG_CABLE_GRIP, MAX_TAG_CABLE_DIAMETER, MIN_TAG_CABLE_DIAMETER, normalizeTagCable, TAG_CABLE_ROOF, tagCableOpening, tagCableOutline, tagCableThickness } from "@/lib/tagCable";
import { textLetterOffset } from "@/lib/textGeometry";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { nameTagSource, nameTagsFor, textLayerStack } from "@/lib/editorTextTags";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { TagCable, WorkplaneShape } from "@/types/layerling";

// A cable channel along a name tag's underside (Discussion #2887): the tag is pressed onto a USB or network cable.
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function text(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "t", name: "Tag", kind: "text", color: "#fff", x: 0, z: 0, rotation: 0, width: 60, depth: 14, height: 1.2, size: 60, text: "Anna", ...overrides };
}

/** A geometry as a solid in its own frame. */
function solidOf(geometry: THREE.BufferGeometry): Manifold {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertProperties = new Float32Array(position.count * 3);
  for (let vertex = 0; vertex < position.count; vertex += 1) vertProperties.set([position.getX(vertex), position.getY(vertex), position.getZ(vertex)], vertex * 3);
  const count = index ? index.count : position.count;
  const triVerts = new Uint32Array(count);
  for (let corner = 0; corner < count; corner += 1) triVerts[corner] = index ? index.getX(corner) : corner;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

/** How much of the solid lies in a small cube round a point. */
function materialAt(solid: Manifold, point: [number, number, number], half = 0.15) {
  const probe = runtime.Manifold.cube([2 * half, 2 * half, 2 * half], true).translate(point);
  const inside = solid.intersect(probe);
  const volume = inside.volume();
  probe.delete();
  inside.delete();
  return volume;
}

const USB: TagCable = { diameter: 4, grip: 0.8, play: 0.2 };
const UTP: TagCable = { diameter: 6, grip: 1, play: 0.2 };

describe("the channel's section", () => {
  it("keeps values in range and refuses broken ones", () => {
    expect(normalizeTagCable({ diameter: 40, grip: 9, play: 0.2 })).toEqual({ diameter: 10, grip: 3.3, play: 0.2 });
    expect(normalizeTagCable({ diameter: 6 })).toBeNull();
    expect(normalizeTagCable(null)).toBeNull();
  });

  it("turns its edges in under the cable by 30 degrees at least, at the smallest grip (a test print: less does not hold)", () => {
    expect(normalizeTagCable({ diameter: 5.2, grip: 0.2, play: 0.2 })!.grip).toBe(MIN_TAG_CABLE_GRIP);
    // A thick cable takes more: a 10 mm one at least 1.2 mm.
    expect(minTagCableGrip(10, 0.2)).toBe(1.2);
    for (const diameter of [MIN_TAG_CABLE_DIAMETER, 4, 5.2, 6.5, MAX_TAG_CABLE_DIAMETER]) {
      for (const play of [0, 0.2, 0.4]) {
        const cable = normalizeTagCable({ diameter, grip: 0, play })!;
        const radius = (diameter + play) / 2;
        const half = tagCableOpening(cable) / 2;
        // The circle's tangent where it meets the underside, measured from upright.
        const tilt = (Math.asin(Math.sqrt(radius * radius - half * half) / radius) * 180) / Math.PI;
        expect(tilt).toBeGreaterThanOrEqual(30 - 1e-6);
      }
    }
  });

  it("opens in the underside narrower than the cable, and ends in a 45 degree point", () => {
    for (const cable of [USB, UTP]) {
      expect(tagCableOpening(cable)).toBeCloseTo(cable.diameter - cable.grip, 9);
      const outline = tagCableOutline(cable);
      const top = Math.max(...outline.map(([, y]) => y));
      expect(tagCableThickness(cable)).toBeCloseTo(top + TAG_CABLE_ROOF, 3);
      // Below the point the sides fall at 45 degrees: the point's two neighbours lie 45 degrees down from it.
      const apex = outline.findIndex(([, y]) => y === top);
      for (const neighbour of [outline[(apex + 1) % outline.length], outline[(apex + outline.length - 1) % outline.length]]) {
        expect(Math.abs(Math.abs(neighbour[0]) - (top - neighbour[1]))).toBeLessThan(1e-9);
      }
    }
  });
});

describe("a name tag with a cable channel", () => {
  it("makes the bottom layer thick enough, keeps the channel on it alone and reads it back", () => {
    const parts = textLayerShapes(text({ textCable: UTP }), [...DEFAULT_TEXT_LAYERS]);
    const bottom = parts[parts.length - 1];
    expect(bottom.height).toBeCloseTo(tagCableThickness(UTP), 3);
    expect(bottom.textCable).toEqual(UTP);
    expect(parts.slice(0, -1).every((part) => !part.textCable)).toBe(true);
    // The layers above stand on the thicker bottom layer.
    expect(parts[parts.length - 2].elevation).toBeCloseTo(bottom.height, 3);
    const stack = textLayersOf(parts)!;
    expect(stack.source.textCable).toEqual(UTP);
    expect(stack.layers[stack.layers.length - 1].height).toBeCloseTo(tagCableThickness(UTP), 3);
    // Without a channel the stack has none.
    expect(textLayersOf(textLayerShapes(text(), [...DEFAULT_TEXT_LAYERS]))!.source.textCable).toBeUndefined();
  });

  it("leaves a bottom layer that is already thick enough as it is", () => {
    const layers = DEFAULT_TEXT_LAYERS.map((layer, index) => (index === DEFAULT_TEXT_LAYERS.length - 1 ? { ...layer, height: 8 } : layer));
    const parts = textLayerShapes(text({ textCable: USB }), layers);
    expect(parts[parts.length - 1].height).toBe(8);
  });

  it("cuts no channel into curved or upright letters, but keeps it for when they are straight again", () => {
    for (const overrides of [{ textCurved: true, textRadius: 30 }, { textVertical: true }]) {
      const parts = textLayerShapes(text({ textCable: USB, ...overrides }), [...DEFAULT_TEXT_LAYERS]);
      const bottom = parts[parts.length - 1];
      expect(bottom.height).toBe(DEFAULT_TEXT_LAYERS[DEFAULT_TEXT_LAYERS.length - 1].height);
      const cut = textDisplayGeometry(bottom);
      const plain = textDisplayGeometry({ ...bottom, textCable: undefined });
      expect(cut.getAttribute("position").count).toBe(plain.getAttribute("position").count);
      expect(textLayersOf(parts)!.source.textCable).toEqual(USB);
    }
  });

  it("cuts the channel all along the bottom layer, under the letters' middle, open in the underside", () => {
    for (const cable of [USB, UTP]) {
      for (const [overrides, keyring] of [[{}, null], [{ textPlate: true }, null], [{}, { side: "top" as const, diameter: 5 }]] as const) {
        const parts = textLayerShapes(text({ textCable: cable, ...overrides }), [...DEFAULT_TEXT_LAYERS], [], keyring);
        const bottom = parts[parts.length - 1];
        const geometry = textDisplayGeometry(bottom);
        const solid = solidOf(geometry);
        expect(solid.status()).toBe("NoError");
        const plain = solidOf(textDisplayGeometry({ ...bottom, textCable: undefined }));
        expect(solid.volume()).toBeLessThan(plain.volume() - 1);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        const across = textLetterOffset(bottom).z;
        const radius = (cable.diameter + cable.play) / 2;
        const opening = cable.diameter - cable.grip;
        const middle = Math.sqrt(radius * radius - (opening / 2) ** 2);
        let checked = 0;
        for (let step = 1; step < 20; step += 1) {
          const x = box.min.x + ((box.max.x - box.min.x) * step) / 20;
          // Only where the layer itself reaches across the channel's whole height.
          if (materialAt(plain, [x, box.min.y + middle, across]) <= 0 || materialAt(plain, [x, box.min.y + 0.1, across], 0.08) <= 0) continue;
          checked += 1;
          // Empty in the channel's middle and at its opening, solid in the roof over its point.
          expect(materialAt(solid, [x, box.min.y + middle, across])).toBeLessThan(1e-6);
          expect(materialAt(solid, [x, box.min.y + 0.1, across], 0.08)).toBeLessThan(1e-6);
          if (materialAt(plain, [x, box.min.y + tagCableThickness(cable) - TAG_CABLE_ROOF / 2, across]) > 0) {
            expect(materialAt(solid, [x, box.min.y + tagCableThickness(cable) - TAG_CABLE_ROOF / 2, across])).toBeGreaterThan(0);
          }
          // Beside the opening the layer is left as it was.
          const beside: [number, number, number] = [x, box.min.y + 0.2, across + opening / 2 + 0.5];
          expect(materialAt(solid, beside, 0.1)).toBeCloseTo(materialAt(plain, beside, 0.1), 6);
        }
        expect(checked).toBeGreaterThan(4);
        solid.delete();
        plain.delete();
      }
    }
  });

  it("is kept through saving and opening, and refused when broken", async () => {
    const parts = textLayerShapes(text({ textCable: UTP }), [...DEFAULT_TEXT_LAYERS]);
    const input = (shapes: WorkplaneShape[]) => ({
      projectId: "project-cable", projectName: "Cable", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const stack = textLayersOf((await importLylProject(await exportLylProject(input(parts)))).shapes)!;
    expect(stack.source.textCable).toEqual(UTP);
    const broken = parts.map((part) => (part.textCable ? { ...part, textCable: { diameter: "6" } as unknown as TagCable } : part));
    await expect(importLylProject(await exportLylProject(input(broken)))).rejects.toThrow(/textCable/);
  });

  it("is switched on and off through the card's source, and every tag of a name list has it", () => {
    const stack = textLayersOf(textLayerShapes(text(), [...DEFAULT_TEXT_LAYERS]))!;
    const on = nameTagSource(stack.source, { cable: USB });
    expect(on.textCable).toEqual(USB);
    expect(nameTagSource(on, { cable: null }).textCable).toBeUndefined();
    const tags = nameTagsFor({ ...stack, source: on }, ["Anna", "Bob"], 5, { id: "first", ids: [] });
    expect(tags).toHaveLength(2);
    for (const tag of tags) expect(textLayerStack(tag)!.source.textCable).toEqual(USB);
  });
});
