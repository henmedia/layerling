// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import {
  normalizeSurfaceTexture,
  SURFACE_TEXTURE_LIMITS,
  SURFACE_TEXTURE_PATTERNS,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { bytesToBase64 } from "@/lib/surfaceTextureImages";
import {
  forgetSurfaceTexture,
  rememberSurfaceTexture,
  resetSurfaceTextureDefault,
  saveSurfaceTextureDefault,
  savedSurfaceTextureDefault,
  surfaceTextureStart,
} from "@/lib/surfaceTextureMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STORAGE_KEY = "layerling.editor.surfaceTextureDefault";

const body = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({
    id,
    name: "Box",
    kind: "box",
    color: "#b5651d",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });

const tinyOwnImage = () => ({
  width: 2,
  height: 2,
  data: bytesToBase64(new Uint8Array([0, 128, 255, 64])),
  outline: [[0, 0, 8192, 0, 8192, 8192, 0, 8192]],
});

const sampleOutline = [[0, 0, 10, 0, 10, 5, 0, 5]];

describe("audit gp25-09: portable default surface texture normalization and validation", () => {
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

  const renderCard = (shape: WorkplaneShape) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root!.render(
        createElement(SurfaceTextureCard, {
          shape,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          open: true,
          onOpenChange: () => {},
          onRemove: () => {},
          onApply: () => {},
        }),
      ),
    );
    const buttons = () => [...container!.querySelectorAll<HTMLButtonElement>(".surface-texture-defaults button")];
    return {
      save: () => buttons()[0],
      reset: () => buttons()[1],
    };
  };

  it("strips computed textOutline when saving/remembering a default so storage stays small, sameAsDefault holds after apply, and reset clears remembered", () => {
    const preApply = normalizeSurfaceTexture({ pattern: "text", textContent: "H0", textSize: 12 });
    const postApply = normalizeSurfaceTexture({
      pattern: "text",
      textContent: "H0",
      textSize: 12,
      textOutline: sampleOutline,
    });

    // Saving from an applied text body must not persist computed glyph outlines into localStorage.
    expect(saveSurfaceTextureDefault(postApply)).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
    expect(JSON.parse(raw).textOutline).toEqual([]);
    expect(savedSurfaceTextureDefault()?.textOutline).toEqual([]);

    // Resetting after copying an applied text body whose pre-apply settings were saved as default must clear remembered.
    resetSurfaceTextureDefault();
    expect(saveSurfaceTextureDefault(preApply)).toBe(true);
    rememberSurfaceTexture(postApply);
    resetSurfaceTextureDefault();
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));

    // Card on an applied text body with matching saved default disables Save as default despite non-empty textOutline.
    expect(saveSurfaceTextureDefault(preApply)).toBe(true);
    const textured = {
      ...body("b-text"),
      surfaceTexture: postApply,
      edgeTreatmentHistory: [{ feature: { kind: "surfaceTexture" } }],
    } as unknown as WorkplaneShape;
    const card = renderCard(textured);
    expect(card.save().disabled).toBe(true);
    expect(card.reset().disabled).toBe(false);
  });

  it("strips unused imageOwn when saving a non-own-image pattern, while keeping imageOwn for pattern image + image own", () => {
    const own = tinyOwnImage();

    // Own image active: must be preserved across reload.
    const ownTex = normalizeSurfaceTexture({ pattern: "image", image: "own", imageOwn: own, spacing: 25 });
    expect(saveSurfaceTextureDefault(ownTex)).toBe(true);
    forgetSurfaceTexture();
    expect(savedSurfaceTextureDefault()?.image).toBe("own");
    expect(savedSurfaceTextureDefault()?.imageOwn).toEqual(own);

    // Unused imageOwn left behind on another pattern (e.g. bricks after switching from image): must be stripped.
    const bricksWithStaleImage = normalizeSurfaceTexture({ pattern: "bricks", spacing: 4, imageOwn: own });
    expect(saveSurfaceTextureDefault(bricksWithStaleImage)).toBe(true);
    expect(savedSurfaceTextureDefault()?.imageOwn).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}").imageOwn).toBeNull();

    // Fresh bricks card without imageOwn matches the saved bricks default.
    const card = renderCard(body("b-bricks"));
    expect(card.save().disabled).toBe(true);

    // Preset image with leftover imageOwn: must also strip imageOwn.
    const presetWithStaleImage = normalizeSurfaceTexture({ pattern: "image", image: "topography", imageOwn: own });
    act(() => {
      expect(saveSurfaceTextureDefault(presetWithStaleImage)).toBe(true);
    });
    expect(savedSurfaceTextureDefault()?.imageOwn).toBeNull();
  });

  it("rejects non-texture JSON objects in localStorage instead of returning default knurling", () => {
    for (const junk of ["{}", '{"foo":1}', '{"pattern":"notARealPattern"}', '{"pattern":123}', "null", "42"]) {
      window.localStorage.setItem(STORAGE_KEY, junk);
      expect(savedSurfaceTextureDefault(), `junk=${junk}`).toBeNull();
    }
  });

  it("round-trips every one of the 25 texture patterns and all numeric limits idempotently", () => {
    const own = tinyOwnImage();
    for (const pattern of SURFACE_TEXTURE_PATTERNS) {
      const sample: SurfaceTextureSettings = normalizeSurfaceTexture({
        pattern,
        ...(pattern === "image" ? { image: "own", imageOwn: own } : {}),
      });
      expect(saveSurfaceTextureDefault(sample), pattern).toBe(true);
      forgetSurfaceTexture();
      const loaded = savedSurfaceTextureDefault();
      expect(loaded, pattern).toEqual(sample);
      // Saving the same value again produces identical storage and start state.
      const beforeRaw = window.localStorage.getItem(STORAGE_KEY);
      expect(saveSurfaceTextureDefault(loaded!), pattern).toBe(true);
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(beforeRaw);
    }

    // Min and max numeric limits all round-trip cleanly.
    const minPatch: Record<string, unknown> = { pattern: "bricks" };
    const maxPatch: Record<string, unknown> = { pattern: "bricks" };
    for (const [key, [min, max]] of Object.entries(SURFACE_TEXTURE_LIMITS)) {
      minPatch[key] = min;
      maxPatch[key] = max;
    }
    for (const patch of [minPatch, maxPatch]) {
      const expected = normalizeSurfaceTexture(patch);
      expect(saveSurfaceTextureDefault(expected)).toBe(true);
      forgetSurfaceTexture();
      expect(savedSurfaceTextureDefault()).toEqual(expected);
    }
  });
});

describe("Audit gp25-09 review: portable texture is stable and the tab keeps an unused own picture", () => {
  it("gives the same result when run twice on a non-image pattern left on an own picture", async () => {
    const { portableSurfaceTexture } = await import("@/lib/surfaceTextureMemory");
    const start = normalizeSurfaceTexture({ pattern: "image", image: "own", imageOwn: tinyOwnImage() } as Partial<SurfaceTextureSettings>);
    const once = portableSurfaceTexture({ ...start, pattern: "bricks" });
    expect(portableSurfaceTexture(once)).toEqual(once);
    expect(once.imageOwn ?? null).toBeNull();
  });

  it("keeps the own picture in the texture remembered in this tab", async () => {
    const { copiedSurfaceTexture } = await import("@/lib/surfaceTextureMemory");
    const start = normalizeSurfaceTexture({ pattern: "image", image: "own", imageOwn: tinyOwnImage() } as Partial<SurfaceTextureSettings>);
    rememberSurfaceTexture({ ...start, pattern: "bricks" });
    expect(copiedSurfaceTexture()?.imageOwn).toBeTruthy();
    forgetSurfaceTexture();
  });
});
