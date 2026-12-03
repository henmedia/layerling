// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture, SURFACE_TEXTURE_DEFAULTS, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { forgetSurfaceTexture, rememberSurfaceTexture, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const body = (id: string): WorkplaneShape => canonicalizeShape({
  id, name: "Cylinder", kind: "cylinder", color: "#d97813", x: 0, z: 0, elevation: 0,
  size: 30, width: 30, depth: 30, height: 20, rotation: 0,
});
const top = { at: [0, 0, 1] as [number, number, number], normal: [0, 0, 1] as [number, number, number] };

// Discussion #2281: the settings of a texture stay for the next body, at least until the editor is closed.
describe("the surface texture made last", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    forgetSurfaceTexture();
  });

  /** Opens the card for a body and clicks its button that makes the texture; gives back what the editor was handed. */
  const applyOn = async (shape: WorkplaneShape) => {
    const made: SurfaceTextureSettings[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(SurfaceTextureCard, {
      shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, open: true, onOpenChange: () => {}, onRemove: () => {},
      onApply: (settings: SurfaceTextureSettings) => {
        made.push(settings);
      },
    })));
    const button = container.querySelector<HTMLButtonElement>(".surface-texture-actions button")!;
    await act(async () => button.click());
    act(() => root!.unmount());
    container.remove();
    root = null;
    container = null;
    return made[0];
  };

  it("starts from the defaults while no texture was made", () => {
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));
  });

  it("keeps the pattern and its settings but not the faces, the region or the helper bodies", () => {
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "bricks", spacing: 7, depth: 0.8, faces: [top], masks: [{ mode: "exclude", planes: [1, 0, 0, 5] }] }));
    const start = surfaceTextureStart();
    expect(start.pattern).toBe("bricks");
    expect(start.spacing).toBe(7);
    expect(start.depth).toBe(0.8);
    expect(start.faces).toEqual([]);
    expect(start.masks).toEqual([]);
    expect(start.region).toBeNull();
  });

  it("gives the next body the settings of the texture made on the one before", async () => {
    // c1 carries a honeycomb on its top; "Change texture" makes it again.
    const textured = { ...body("c1"), surfaceTexture: normalizeSurfaceTexture({ pattern: "honeycomb", spacing: 6, depth: 1.2, faces: [top] }), edgeTreatmentHistory: [{ feature: { kind: "surfaceTexture" } }] } as unknown as WorkplaneShape;
    const first = await applyOn(textured);
    expect(first.pattern).toBe("honeycomb");
    // What was made on c1 is what c2 starts with: one click makes the same texture there.
    const second = await applyOn(body("c2"));
    expect(second.pattern).toBe("honeycomb");
    expect(second.spacing).toBe(6);
    expect(second.depth).toBe(1.2);
    // The top picked on c1 is not a face of c2: the texture goes all over it.
    expect(second.faces).toEqual([]);
  });

  it("starts the card from the defaults again once forgotten, as after a reload", async () => {
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "honeycomb" }));
    forgetSurfaceTexture();
    const made = await applyOn(body("c3"));
    expect(made.pattern).toBe(SURFACE_TEXTURE_DEFAULTS.pattern);
  });
});
