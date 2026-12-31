// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatFileSize } from "@/lib/formatFileSize";
import { MAX_LETTER_SIZE } from "@/lib/letterSizeLimits";
import { LYL_CREATED_WITH_VERSION, LYL_MEDIA_TYPE, LYL_THUMBNAIL_FILE, PICTURE_FILE_ACCEPT } from "@/lib/lylConstants";
import { hasThickness, UNION_SKIN_THICKNESS } from "@/lib/manifoldSkin";
import { readMoldSettings, writeMoldSettings } from "@/lib/moldSettings";
import { MOLD_DEFAULTS } from "@/lib/moldTool";
import { capturePointer } from "@/lib/pointerCapture";
import { SHARED_PROJECTS_ENDPOINT } from "@/lib/sharedProjectsEndpoint";
import {
  SHELF_FAILED_MESSAGE,
  SHELF_HEIGHT_MESSAGE,
  SHELF_NEEDS_TOP_MESSAGE,
  SHELF_NOT_STRAIGHT_MESSAGE,
} from "@/lib/shellShelfMessages";
import {
  STACK_FAILED_MESSAGE,
  STACK_NEEDS_TOP_MESSAGE,
  STACK_NOT_STRAIGHT_MESSAGE,
  STACK_TOO_LOW_MESSAGE,
  STACK_WALL_THIN_MESSAGE,
} from "@/lib/shellStackMessages";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { withStencilBridges } from "@/lib/stencilBridgeSection";
import { THREE_MF_MEDIA_TYPE } from "@/lib/threemfMediaType";
import { useAppTheme } from "@/lib/useAppTheme";
import { setAppTheme } from "@/lib/appTheme";
import { useBrandLogoSrc } from "@/lib/useBrandLogoSrc";
import { BRAND_LOGO_DEFAULT, BRAND_LOGO_NEWYEAR, BRAND_LOGO_XMAS } from "@/lib/brandLogo";
import { useConfirmTabClose } from "@/lib/useConfirmTabClose";
import { setConfirmTabClose } from "@/lib/confirmTabClose";
import { useLanguage } from "@/lib/useLanguage";
import { setLanguage } from "@/lib/i18n";
import { usePrinterPlay, usePrinterPlayFor } from "@/lib/usePrinterPlay";
import { setPrinterPlayFor, setPrinterPlayPrinter } from "@/lib/printerPlay";
import { useShapeColors } from "@/lib/useShapeColors";
import { setShapeColors } from "@/lib/shapeColors";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { setSimpleMode } from "@/lib/simpleMode";
import { useSketchViewSlide, SKETCH_DOUBLE_CLICK_PIXELS } from "@/lib/useSketchViewSlide";
import { useToolbarSize } from "@/lib/useToolbarSize";
import { setToolbarSize } from "@/lib/toolbarSize";
import { useViewCubePosition } from "@/lib/useViewCubePosition";
import { setViewCubePosition } from "@/lib/viewCubePosition";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import type { CrossSection } from "manifold-3d";
import type { SketchView } from "@/lib/sketchPointerControls";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(async () => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  setAppTheme("system", false);
  setShapeColors(true);
  setSimpleMode(false);
  setToolbarSize("medium");
  setViewCubePosition("top-left");
  setPrinterPlayPrinter("");
  setPrinterPlayFor("", null);
  await setLanguage("en", false);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("audit gp23-06: moldSettings", () => {
  it("returns fresh mutable arrays on both normal and error paths so MOLD_DEFAULTS is never mutated", () => {
    // Error path (blocked localStorage).
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    const fallback = readMoldSettings();
    expect(fallback).toEqual(MOLD_DEFAULTS);
    expect(fallback.ventsOff).not.toBe(MOLD_DEFAULTS.ventsOff);
    expect(fallback.openings).not.toBe(MOLD_DEFAULTS.openings);
    expect(fallback.slipPlate).not.toBe(MOLD_DEFAULTS.slipPlate);
    fallback.ventsOff.push(1);
    fallback.openings.push({ x: 5, y: 5, kind: "sprue" });
    fallback.slipPlate[0] = 999;
    expect(MOLD_DEFAULTS.ventsOff).toEqual([]);
    expect(MOLD_DEFAULTS.openings).toEqual([]);
    expect(MOLD_DEFAULTS.slipPlate).toEqual([256, 256, 0]);
    getItemSpy.mockRestore();

    // Happy path with empty storage: slipPlate must still be a fresh copy.
    const emptyRead = readMoldSettings();
    expect(emptyRead.slipPlate).not.toBe(MOLD_DEFAULTS.slipPlate);

    // Malformed JSON array in storage is ignored cleanly.
    window.localStorage.setItem("layerling.moldTool", "[1,2,3]");
    expect(readMoldSettings()).toEqual(MOLD_DEFAULTS);

    // writeMoldSettings persists general switches and strips per-master openings/vents/sprue shifts.
    writeMoldSettings({
      ...MOLD_DEFAULTS,
      wall: 8,
      ownOpenings: true,
      ventsOff: [2, 3],
      sprueShiftX: 12,
      sprueShiftY: -4,
      openings: [{ x: 1, y: 2, kind: "vent" }],
    });
    const restored = readMoldSettings();
    expect(restored.wall).toBe(8);
    expect(restored.ownOpenings).toBe(true);
    expect(restored.ventsOff).toEqual([]);
    expect(restored.sprueShiftX).toBe(0);
    expect(restored.sprueShiftY).toBe(0);
    expect(restored.openings).toEqual([]);

    // writeMoldSettings swallows storage errors.
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => writeMoldSettings(MOLD_DEFAULTS)).not.toThrow();
  });
});

describe("audit gp23-06: pure lib helpers and constants", () => {
  it("formatFileSize formats bytes, KB, and MB across thresholds", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(812)).toBe("812 B");
    expect(formatFileSize(1023)).toBe("1023 B");
    expect(formatFileSize(1024)).toBe("1.0 KB");
    expect(formatFileSize(4608)).toBe("4.5 KB");
    expect(formatFileSize(10 * 1024)).toBe("10 KB");
    expect(formatFileSize(12 * 1024)).toBe("12 KB");
    expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
    expect(formatFileSize(10 * 1024 * 1024)).toBe("10 MB");
  });

  it("manifoldSkin detects skins thinner than UNION_SKIN_THICKNESS and accepts solid bodies", () => {
    const fake = (volume: number, surfaceArea: number) => ({ volume: () => volume, surfaceArea: () => surfaceArea }) as unknown as ManifoldSolid;
    expect(UNION_SKIN_THICKNESS).toBe(1e-3);
    // 10x10x10 cube: volume 1000, area 600 -> thickness ~ 3.33 mm.
    expect(hasThickness(fake(1000, 600))).toBe(true);
    expect(hasThickness(fake(-1000, 600))).toBe(true);
    // 10x10 sheet 0.0005 mm thick: volume 0.05, area 200 -> 2*0.05 = 0.1 <= 200 * 1e-3 = 0.2.
    expect(hasThickness(fake(0.05, 200))).toBe(false);
    expect(hasThickness(fake(0, 0))).toBe(false);
    expect(hasThickness(fake(Number.NaN, 100))).toBe(false);
  });

  it("pointerCapture captures when valid and swallows throws or missing elements", () => {
    const capture = vi.fn();
    capturePointer({ setPointerCapture: capture } as unknown as Element, 7);
    expect(capture).toHaveBeenCalledWith(7);

    capturePointer({
      setPointerCapture: () => {
        throw new Error("InvalidPointerId");
      },
    } as unknown as Element, 9);
    expect(() => capturePointer(null, 1)).not.toThrow();
    expect(() => capturePointer(undefined, 1)).not.toThrow();
  });

  it("stencilBridgeSection returns input unchanged for null/no-island sections and tracks created handles on union", () => {
    const created: unknown[] = [];
    const baseSection = {
      toPolygons: () => [[[0, 0], [10, 0], [10, 10], [0, 10]]],
    } as unknown as CrossSection;
    const unionFn = vi.fn(() => ({ tag: "joined" }) as unknown as CrossSection);
    class FakeCrossSection {
      polys: unknown;
      constructor(polys: unknown) {
        this.polys = polys;
      }
      static union = unionFn;
    }
    const runtime = { CrossSection: FakeCrossSection as unknown as Parameters<typeof withStencilBridges>[0]["CrossSection"] };

    expect(withStencilBridges(runtime, baseSection, null, created)).toEqual({ section: baseSection, bridgeCount: 0, unheldCount: 0 });
    expect(created).toEqual([]);

    // Solid outer square without an island needs no bridges.
    const noIslands = withStencilBridges(runtime, baseSection, { width: 2, minPerIsland: 2, inset: 0.2 }, created);
    expect(noIslands.section).toBe(baseSection);
    expect(noIslands.bridgeCount).toBe(0);
    expect(created).toEqual([]);

    // Outer frame (CCW) + hole (CW) + inner island (CCW) requires bridges.
    const withIsland = {
      toPolygons: () => [
        [[0, 0], [40, 0], [40, 40], [0, 40]],
        [[5, 5], [5, 35], [35, 35], [35, 5]],
        [[15, 15], [25, 15], [25, 25], [15, 25]],
      ],
    } as unknown as CrossSection;
    const bridged = withStencilBridges(runtime, withIsland, { width: 2, minPerIsland: 2, inset: 0.2 }, created);
    expect(bridged.bridgeCount).toBeGreaterThan(0);
    expect(bridged.unheldCount).toBe(0);
    expect(created.length).toBe(2);
    expect(unionFn).toHaveBeenCalledTimes(1);

    // If union throws, the already-created bridge section is still recorded in `created` for disposal.
    const createdOnError: unknown[] = [];
    unionFn.mockImplementationOnce(() => {
      throw new Error("union failed");
    });
    expect(() => withStencilBridges(runtime, withIsland, { width: 2, minPerIsland: 2, inset: 0.2 }, createdOnError)).toThrow("union failed");
    expect(createdOnError.length).toBe(1);
  });

  it("exports valid constants and maps every shell shelf/stack error string to a user message", async () => {
    expect(MAX_LETTER_SIZE).toBe(400);
    expect(LYL_CREATED_WITH_VERSION).toMatch(/^\d+\.\d+\.\d+/);
    expect(LYL_MEDIA_TYPE).toBe("application/vnd.layerling.project+zip");
    expect(LYL_THUMBNAIL_FILE).toBe("thumbnail.png");
    expect(PICTURE_FILE_ACCEPT).toContain(".png");
    expect(THREE_MF_MEDIA_TYPE).toBe("model/3mf");
    expect(["store.php", "/api/shared-projects"]).toContain(SHARED_PROJECTS_ENDPOINT);

    await setLanguage("de", false);
    const allMessages = [
      SHELF_NEEDS_TOP_MESSAGE,
      SHELF_HEIGHT_MESSAGE,
      SHELF_NOT_STRAIGHT_MESSAGE,
      SHELF_FAILED_MESSAGE,
      STACK_NEEDS_TOP_MESSAGE,
      STACK_WALL_THIN_MESSAGE,
      STACK_TOO_LOW_MESSAGE,
      STACK_NOT_STRAIGHT_MESSAGE,
      STACK_FAILED_MESSAGE,
    ];
    for (const raw of allMessages) {
      const userMsg = cadModifierUserErrorMessage(raw);
      expect(userMsg).toBeTruthy();
      expect(userMsg).not.toBe(raw);
    }
  });
});

describe("audit gp23-06: React store hooks and view slide hook", () => {
  it("subscribes to store changes and renders cleanly on server (SSR)", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let snapshot: Record<string, unknown> = {};

    function Probe() {
      const theme = useAppTheme();
      const confirmClose = useConfirmTabClose();
      const lang = useLanguage();
      const play = usePrinterPlay();
      const playFor = usePrinterPlayFor("bambu-a1");
      const shapeColors = useShapeColors();
      const simpleMode = useSimpleMode();
      const toolbarSize = useToolbarSize();
      const viewCube = useViewCubePosition();
      snapshot = { theme, confirmClose, lang, play, playFor, shapeColors, simpleMode, toolbarSize, viewCube };
      return createElement("div", null, `${theme}|${lang}|${toolbarSize}|${viewCube}`);
    }

    // SSR snapshot check via renderToString.
    const html = renderToString(createElement(Probe));
    expect(html).toContain("system|en|medium|top-left");

    await act(async () => {
      root.render(createElement(Probe));
    });

    await act(async () => {
      setAppTheme("graphite", false);
      setConfirmTabClose(true);
      setShapeColors(false);
      setSimpleMode(true);
      setToolbarSize("large");
      setViewCubePosition("bottom-right");
      setPrinterPlayPrinter("bambu-a1");
      setPrinterPlayFor("", 0.15);
      setPrinterPlayFor("bambu-a1", 0.25);
      await setLanguage("de", false);
    });

    expect(snapshot.theme).toBe("graphite");
    expect(snapshot.confirmClose).toBe(true);
    expect(snapshot.lang).toBe("de");
    expect(snapshot.play).toBe(0.25);
    expect(snapshot.playFor).toEqual({ play: 0.25, source: "printer" });
    expect(snapshot.shapeColors).toBe(false);
    expect(snapshot.simpleMode).toBe(true);
    expect(snapshot.toolbarSize).toBe("large");
    expect(snapshot.viewCube).toBe("bottom-right");

    // Clearing printer's own play falls back to general play.
    await act(async () => {
      setPrinterPlayFor("bambu-a1", null);
    });
    expect(snapshot.playFor).toEqual({ play: 0.15, source: "general" });

    await act(async () => {
      root.unmount();
    });
  });

  it("useBrandLogoSrc starts with default logo on SSR and switches seasonally on Dec 1-30 and Dec 31-Jan 1", async () => {
    vi.useFakeTimers();
    const cases: Array<[Date, string]> = [
      [new Date(2026, 11, 20, 12, 0, 0), BRAND_LOGO_XMAS],
      [new Date(2026, 11, 30, 23, 59, 59), BRAND_LOGO_XMAS],
      [new Date(2026, 11, 31, 0, 0, 0), BRAND_LOGO_NEWYEAR],
      [new Date(2027, 0, 1, 12, 0, 0), BRAND_LOGO_NEWYEAR],
      [new Date(2027, 0, 2, 0, 0, 0), BRAND_LOGO_DEFAULT],
    ];
    for (const [date, expected] of cases) {
      vi.setSystemTime(date);
      let latest = "";
      function Probe() {
        latest = useBrandLogoSrc();
        return createElement("img", { src: latest });
      }
      expect(renderToString(createElement(Probe))).toContain(BRAND_LOGO_DEFAULT);

      const host = document.createElement("div");
      document.body.append(host);
      const root = createRoot(host);
      await act(async () => {
        root.render(createElement(Probe));
      });
      expect(latest).toBe(expected);
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("useSketchViewSlide eases pan to target, preserves zoom, handles negative rAF delta, and cancels on stop/unmount", async () => {
    expect(SKETCH_DOUBLE_CLICK_PIXELS).toBe(5);
    let view: SketchView = { pan: { x: 0, z: 0 }, zoom: 2.5 };
    const setView = vi.fn((updater: SketchView | ((prev: SketchView) => SketchView)) => {
      view = typeof updater === "function" ? updater(view) : updater;
    });

    const callbacks = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      callbacks.delete(id);
    });
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    vi.spyOn(performance, "now").mockReturnValue(1000);

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let controls!: ReturnType<typeof useSketchViewSlide>;

    function Probe() {
      controls = useSketchViewSlide(setView as unknown as Parameters<typeof useSketchViewSlide>[0]);
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });

    controls.slideTo({ x: 0, z: 0 }, { x: 100, z: 50 });
    expect(callbacks.size).toBe(1);

    // Frame with timestamp earlier than startedAt clamps progress to 0 (no backward jump).
    const firstId = [...callbacks.keys()][0];
    const firstCb = callbacks.get(firstId)!;
    callbacks.delete(firstId);
    firstCb(995);
    expect(view).toEqual({ pan: { x: 0, z: 0 }, zoom: 2.5 });

    // Simulate user zooming mid-slide, then finish slide.
    view = { ...view, zoom: 4 };
    const secondId = [...callbacks.keys()][0];
    const secondCb = callbacks.get(secondId)!;
    callbacks.delete(secondId);
    secondCb(1500);
    expect(view).toEqual({ pan: { x: 100, z: 50 }, zoom: 4 });
    expect(callbacks.size).toBe(0);

    // Unmount cancels any active slide frame.
    controls.slideTo({ x: 0, z: 0 }, { x: 10, z: 10 });
    expect(callbacks.size).toBe(1);
    await act(async () => {
      root.unmount();
    });
    expect(cancelSpy).toHaveBeenCalled();
  });
});
