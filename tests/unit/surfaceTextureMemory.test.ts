// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture, SURFACE_TEXTURE_DEFAULTS, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { copiedSurfaceTexture, forgetSurfaceTexture, onSurfaceTextureRemembered, pastedSurfaceTexture, rememberSurfaceTexture, surfaceTextureClipboardKey, surfaceTexturePasteLayers, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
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

// Discussion #2333: the texture of one body copied onto another that has a texture of its own already, like a format painter.
describe("copying a surface texture onto a textured body", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    forgetSurfaceTexture();
  });
  const side = { at: [1, 0, 0.5] as [number, number, number], normal: [1, 0, 0] as [number, number, number] };
  const textured = (id: string, settings: Partial<SurfaceTextureSettings>) =>
    ({ ...body(id), surfaceTexture: normalizeSurfaceTexture(settings), edgeTreatmentHistory: [{ feature: { kind: "surfaceTexture" } }] }) as unknown as WorkplaneShape;

  /** Shows the card of `shape` and gives back what the editor is handed when a texture is made. */
  const cardFor = (shape: WorkplaneShape) => {
    const made: SurfaceTextureSettings[][] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(SurfaceTextureCard, {
      shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, open: true, onOpenChange: () => {}, onRemove: () => {},
      onApply: (settings: SurfaceTextureSettings, layers?: SurfaceTextureSettings[]) => {
        made.push([settings, ...(layers ?? [])]);
      },
    })));
    const button = (label: string) => [...container!.querySelectorAll<HTMLButtonElement>(".surface-texture-copy button")].find((one) => one.textContent === label)!;
    return { made, copy: button("Copy texture"), paste: button("Paste texture") };
  };
  const close = () => {
    act(() => root!.unmount());
    container!.remove();
    root = null;
    container = null;
  };

  it("takes the pattern and its settings but keeps the place of the body's own texture", () => {
    const own = normalizeSurfaceTexture({ pattern: "knurl", exceptFaces: [side], masks: [{ mode: "exclude", planes: [1, 0, 0, 5] }] });
    const pasted = pastedSurfaceTexture(own, normalizeSurfaceTexture({ pattern: "roof", spacing: 9, depth: 0.7, faces: [side] }));
    expect(pasted.pattern).toBe("roof");
    expect(pasted.spacing).toBe(9);
    expect(pasted.depth).toBe(0.7);
    // The body's texture went everywhere but the side its second layer takes: so does the pasted one.
    expect(pasted.faces).toEqual([]);
    expect(pasted.exceptFaces).toEqual([side]);
    expect(pasted.masks).toEqual(own.masks);
  });

  it("copies on one body and pastes on another with one click each", async () => {
    // r1 carries slates, r2 knurling on its top.
    const from = cardFor(textured("r1", { pattern: "roof", spacing: 8, depth: 0.9, faces: [side] }));
    expect(from.paste.disabled).toBe(true);
    act(() => from.copy.click());
    expect(container!.textContent).toContain("copied");
    expect(copiedSurfaceTexture()?.pattern).toBe("roof");
    close();
    const onto = cardFor(textured("r2", { pattern: "knurl", faces: [top] }));
    expect(onto.paste.disabled).toBe(false);
    await act(async () => onto.paste.click());
    // r2 is made again at once: the slates of r1 with their settings, on the top r2 had its own texture on.
    expect(onto.made).toHaveLength(1);
    const [made] = onto.made[0];
    expect(made.pattern).toBe("roof");
    expect(made.spacing).toBe(8);
    expect(made.depth).toBe(0.9);
    expect(made.faces).toEqual([top]);
  });

  it("lets the Paste button work at once when a texture is copied from a key while the card is open", () => {
    const card = cardFor(textured("k1", { pattern: "knurl" }));
    expect(card.paste.disabled).toBe(true);
    act(() => rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "bricks" })));
    expect(card.paste.disabled).toBe(false);
  });

  it("has nothing to paste while no texture was copied or made", () => {
    const card = cardFor(textured("r3", { pattern: "knurl" }));
    expect(card.paste.disabled).toBe(true);
    expect(card.made).toHaveLength(0);
  });
});

// Discussion #2333: pasting from a key or the menu at the pointer, onto bodies with or without a texture of their own.
describe("pasting a copied texture without the card", () => {
  afterEach(() => forgetSurfaceTexture());
  const side = { at: [1, 0, 0.5] as [number, number, number], normal: [1, 0, 0] as [number, number, number] };

  it("gives a body without a texture the copied one on all its faces", () => {
    const copied = normalizeSurfaceTexture({ pattern: "roof", spacing: 8, faces: [top], masks: [{ mode: "exclude", planes: [1, 0, 0, 5] }] });
    const layers = surfaceTexturePasteLayers({}, copied);
    expect(layers).toHaveLength(1);
    expect(layers[0]).toMatchObject({ pattern: "roof", spacing: 8, faces: [], exceptFaces: [], region: null, masks: [] });
  });

  it("keeps a textured body's place and its further layers", () => {
    const own = normalizeSurfaceTexture({ pattern: "knurl", faces: [side] });
    const more = normalizeSurfaceTexture({ pattern: "grooves", faces: [top] });
    const layers = surfaceTexturePasteLayers({ surfaceTexture: own, surfaceTextureLayers: [more] }, normalizeSurfaceTexture({ pattern: "bricks", depth: 0.7 }));
    expect(layers.map((layer) => layer.pattern)).toEqual(["bricks", "grooves"]);
    expect(layers[0].faces).toEqual([side]);
    expect(layers[0].depth).toBe(0.7);
    expect(layers[1].faces).toEqual([top]);
  });

  it("tells who listens when another texture is copied, and stops when asked", () => {
    const heard: (string | undefined)[] = [];
    const stop = onSurfaceTextureRemembered(() => heard.push(copiedSurfaceTexture()?.pattern));
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "bark" }));
    forgetSurfaceTexture();
    stop();
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "wood" }));
    expect(heard).toEqual(["bark", undefined]);
  });

  it("reads Alt+C, Alt+V and Alt+X, also by the key's place, and nothing else", () => {
    const press = (over: Partial<KeyboardEvent>) => ({ key: "", code: "", ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, ...over }) as KeyboardEvent;
    expect(surfaceTextureClipboardKey(press({ key: "c", code: "KeyC" }))).toBe("copy");
    expect(surfaceTextureClipboardKey(press({ key: "v", code: "KeyV" }))).toBe("paste");
    // Option+C on a Mac writes "ç", Option+V "√".
    expect(surfaceTextureClipboardKey(press({ key: "ç", code: "KeyC" }))).toBe("copy");
    expect(surfaceTextureClipboardKey(press({ key: "√", code: "KeyV" }))).toBe("paste");
    expect(surfaceTextureClipboardKey(press({ key: "v", code: "KeyV", altKey: false }))).toBeNull();
    expect(surfaceTextureClipboardKey(press({ key: "v", code: "KeyV", ctrlKey: true }))).toBeNull();
    expect(surfaceTextureClipboardKey(press({ key: "V", code: "KeyV", shiftKey: true }))).toBeNull();
    // Alt+X takes the texture off (Discussion #2333); Option+X on a Mac writes "≈".
    expect(surfaceTextureClipboardKey(press({ key: "x", code: "KeyX" }))).toBe("remove");
    expect(surfaceTextureClipboardKey(press({ key: "≈", code: "KeyX" }))).toBe("remove");
    expect(surfaceTextureClipboardKey(press({ key: "x", code: "KeyX", altKey: false }))).toBeNull();
    expect(surfaceTextureClipboardKey(press({ key: "x", code: "KeyX", ctrlKey: true }))).toBeNull();
    expect(surfaceTextureClipboardKey(press({ key: "z", code: "KeyZ" }))).toBeNull();
  });

});
