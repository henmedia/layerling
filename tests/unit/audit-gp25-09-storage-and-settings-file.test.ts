// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import {
  parseSettingsFile,
  readBrowserSettings,
  SETTINGS_FILE_FORMAT,
  SETTINGS_FILE_VERSION,
  settingsFileText,
} from "@/lib/settingsFile";
import { normalizeSurfaceTexture, SURFACE_TEXTURE_DEFAULTS, SURFACE_TEXTURE_LIMITS, SURFACE_TEXTURE_PATTERNS } from "@/lib/surfaceTexture";
import {
  sanitizeStoredSurfaceTextureDefault,
  SURFACE_TEXTURE_DEFAULT_LIMITS,
  SURFACE_TEXTURE_DEFAULT_PATTERNS,
} from "@/lib/surfaceTextureDefaultStorage";
import { bytesToBase64 } from "@/lib/surfaceTextureImages";
import {
  copiedSurfaceTexture,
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

const body = (id: string): WorkplaneShape =>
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
  });

const h0Bricks = () =>
  normalizeSurfaceTexture({
    pattern: "bricks",
    spacing: 3.5,
    brickHeight: 1.25,
    brickJoint: 0.5,
    brickBond: "flemish",
    depth: 0.3,
  });

const tinyOwnImage = () => ({
  width: 2,
  height: 2,
  data: bytesToBase64(new Uint8Array([10, 80, 180, 250])),
  outline: [[0, 0, 8192, 0, 8192, 8192, 0, 8192]],
});

describe("audit gp25-09: default surface texture in settings files and cross-tab sync", () => {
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

  const mountCard = (shape: WorkplaneShape) => {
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

  it("exports and imports the saved default surface texture (including own image), clears on explicit null, and ignores older or malformed files", () => {
    // Empty browser exports explicit null.
    expect(readBrowserSettings({ getItem: () => null }).surfaceTextureDefault).toBeNull();

    // Save H0 bricks default -> export -> clear -> import -> restored identically.
    expect(saveSurfaceTextureDefault(h0Bricks())).toBe(true);
    const exported = browserSettingsFile(new Date("2026-12-21T10:00:00Z"));
    expect(exported.browser.surfaceTextureDefault).toMatchObject({
      pattern: "bricks",
      spacing: 3.5,
      brickHeight: 1.25,
      brickJoint: 0.5,
      brickBond: "flemish",
      depth: 0.3,
    });
    const json = settingsFileText(exported);

    resetSurfaceTextureDefault();
    forgetSurfaceTexture();
    expect(savedSurfaceTextureDefault()).toBeNull();

    const parsed = parseSettingsFile(json);
    expect(parsed).not.toBeNull();
    applySettingsFile(parsed!);
    expect(savedSurfaceTextureDefault()).toEqual(h0Bricks());
    expect(surfaceTextureStart()).toEqual(h0Bricks());

    // Own image default round-trips through settings file export/import too.
    const ownTex = normalizeSurfaceTexture({ pattern: "image", image: "own", imageOwn: tinyOwnImage(), spacing: 30 });
    expect(saveSurfaceTextureDefault(ownTex)).toBe(true);
    const ownJson = settingsFileText(browserSettingsFile(new Date("2026-12-21T10:01:00Z")));
    resetSurfaceTextureDefault();
    forgetSurfaceTexture();
    applySettingsFile(parseSettingsFile(ownJson)!);
    expect(savedSurfaceTextureDefault()).toEqual(ownTex);

    // Importing an older settings file (without surfaceTextureDefault) leaves this browser's default alone.
    expect(saveSurfaceTextureDefault(h0Bricks())).toBe(true);
    const older = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: { theme: "dark" },
      }),
    );
    expect(older!.browser.surfaceTextureDefault).toBeUndefined();
    applySettingsFile(older!);
    expect(savedSurfaceTextureDefault()).toEqual(h0Bricks());

    // Malformed surfaceTextureDefault values are ignored, leaving this browser's default untouched.
    for (const bad of ["bricks", 42, [], {}, { pattern: "bogus" }]) {
      const malformed = parseSettingsFile(
        JSON.stringify({
          format: SETTINGS_FILE_FORMAT,
          version: SETTINGS_FILE_VERSION,
          workspace: {},
          browser: { surfaceTextureDefault: bad },
        }),
      );
      expect(malformed!.browser.surfaceTextureDefault, `bad=${JSON.stringify(bad)}`).toBeUndefined();
      applySettingsFile(malformed!);
      expect(savedSurfaceTextureDefault()).toEqual(h0Bricks());
    }

    // Re-importing the exact same default does not clobber a different texture remembered in this session.
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "wood", spacing: 5 }));
    applySettingsFile(parseSettingsFile(json)!);
    expect(copiedSurfaceTexture()?.pattern).toBe("wood");

    // Explicit surfaceTextureDefault: null clears the saved default while keeping a different session-remembered texture.
    const clearing = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: { surfaceTextureDefault: null },
      }),
    );
    expect(clearing!.browser.surfaceTextureDefault).toBeNull();
    applySettingsFile(clearing!);
    expect(savedSurfaceTextureDefault()).toBeNull();
    expect(copiedSurfaceTexture()?.pattern).toBe("wood");
  });

  it("syncs an open SurfaceTextureCard and remembered state on cross-tab storage events and same-tab settings import", () => {
    const card = mountCard(body("b1"));
    expect(card.reset().disabled).toBe(true);

    // Cross-tab save: another tab saves H0 bricks into localStorage and fires a storage event.
    const bricksJson = JSON.stringify(h0Bricks());
    window.localStorage.setItem(STORAGE_KEY, bricksJson);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, oldValue: null, newValue: bricksJson }));
    });
    expect(card.reset().disabled).toBe(false);
    expect(surfaceTextureStart()).toEqual(h0Bricks());

    // Save default in this tab (so remembered === h0Bricks), then another tab resets it.
    act(() => {
      saveSurfaceTextureDefault(h0Bricks());
    });
    window.localStorage.removeItem(STORAGE_KEY);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, oldValue: bricksJson, newValue: null }));
    });
    expect(card.reset().disabled).toBe(true);
    // Session-remembered texture that came from the deleted default must be forgotten too.
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));

    // Same-tab settings import updates the open card live.
    const imported = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: { surfaceTextureDefault: h0Bricks() },
      }),
    )!;
    act(() => {
      applySettingsFile(imported);
    });
    expect(card.reset().disabled).toBe(false);

    // Cross-tab localStorage.clear() (key === null) clears both card state and matching remembered default.
    act(() => {
      saveSurfaceTextureDefault(h0Bricks());
    });
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(card.reset().disabled).toBe(true);
    expect(surfaceTextureStart()).toEqual(normalizeSurfaceTexture({}));
  });

  it("keeps out-of-range settings file fields clamped and safe when parsed and applied", () => {
    const imported = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: {
          surfaceTextureDefault: {
            pattern: "bricks",
            spacing: 99999,
            depth: -5,
            zoneFrom: 80,
            zoneTo: 20,
            faces: [{ at: [0, 0, 1], normal: [0, 0, 1] }],
            textOutline: [[0, 0, 1, 0, 1, 1]],
            imageOwn: tinyOwnImage(),
          },
        },
      }),
    );
    expect(imported?.browser.surfaceTextureDefault).toBeTruthy();
    expect(imported!.browser.surfaceTextureDefault!.spacing).toBe(SURFACE_TEXTURE_LIMITS.spacing[1]);
    expect(imported!.browser.surfaceTextureDefault!.depth).toBe(SURFACE_TEXTURE_LIMITS.depth[0]);
    expect(imported!.browser.surfaceTextureDefault!.faces).toEqual([]);
    expect(imported!.browser.surfaceTextureDefault!.textOutline).toEqual([]);
    expect(imported!.browser.surfaceTextureDefault!.imageOwn).toBeNull();
    applySettingsFile(imported!);
    const loaded = savedSurfaceTextureDefault()!;
    expect(loaded.pattern).toBe("bricks");
    expect(loaded.spacing).toBe(SURFACE_TEXTURE_LIMITS.spacing[1]);
    expect(loaded.depth).toBe(SURFACE_TEXTURE_LIMITS.depth[0]);
    expect(loaded.zoneFrom).toBe(20);
    expect(loaded.zoneTo).toBe(80);
    expect(loaded.imageOwn).toBeNull();

    // Parity guard: lightweight storage schema stays identical to surfaceTexture.ts and rejects prototype keys.
    expect([...SURFACE_TEXTURE_DEFAULT_PATTERNS]).toEqual([...SURFACE_TEXTURE_PATTERNS]);
    expect(SURFACE_TEXTURE_DEFAULT_LIMITS).toEqual(SURFACE_TEXTURE_LIMITS);
    const polluted = sanitizeStoredSurfaceTextureDefault(
      JSON.parse('{"pattern":"bricks","__proto__":{"polluted":true},"constructor":{"bad":1},"unknownKey":123}'),
    ) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(polluted, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(polluted, "constructor")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(polluted, "unknownKey")).toBe(false);
    expect(Object.keys(SURFACE_TEXTURE_DEFAULTS).length).toBeGreaterThan(0);
  });
});
