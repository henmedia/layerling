// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { copiedSurfaceTexture, forgetSurfaceTexture, rememberSurfaceTexture, resetSurfaceTextureDefault, saveSurfaceTextureDefault, savedSurfaceTextureDefault, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const body = (id: string): WorkplaneShape => canonicalizeShape({
  id, name: "Box", kind: "box", color: "#b5651d", x: 0, z: 0, elevation: 0,
  size: 40, width: 40, depth: 40, height: 30, rotation: 0,
});
const top = { at: [0, 0, 1] as [number, number, number], normal: [0, 0, 1] as [number, number, number] };
// Richard's bricks in 1:87 (Discussion #2676): 3 mm bricks with a 0.5 mm joint, measured joint to joint.
const h0Bricks = () => normalizeSurfaceTexture({ pattern: "bricks", spacing: 3.5, brickHeight: 1.25, brickJoint: 0.5, brickBond: "flemish", depth: 0.3, faces: [top] });

/** A reload: the session forgets the texture made last; only what the browser keeps stays. */
const reload = () => forgetSurfaceTexture();

// Discussion #2676: a texture saved as the user's own default outlasts a reload, so every new building starts with it.
describe("the saved default texture", () => {
  afterEach(() => {
    resetSurfaceTextureDefault();
    forgetSurfaceTexture();
    window.localStorage.clear();
  });

  it("starts every body without a texture with the saved bricks after a reload, without the faces picked", () => {
    expect(saveSurfaceTextureDefault(h0Bricks())).toBe(true);
    reload();
    const start = surfaceTextureStart();
    expect(start).toMatchObject({ pattern: "bricks", spacing: 3.5, brickHeight: 1.25, brickJoint: 0.5, brickBond: "flemish", depth: 0.3 });
    expect(start.faces).toEqual([]);
  });

  it("starts with it at once in this session too, and has it ready to paste", () => {
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "knurl" }));
    saveSurfaceTextureDefault(h0Bricks());
    expect(surfaceTextureStart().pattern).toBe("bricks");
    expect(copiedSurfaceTexture()?.pattern).toBe("bricks");
  });

  it("gives way to a texture made in between until the editor is closed", () => {
    saveSurfaceTextureDefault(h0Bricks());
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "honeycomb" }));
    expect(surfaceTextureStart().pattern).toBe("honeycomb");
    reload();
    expect(surfaceTextureStart().pattern).toBe("bricks");
  });

  it("goes back to the usual settings when reset, but keeps a texture copied since", () => {
    saveSurfaceTextureDefault(h0Bricks());
    resetSurfaceTextureDefault();
    expect(savedSurfaceTextureDefault()).toBeNull();
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));
    saveSurfaceTextureDefault(h0Bricks());
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "wood" }));
    resetSurfaceTextureDefault();
    expect(copiedSurfaceTexture()?.pattern).toBe("wood");
  });

  it("ignores a stored value that is not a texture", () => {
    window.localStorage.setItem("layerling.editor.surfaceTextureDefault", "[1,2]");
    expect(savedSurfaceTextureDefault()).toBeNull();
    window.localStorage.setItem("layerling.editor.surfaceTextureDefault", "{not json");
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));
  });

  it("says so when the browser will not keep it, and still remembers it for this session", () => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    try {
      expect(saveSurfaceTextureDefault(h0Bricks())).toBe(false);
    } finally {
      Storage.prototype.setItem = setItem;
    }
    expect(savedSurfaceTextureDefault()).toBeNull();
    expect(surfaceTextureStart().pattern).toBe("bricks");
  });
});

describe("the texture card's Save as default and Reset defaults", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    resetSurfaceTextureDefault();
    forgetSurfaceTexture();
    window.localStorage.clear();
  });

  const cardFor = (shape: WorkplaneShape) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(SurfaceTextureCard, {
      shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, open: true, onOpenChange: () => {}, onRemove: () => {},
      onApply: (_settings: SurfaceTextureSettings) => {},
    })));
    const buttons = () => [...container!.querySelectorAll<HTMLButtonElement>(".surface-texture-defaults button")];
    return { save: () => buttons()[0], reset: () => buttons()[1], note: () => container!.querySelector(".surface-texture-defaults + p[role=status]")?.textContent ?? "" };
  };

  it("saves the settings shown and offers Reset only while a default is saved", () => {
    rememberSurfaceTexture(h0Bricks());
    const card = cardFor(body("b1"));
    expect(card.reset().disabled).toBe(true);
    expect(card.save().disabled).toBe(false);
    act(() => card.save().click());
    expect(savedSurfaceTextureDefault()).toMatchObject({ pattern: "bricks", spacing: 3.5, brickJoint: 0.5 });
    // Saved as shown: nothing left to save until a setting changes.
    expect(card.save().disabled).toBe(true);
    expect(card.reset().disabled).toBe(false);
    expect(card.note()).not.toBe("");
    act(() => card.reset().click());
    expect(savedSurfaceTextureDefault()).toBeNull();
    expect(card.reset().disabled).toBe(true);
  });

  it("lets the next body's card start with the saved bricks after a reload", () => {
    saveSurfaceTextureDefault(h0Bricks());
    reload();
    const card = cardFor(body("b2"));
    // The card shows the saved default already, so Save as default has nothing new to keep.
    expect(card.save().disabled).toBe(true);
    expect(card.reset().disabled).toBe(false);
  });
});
