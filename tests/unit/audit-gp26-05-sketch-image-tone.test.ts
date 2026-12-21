// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { copySketchSelection, pasteSketchClipboard } from "@/lib/sketchClipboard";
import { imageCropViewBox } from "@/lib/sketchImageTransform";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchImage, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ONE_PIXEL_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof SVGSVGElement !== "undefined") {
    if (!SVGSVGElement.prototype.createSVGPoint) {
      SVGSVGElement.prototype.createSVGPoint = function () {
        return { x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } } as unknown as DOMPoint;
      };
    }
    if (!SVGSVGElement.prototype.getScreenCTM) {
      SVGSVGElement.prototype.getScreenCTM = function () {
        return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; } } as unknown as DOMMatrix;
      };
    }
  }
});

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeImage(overrides: Partial<SketchImage> = {}): SketchImage {
  return {
    id: "img-1",
    name: "photo.png",
    dataUrl: ONE_PIXEL_PNG,
    pixelWidth: 400,
    pixelHeight: 200,
    x: 0,
    z: 0,
    width: 80,
    depth: 40,
    opacity: 0.6,
    lockAspect: true,
    ...overrides,
  };
}

function mountSketch(images: SketchImage[]) {
  const profile: SketchProfile = { points: [], segments: [], images };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: "select" as SketchTool,
      activePointId: null,
      selected: null as SketchSelection,
      measurement: null,
      pendingMeasurementStart: null,
      onPlanePoint: vi.fn(),
      onAddPrimitive: vi.fn(),
      onPointPress: vi.fn(),
      onSelectSegment: vi.fn(),
      onSelectMany: vi.fn(),
      onToggleSelect: vi.fn(),
      onSelectImage: vi.fn(),
      onUpdateImage: vi.fn(),
      onDeleteImage: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
      onMovePoint: vi.fn(),
      onTransformPoints: vi.fn(),
      onMoveHandle: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    }));
  });
  return host;
}

describe("audit gp26-05: sketch image tone filter safety, crop region, duplicate & .lyl round-trip (#2914)", () => {
  it("uses a safe unique filter id even when image.id has CSS/IRI-breaking characters", () => {
    const imgA = makeImage({ id: 'photo (1) "a"#%b', brightness: -0.25, contrast: 1.8 });
    const imgB = makeImage({ id: "photo__1___a___b", brightness: 0.2, contrast: 1.5 });
    const el = mountSketch([imgA, imgB]);
    const filters = [...el.querySelectorAll("g.sketch-reference-images filter")];
    const images = [...el.querySelectorAll("g.sketch-reference-images image")];
    expect(filters).toHaveLength(2);
    expect(images).toHaveLength(2);
    const ids = filters.map((f) => f.getAttribute("id") ?? "");
    for (let i = 0; i < 2; i += 1) {
      expect(ids[i]).toMatch(/^[A-Za-z_][A-Za-z0-9_-]*$/);
      expect(images[i]!.getAttribute("filter")).toBe(`url(#${ids[i]})`);
    }
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("restricts the tone filter region to the visible crop viewBox in userSpaceOnUse", () => {
    const cropped = makeImage({
      id: "cropped-img",
      pixelWidth: 400,
      pixelHeight: 200,
      crop: { left: 0.25, top: 0.5, right: 0.25, bottom: 0.25 },
      brightness: -0.3,
      contrast: 2,
    });
    const el = mountSketch([cropped]);
    const filter = el.querySelector("g.sketch-reference-images filter");
    expect(filter).not.toBeNull();
    const [vx, vy, vw, vh] = imageCropViewBox(cropped);
    expect(filter!.getAttribute("filterUnits")).toBe("userSpaceOnUse");
    expect(Number(filter!.getAttribute("x"))).toBe(vx);
    expect(Number(filter!.getAttribute("y"))).toBe(vy);
    expect(Number(filter!.getAttribute("width"))).toBe(vw);
    expect(Number(filter!.getAttribute("height"))).toBe(vh);
  });

  it("omits the filter when tone is unchanged", () => {
    const plain = makeImage({ id: "plain", brightness: 0, contrast: 1 });
    const el = mountSketch([plain]);
    expect(el.querySelector("g.sketch-reference-images filter")).toBeNull();
    expect(el.querySelector("g.sketch-reference-images image")?.getAttribute("filter")).toBeNull();
  });

  it("preserves brightness and contrast on duplicate and .lyl round trip", async () => {
    const toned = makeImage({ id: "toned", brightness: -0.35, contrast: 2.25 });
    const profile: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "corner" },
        { id: "p2", x: 20, z: 0, mode: "corner" },
        { id: "p3", x: 20, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p1", kind: "line" },
      ],
      images: [toned],
    };
    const copied = copySketchSelection(profile, { kind: "image", id: "toned" });
    expect(copied).not.toBeNull();
    let seq = 0;
    const pasted = pasteSketchClipboard(profile, copied!, { x: 10, z: 10 }, (prefix) => `${prefix}-${++seq}`);
    const dup = pasted.profile.images!.find((img) => img.id !== "toned");
    expect(dup?.brightness).toBe(-0.35);
    expect(dup?.contrast).toBe(2.25);

    const shape = canonicalizeShape({
      id: "sk1",
      name: "Sketched",
      kind: "box",
      color: "#d97706",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
      sketchProfile: profile,
      sketchOperation: "extrude",
    });
    const packed = await exportLylProject({
      projectName: "ToneRoundTrip",
      shapes: [shape],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
      history: [],
      historyIndex: 0,
      placementElevation: 0,
    });
    const restored = await importLylProject(packed);
    const restoredImage = restored.shapes[0]?.sketchProfile?.images?.[0];
    expect(restoredImage?.brightness).toBe(-0.35);
    expect(restoredImage?.contrast).toBe(2.25);
  });
});
