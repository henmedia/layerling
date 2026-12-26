// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { meshForShape } from "@/lib/editorMeshCore";
import { clipboardShape, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets, type ShapeCustomization } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { createThreadGeometry, threadFootprintPatch, threadSettings } from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "thread")!;
const make = (custom: ShapeCustomization = {}) => makeShapeFromAsset(asset, { x: 0, z: 0 }, custom);

/** The same thread as a design of 1.214.0 has it: 48 columns and no mark. */
function saved(shape: WorkplaneShape, quality = 48): WorkplaneShape {
  const { threadQualityAuto: _dropped, ...rest } = shape;
  return canonicalizeShape({ ...rest, threadQuality: quality } as WorkplaneShape);
}

function solid(shape: WorkplaneShape) {
  const geometry = createThreadGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(position.array),
    triVerts: index ? new Uint32Array(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
  });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

/** What a rod and its nut share while the rod is screwed on through one facet, mm³: 0 when it turns freely. */
function overlap(custom: ShapeCustomization, before = false) {
  const settings = { ...custom, threadClearance: 0.2 };
  const pair = [make({ ...settings, threadRole: "rod", height: 14 }), make({ ...settings, threadRole: "nut", height: 14 })].map((shape) => before ? saved(shape) : shape);
  const [rod, nut] = pair.map(solid);
  const pitch = threadSettings(pair[0]).pitch;
  // One of the two turning senses is the thread's own (the other drives it into the flanks): the freer one counts.
  return Math.min(...[1, -1].map((sense) => Math.max(...[0, 1, 2, 3].map((step) => {
    const turn = (step / 4) * (360 / threadSettings(pair[0]).quality);
    return rod.rotate([0, sense * turn, 0]).translate([0, (pitch * turn) / 360, 0]).intersect(nut).volume();
  }))));
}

describe("a new thread from 60 mm turns freely in its nut", () => {
  it.each<[string, ShapeCustomization]>([
    ["V 60", { threadDiameter: 60, threadPitch: 3 }],
    ["V 100", { threadDiameter: 100, threadPitch: 3 }],
    ["V 160", { threadDiameter: 160, threadPitch: 3 }],
    ["trapezoid 100", { threadDiameter: 100, threadPitch: 6, threadProfile: "trapezoidal" }],
    ["trapezoid 160", { threadDiameter: 160, threadPitch: 6, threadProfile: "trapezoidal" }],
  ])("%s", (_name, custom) => {
    expect(overlap(custom)).toBeLessThan(1e-3);
  });

  it("which one saved with 48 columns does not from about 95 mm", () => {
    expect(overlap({ threadDiameter: 160, threadPitch: 3 }, true)).toBeGreaterThan(1);
  });
});

describe("the quality of a new thread follows its diameter until one is chosen", () => {
  it("starts with 48 below 60 mm and 96 from there, rod, screw, nut and bore alike", () => {
    for (const threadRole of ["rod", "screw", "nut", "bore"] as const) {
      expect(make({ threadRole })).toMatchObject({ threadQuality: 48, threadQualityAuto: true });
      expect(make({ threadRole, threadDiameter: 59.9 }).threadQuality).toBe(48);
      expect(make({ threadRole, threadDiameter: 60 }).threadQuality).toBe(96);
    }
    expect(make({ threadDiameter: 80, threadQuality: 48 })).toMatchObject({ threadQuality: 48, threadQualityAuto: false });
  });

  it("follows a thread made larger or smaller, by its field, its handles or in a group", () => {
    const small = make({ threadDiameter: 40, threadPitch: 3 });
    // The box goes with the diameter, as the panel and the AI tool set it: alone, it would read as pulled back.
    const { width, depth } = make({ threadDiameter: 80, threadPitch: 3 });
    const large = canonicalizeShape({ ...small, threadDiameter: 80, width, depth });
    expect(large.threadDiameter).toBe(80);
    expect(large.threadQuality).toBe(96);
    expect(canonicalizeShape({ ...large, threadDiameter: 40, width: small.width, depth: small.depth }).threadQuality).toBe(48);
    const pulled = canonicalizeShape({ ...small, width: small.width! * 2, depth: small.depth! * 2 });
    expect(pulled.threadDiameter).toBeGreaterThan(60);
    expect(pulled.threadQuality).toBe(96);
    expect(threadFootprintPatch(pulled).threadQuality).toBe(96);
  });

  it("leaves a chosen quality and a saved thread alone, however they are resized or copied", () => {
    for (const start of [make({ threadDiameter: 40, threadPitch: 3, threadQuality: 48 }), saved(make({ threadDiameter: 40, threadPitch: 3 }))]) {
      const pulled = canonicalizeShape({ ...start, width: start.width! * 2, depth: start.depth! * 2 });
      expect(pulled.threadDiameter).toBeGreaterThan(60);
      expect(pulled.threadQuality).toBe(48);
      expect(pulled.threadQualityAuto).toBe(start.threadQualityAuto);
      expect(clipboardShape(start)?.threadQualityAuto).toBe(start.threadQualityAuto);
      expect(threadSettings(pulled).quality).toBe(48);
    }
    expect(clipboardShape(make())?.threadQualityAuto).toBe(true);
  });

  it("draws, exports and compares by the same columns", () => {
    const large = make({ threadDiameter: 80, threadPitch: 3 });
    const old = saved(large);
    expect(meshForShape(large).vertices.length).toBeGreaterThan(1.8 * meshForShape(old).vertices.length);
    expect(meshForShape(large).vertices.length).toBe(meshForShape({ ...old, threadQuality: 96 }).vertices.length);
    expect(shapeGeometrySignature(large)).not.toBe(shapeGeometrySignature(old));
    expect(workplaneShapesEqual(large, { ...large, threadQualityAuto: false })).toBe(false);
    expect(JSON.stringify(cadModifierProfileForShape(large))).toBe(JSON.stringify(cadModifierProfileForShape({ ...old, threadQuality: 96 })));
  });

  it("is no default of its own, unless it was chosen", () => {
    const quality = (shape: WorkplaneShape) => shapeDefaultsFromShape(shape)?.threadQuality;
    expect(quality(make({ threadDiameter: 80 }))).toBeUndefined();
    expect(quality(saved(make({ threadDiameter: 80 })))).toBeUndefined();
    expect(quality(make({ threadDiameter: 80, threadQuality: 48 }))).toBe(48);
    expect(quality(make({ threadDiameter: 80, threadQuality: 72 }))).toBe(72);
    expect(quality(saved(make({ threadDiameter: 80 }), 72))).toBe(72);
    expect(quality(make({ threadQuality: 48 }))).toBeUndefined();
  });
});

describe("the panel and the AI tool", () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  let latest: WorkplaneShape;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  function open(start: WorkplaneShape) {
    function Panel() {
      const [shape, setShape] = useState(start);
      latest = shape;
      return createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        proportionLock: false,
        onProportionLockChange: vi.fn(),
        onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) =>
          setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, false, null) } as WorkplaneShape)),
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
      });
    }
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(createElement(Panel)));
  }

  const row = (id: string) => host!.querySelector<HTMLElement>(`label.range-property[data-property="${id}"]`)!;
  function type(id: string, value: string) {
    const input = row(id).querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => input.blur());
  }

  it("follow a new thread's diameter, keep a chosen quality and follow it again once the diameter's own is set", () => {
    open(make({ threadDiameter: 40, threadPitch: 3 }));
    type("diameter", "80");
    expect(latest).toMatchObject({ threadDiameter: 80, threadQuality: 96, threadQualityAuto: true });
    type("quality", "72");
    expect(latest).toMatchObject({ threadQuality: 72, threadQualityAuto: false });
    type("diameter", "90");
    expect(latest.threadQuality).toBe(72);
    type("quality", "96");
    expect(latest).toMatchObject({ threadQuality: 96, threadQualityAuto: true });
    type("diameter", "40");
    expect(latest.threadQuality).toBe(48);
  });

  it("leave a saved thread's number and give it no mark", () => {
    open(saved(make({ threadDiameter: 40, threadPitch: 3 })));
    type("diameter", "80");
    expect(latest.threadQuality).toBe(48);
    expect(latest.threadQualityAuto).toBeUndefined();
    type("quality", "72");
    expect(latest.threadQuality).toBe(72);
    expect(latest.threadQualityAuto).toBeUndefined();
  });

  it("the AI tool marks a quality it is asked for as chosen, before the thread's measures are read", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const from = source.indexOf("function applyMcpThreadSettings(");
    const body = source.slice(from, source.indexOf("function mcpString(", from));
    const mark = body.indexOf("if (shape.threadQualityAuto !== undefined && mcpOptionalNumber(params.threadQuality) !== undefined) shape = { ...shape, threadQualityAuto: false };");
    expect(mark).toBeGreaterThan(-1);
    expect(mark).toBeLessThan(body.indexOf("const merged = threadSettings("));
    expect(source).toContain("...(threaded.threadQualityAuto === undefined ? {} : { threadQualityAuto: threaded.threadQualityAuto }),");
  });
});
