// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import manifoldModule from "manifold-3d";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { createKeyholeGeometry, keyholeMeasures } from "@/lib/keyholeShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The keyhole hanger as a shape of its own (Discussion #2788): its body goes into the mesh kernel as a closed solid
 * and cuts the opening, the slot and the chamber behind the lip into a plate; its panel shows the head hole, the slot
 * length, the shank slot, the lip and the depth, and a new head hole keeps how far the head slides.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  runtime = await manifoldModule();
  runtime.setup();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function keyhole(fields: Partial<WorkplaneShape> = {}) {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "keyhole")!;
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
}

function mount(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

/** The keyhole's body as a solid of the mesh kernel. */
function solid(shape: WorkplaneShape) {
  const geometry = createKeyholeGeometry(shape);
  const position = geometry.getAttribute("position");
  const vertProperties = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    vertProperties[i * 3] = position.getX(i);
    vertProperties[i * 3 + 1] = position.getY(i);
    vertProperties[i * 3 + 2] = position.getZ(i);
  }
  const triVerts = new Uint32Array(position.count).map((_, i) => i);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

describe("the keyhole hanger (Discussion #2788)", () => {
  it("is a closed solid for the mesh kernel and cuts the keyhole out of a plate", () => {
    const shape = keyhole();
    const body = solid(shape);
    expect(body.status()).toBe("NoError");
    expect(body.genus()).toBe(0);
    const m = keyholeMeasures(shape);
    // A plate 8 mm thick lying on the bed, the keyhole opening on its underside.
    const plate = runtime.Manifold.cube([40, 8, 40], true).translate([0, 4, 0]);
    const cut = plate.subtract(body);
    expect(cut.volume()).toBeCloseTo(plate.volume() - body.volume(), 3);
    // A section just above the bed shows the opening; one inside the chamber shows the wider room behind the lip.
    // The kernel slices across z; turned a quarter about x, the shape's height (y) runs along z.
    const upright = cut.rotate([90, 0, 0]);
    const areaAt = (y: number) => upright.slice(y).area();
    const plateArea = 40 * 40;
    const openingArea = plateArea - areaAt(m.lip / 2);
    const chamberArea = plateArea - areaAt(m.lip + m.chamber / 2);
    expect(chamberArea).toBeGreaterThan(openingArea + 10);
    expect(areaAt(shape.height + 0.5)).toBeCloseTo(plateArea, 3);
    for (const value of [upright, cut, plate, body]) value.delete();
  });

  it("shows its measures in the panel, with what screw fits", () => {
    const panel = mount(keyhole());
    for (const label of ["Head hole", "Slot length", "Slot for the shank", "Lip", "Depth"]) expect(panel.textContent).toContain(label);
  });

  it("keeps how far the head slides when the head hole changes", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = keyhole();
    const panel = mount(shape, (patch) => patches.push(patch));
    const field = panel.querySelector<HTMLInputElement>('[data-property-id="keyholeHead"] input, input[aria-label="Head hole"]');
    expect(field).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(field!, "10");
      field!.dispatchEvent(new Event("input", { bubbles: true }));
      field!.dispatchEvent(new Event("change", { bubbles: true }));
      field!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      field!.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
    });
    const patch = patches.find((entry) => entry.width !== undefined);
    expect(patch?.width).toBe(10);
    expect(patch?.depth).toBeCloseTo(10 + keyholeMeasures(shape).travel, 9);
  });
});
