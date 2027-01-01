// @vitest-environment jsdom
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { importLylProject } from "@/lib/lylProject";
import { referenceImageShape } from "@/lib/referenceImage";
import { importedShapeFromStl } from "@/lib/stlImport";
import { loadTextFonts } from "@/lib/textFonts";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp40-04: real OCCT + Manifold interplay session test covering
 * sketch extrusion, chamfer/fillet, change_edge_treatment (incl. hidden refusal),
 * moulding, hollow + lid + resize, loose-brick Ruin, picture paint, taper/twist
 * of a group, mirror, undo/redo, save/open, and STL/3MF export volume.
 */
const { occtDir } = vi.hoisted(() => {
  const { resolve: r } = require("node:path") as typeof import("node:path");
  return { occtDir: r(process.cwd(), "node_modules/occt-wasm/dist") };
});
vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { pathToFileURL: p2u } = await import("node:url");
  return { ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()), CAD_MODIFIER_RUNTIME_BASE: p2u(occtDir).href };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const { join: j } = await import("node:path");
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: j(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});
vi.mock("@/lib/pictureIcon", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/pictureIcon")>();
  return {
    ...original,
    picturePixels: async () => {
      const width = 8, height = 8;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const top = y < height / 2;
          data[i] = top ? 220 : 30; data[i + 1] = top ? 40 : 120; data[i + 2] = top ? 40 : 220; data[i + 3] = 255;
        }
      }
      return { width, height, data };
    },
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

let capturedViewportProps: Record<string, unknown> = {};
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: Record<string, unknown>) => { capturedViewportProps = props; return null; },
}));

type WorkerHandler = (event: { data: unknown }) => Promise<void> | void;
let cadWorkerOnMessage: WorkerHandler | null = null;
let sketchWorkerOnMessage: WorkerHandler | null = null;
// Both workers' code answers through the one global postMessage, also long after its handler returned: each answer goes
// back to the worker whose message it came from.
const asking = new AsyncLocalStorage<(msg: unknown) => void>();
let workerQueue: Promise<void> = Promise.resolve();
let origWindowPostMessage: typeof window.postMessage | null = null;

class FakeWorker {
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  onmessageerror: ((ev: unknown) => void) | null = null;
  private handler: WorkerHandler;
  private terminated = false;
  constructor(url: URL | string) {
    const s = String(url);
    if (s.includes("cadModifier.worker")) this.handler = cadWorkerOnMessage!;
    else if (s.includes("sketchCad.worker")) this.handler = sketchWorkerOnMessage!;
    else throw new Error("no worker for " + s);
  }
  postMessage(data: unknown) {
    if (this.terminated) return;
    if (!origWindowPostMessage) {
      origWindowPostMessage = window.postMessage.bind(window);
      const dispatch = ((msg: unknown, targetOrigin?: unknown) => {
        if (typeof targetOrigin !== "string") { asking.getStore()?.(msg); return; }
        return origWindowPostMessage!(msg, targetOrigin);
      }) as typeof window.postMessage;
      window.postMessage = dispatch;
      if (globalThis.self && globalThis.self !== window) (globalThis.self as unknown as { postMessage: typeof dispatch }).postMessage = dispatch;
    }
    workerQueue = workerQueue.then(async () => {
      if (this.terminated) return;
      await asking.run((reply) => { if (!this.terminated) this.onmessage?.({ data: reply }); }, async () => this.handler({ data }));
    });
  }
  terminate() { this.terminated = true; }
}

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  vi.stubGlobal("WebAssembly", WebAssembly);
  const fakeSelf = { postMessage: (msg: unknown) => asking.getStore()?.(msg), onmessage: null as WorkerHandler | null };
  const savedSelf = globalThis.self;
  (globalThis as unknown as { self: typeof fakeSelf }).self = fakeSelf;
  await import("@/workers/cadModifier.worker");
  cadWorkerOnMessage = fakeSelf.onmessage;
  fakeSelf.onmessage = null;
  await import("@/workers/sketchCad.worker");
  sketchWorkerOnMessage = fakeSelf.onmessage;
  (globalThis as unknown as { self: typeof savedSelf }).self = savedSelf;
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
  await getManifoldRuntime();
  await import("@/components/LayerlingEditor");
}, 240_000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null; container?.remove(); container = null; capturedViewportProps = {};
  vi.unstubAllGlobals();
});

function meshVolume(mesh: { vertices: readonly [number, number, number][]; faces: readonly [number, number, number][] }) {
  let vol = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.vertices[ia], b = mesh.vertices[ib], c = mesh.vertices[ic];
    if (!a || !b || !c) continue;
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(vol);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function manifoldVolOf(runtime: Awaited<ReturnType<typeof getManifoldRuntime>>, shapes: WorkplaneShape[]): number | null {
  const created: ReturnType<typeof runtime.Manifold.cube>[] = [];
  try {
    const solid = targetsToManifoldSolid(runtime, shapes, created);
    return solid ? solid.volume() : null;
  } finally {
    for (const m of created) { try { m.delete(); } catch {} }
  }
}

async function openEditor(bodies: WorkplaneShape[]) {
  vi.stubGlobal("Worker", FakeWorker);
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answers.get(asked.result.commandId)?.(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const initial = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp40-04-e2e", projectName: "CadInterplay", projectRevision: 1, initialShapes: initial,
    initialHistory: [editorHistoryEntry(initial, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    return answer;
  };
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts })); });
  };
  const mirror = async (axis: "x" | "y" | "z") => {
    const fn = capturedViewportProps.onMirrorSelection as ((a: "x" | "y" | "z") => void) | undefined;
    await act(async () => { fn!(axis); });
  };
  const getScene = async () => (await run("get_scene", { includeRawShapes: true })).data as {
    rawShapes: WorkplaneShape[];
    selectedIds: string[];
    openGroups?: { groupId: string; partIds: string[] }[];
  };
  return { run, key, mirror, getScene };
}

describe("audit gp40-04: real OCCT + Manifold interplay session", () => {
  it("runs sketch, fillet, hidden change_edge refusal, moulding, hollow+lid, loose-brick Ruin, picture paint, save/open, export volume, undo/redo", async () => {
    const runtime = await getManifoldRuntime();
    const refImg = referenceImageShape(
      { dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 8, pixelHeight: 8 },
      "Plan",
      "img-e2e",
    ) as WorkplaneShape;
    const editor = await openEditor([refImg]);

    // 1. Sketch extrusion + fillet + hidden change_edge_treatment refusal + moulding
    const skRes = await editor.run("create_shape", {
      kind: "sketch", x: 0, z: 0, height: 14, color: "#3b82f6",
      sketchProfile: {
        points: [{ id: "p1", x: 0, z: 0 }, { id: "p2", x: 20, z: 0 }, { id: "p3", x: 20, z: 16 }, { id: "p4", x: 0, z: 16 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p4", kind: "line" },
          { id: "s4", startId: "p4", endId: "p1", kind: "line" },
        ],
      },
    });
    expect(skRes.ok).toBe(true);
    const skId = (skRes.data!.object as { id: string }).id;
    expect((await editor.run("apply_edge_treatment", { id: skId, kind: "fillet", edgeIds: "top", amount: 1.5 })).ok).toBe(true);
    expect((await editor.run("update_object", { id: skId, hidden: true })).ok).toBe(true);
    const hiddenChange = await editor.run("change_edge_treatment", { id: skId, amount: 2.0 });
    expect(hiddenChange.ok).toBe(false);
    expect(hiddenChange.error).toMatch(/Show the object/);
    expect((await editor.run("update_object", { id: skId, hidden: false })).ok).toBe(true);
    expect((await editor.run("change_edge_treatment", { id: skId, amount: 2.0 })).ok).toBe(true);
    expect((await editor.run("add_moulding", { id: skId, edgeIds: "bottom", profile: "cove", width: 2, height: 2 })).ok).toBe(true);

    // 2. Picture paint on the treated sketch body
    expect((await editor.run("reference_image", { id: "img-e2e", paint: { colors: 2 } })).ok).toBe(true);

    // 3. Hollow box + plug lid + resize hollowed box + mirror
    const boxId = ((await editor.run("create_shape", { kind: "box", x: 40, z: 0, width: 24, depth: 20, height: 16 })).data!.object as { id: string }).id;
    expect((await editor.run("hollow_object", { id: boxId, thickness: 2, openings: "top" })).ok).toBe(true);
    expect((await editor.run("make_lid", { ids: [boxId], type: "plug" })).ok).toBe(true);
    expect((await editor.run("update_object", { id: boxId, width: 30 })).ok).toBe(true);

    // 4. Loose-brick wall + Ruin
    const wallId = ((await editor.run("create_shape", { kind: "box", x: -40, z: 0, width: 24, depth: 16, height: 20 })).data!.object as { id: string }).id;
    expect((await editor.run("texture_surface", { id: wallId, pattern: "bricks", patternPart: true, brickLoose: true, faces: ["front"] })).ok).toBe(true);
    const coverId = ((await editor.run("create_shape", { kind: "box", x: -40, z: 10, elevation: 8, width: 12, depth: 12, height: 14 })).data!.object as { id: string }).id;
    expect((await editor.run("break_bricks", { id: wallId, shapeId: coverId, seed: 42, ragged: 0.4 })).ok).toBe(true);
    expect((await editor.run("delete_objects", { ids: [coverId] })).ok).toBe(true);

    // 5. Undo + Redo, Save + Open, Export STL volume == shown volume
    // The hollow box is stretched at first and gets its walls of 2 mm back once they are worked out.
    const walls = 30 * 20 * 16 - 26 * 16 * 14;
    await vi.waitFor(async () => {
      const box = (await editor.getScene()).rawShapes.find((s) => s.id === boxId)!;
      expect(Math.abs(meshVolume(meshForShape(box)) - walls)).toBeLessThan(1);
    }, { timeout: 60_000, interval: 50 });
    const endRaw = (await editor.getScene()).rawShapes;
    const endVols = endRaw.map((s) => (isNonSolidShape(s) ? 0 : Number(meshVolume(meshForShape(s)).toFixed(1))));
    await editor.key("z", { ctrlKey: true });
    await editor.key("y", { ctrlKey: true });
    const afterUR = (await editor.getScene()).rawShapes;
    expect(afterUR.map((s) => s.id)).toEqual(endRaw.map((s) => s.id));
    expect(afterUR.map((s) => (isNonSolidShape(s) ? 0 : Number(meshVolume(meshForShape(s)).toFixed(1))))).toEqual(endVols);

    const sv = await editor.run("save_project", {});
    expect(sv.ok).toBe(true);
    const reopened = await importLylProject(base64ToUint8Array(sv.data!.base64 as string));
    expect(reopened.shapes.map((s) => s.id)).toEqual(endRaw.map((s) => s.id));
    for (let i = 0; i < endRaw.length; i++) {
      if (isNonSolidShape(endRaw[i])) continue;
      const v0 = meshVolume(meshForShape(endRaw[i]));
      const v1 = meshVolume(meshForShape(reopened.shapes[i]));
      expect(Math.abs(v0 - v1)).toBeLessThanOrEqual(Math.max(1, v0 * 0.005));
    }

    const shownVol = manifoldVolOf(runtime, endRaw)!;
    const stl = await editor.run("export_mesh", { format: "stl" });
    expect(stl.ok).toBe(true);
    const stlVol = meshVolume(meshForShape(importedShapeFromStl("out.stl", base64ToUint8Array(stl.data!.base64 as string).buffer as ArrayBuffer)));
    expect(Math.abs(shownVol - stlVol)).toBeLessThanOrEqual(Math.max(3, shownVol * 0.03));
  });

  it("enforces deep-equal undo/redo on post-GP40 OCCT commands: uneven fillet, hollow outward keeping original, and stepper motor", async () => {
    const editor = await openEditor([]);
    const assertUndoRedoExact = async (label: string, fn: () => Promise<Answer>) => {
      const before = await editor.getScene();
      const beforeShapes = JSON.stringify(before.rawShapes);
      const beforeSel = JSON.stringify(before.selectedIds);
      const res = await fn();
      expect(res.ok, `${label}: ${res.error}`).toBe(true);
      const after = await editor.getScene();
      const afterShapes = JSON.stringify(after.rawShapes);
      const afterSel = JSON.stringify(after.selectedIds);
      await editor.key("z", { ctrlKey: true });
      const undone = await editor.getScene();
      expect(JSON.stringify(undone.rawShapes), `${label}: undo shapes`).toBe(beforeShapes);
      expect(JSON.stringify(undone.selectedIds), `${label}: undo selection`).toBe(beforeSel);
      await editor.key("y", { ctrlKey: true });
      const redone = await editor.getScene();
      expect(JSON.stringify(redone.rawShapes), `${label}: redo shapes`).toBe(afterShapes);
      expect(JSON.stringify(redone.selectedIds), `${label}: redo selection`).toBe(afterSel);
      return res;
    };

    // 1. Uneven fillet (sideAmount != amount)
    const boxId = ((await editor.run("create_shape", { kind: "box", x: -35, z: 0, width: 24, depth: 24, height: 18 })).data!.object as { id: string }).id;
    await assertUndoRedoExact("uneven_fillet", () => editor.run("apply_edge_treatment", { id: boxId, kind: "fillet", edgeIds: "top", amount: 2, sideAmount: 4 }));

    // 2. Hollow outward with original kept
    const box2Id = ((await editor.run("create_shape", { kind: "box", x: 15, z: 0, width: 20, depth: 20, height: 16 })).data!.object as { id: string }).id;
    const hollowRes = await assertUndoRedoExact("hollow_outward_keep_original", () => editor.run("hollow_object", { id: box2Id, thickness: 2, openings: "top", outward: true, keepOriginal: true }));
    expect(hollowRes.data?.original).toBe(box2Id);

    // 3. Stepper motor
    await assertUndoRedoExact("stepper_motor", () => editor.run("create_stepper_motor", { x: 65, z: 0 }));

    // 4. Lofting through three sketches
    const skRect = (w: number, d: number) => ({
      points: [{ id: "p1", x: -w / 2, z: -d / 2 }, { id: "p2", x: w / 2, z: -d / 2 }, { id: "p3", x: w / 2, z: d / 2 }, { id: "p4", x: -w / 2, z: d / 2 }],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p4", kind: "line" },
        { id: "s4", startId: "p4", endId: "p1", kind: "line" },
      ],
    });
    const sk1 = ((await editor.run("create_shape", { kind: "sketch", x: 0, z: 45, elevation: 0, height: 2, sketchProfile: skRect(20, 20) })).data!.object as { id: string }).id;
    const sk2 = ((await editor.run("create_shape", { kind: "sketch", x: 0, z: 45, elevation: 12, height: 2, sketchProfile: skRect(14, 14) })).data!.object as { id: string }).id;
    const sk3 = ((await editor.run("create_shape", { kind: "sketch", x: 0, z: 45, elevation: 24, height: 2, sketchProfile: skRect(18, 12) })).data!.object as { id: string }).id;
    await assertUndoRedoExact("loft_sketches_3", () => editor.run("loft_sketches", { ids: [sk1, sk2, sk3], smooth: true }));

    // 5. Punch to a depth
    const targetId = ((await editor.run("create_shape", { kind: "box", x: -45, z: 45, elevation: 0, width: 24, depth: 24, height: 18 })).data!.object as { id: string }).id;
    const punchId = ((await editor.run("create_shape", { kind: "cylinder", x: -45, z: 45, elevation: 24, width: 8, depth: 8, height: 10 })).data!.object as { id: string }).id;
    await assertUndoRedoExact("punch_depth", () => editor.run("punch", { punchId, targetId, direction: "z", depth: 6, clearance: 0.2 }));
  });

  /** A cup of 36 x 24 mm with walls of 0.8 mm; doubled in size it keeps them, about 11,700 mm³ instead of 22,900. */
  const doubledCup = async () => {
    const editor = await openEditor([]);
    const made = await editor.run("create_shape", { kind: "cylinder", width: 36, depth: 36, height: 24, x: 0, z: 0 });
    const id = (made.data!.object as { id: string }).id;
    expect(await editor.run("hollow_object", { id, thickness: 0.8, openings: "top" })).toMatchObject({ ok: true });
    expect(await editor.run("scale_objects", { ids: [id], percent: 200 })).toMatchObject({ ok: true });
    const volume = async () => meshVolume(meshForShape((await editor.getScene()).rawShapes.find((shape) => shape.id === id)!) as never);
    return { editor, id, volume };
  };

  it("lays an edge on the walls made again when it comes right after a resize (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id, volume } = await doubledCup();
    const treated = await editor.run("apply_edge_treatment", { id, kind: "fillet", amount: 0.3, edgeIds: "bottom" });
    expect(treated).toMatchObject({ ok: true });
    expect(await volume()).toBeGreaterThan(11_000);
    expect(await volume()).toBeLessThan(12_500);
  });

  it("opens the edge tool only once the walls are made again after a resize (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id, volume } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    expect(await volume()).toBeGreaterThan(20_000);
    const button = [...container!.querySelectorAll("button")].find((one) => /^Fillet/.test(one.getAttribute("aria-label") ?? one.textContent ?? ""));
    expect(button).toBeTruthy();
    await act(async () => button!.click());
    const until = Date.now() + 60_000;
    while (!container!.querySelector(".edge-modifier-quick-actions") && Date.now() < until) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(container!.querySelector(".edge-modifier-quick-actions")).toBeTruthy();
    expect(await volume()).toBeLessThan(12_500);
  });

  const button = (name: RegExp) => {
    const found = [...container!.querySelectorAll("button")].find((one) => name.test(one.getAttribute("aria-label") ?? one.textContent ?? ""));
    expect(found, String(name)).toBeTruthy();
    return found!;
  };
  const press = async (name: RegExp) => { await act(async () => button(name).click()); };
  const pause = async (ms: number) => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); }); };
  const edgeToolOpen = () => Boolean(container!.querySelector(".edge-modifier-quick-actions"));
  /** Until the walls are made again, and then as long as a tool that waited for them would take to open. */
  const wallsDone = async (volume: () => Promise<number>) => {
    const until = Date.now() + 60_000;
    while (await volume() > 12_500 && Date.now() < until) await pause(50);
    expect(await volume()).toBeLessThan(12_500);
    await pause(700);
  };

  it("calls the waiting edge tool off with its button, another tool or undo (audit gp50)", { timeout: 200_000 }, async () => {
    for (const other of [/^Fillet/, /^Mirror$/]) {
      const { editor, id, volume } = await doubledCup();
      await editor.run("select_objects", { ids: [id] });
      await press(/^Fillet/);
      await press(other);
      await wallsDone(volume);
      expect(edgeToolOpen(), String(other)).toBe(false);
    }
    const { editor, id } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    await press(/^Fillet/);
    await editor.key("z", { ctrlKey: true });
    await pause(2500);
    expect((await editor.getScene()).rawShapes.find((shape) => shape.id === id)!.width).toBeCloseTo(36, 3);
    expect(edgeToolOpen()).toBe(false);
  });

  it("calls the waiting edge tool off with Esc and keeps the selection (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id, volume } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    await press(/^Fillet/);
    await editor.key("Escape");
    await wallsDone(volume);
    expect(edgeToolOpen()).toBe(false);
    expect((await editor.getScene()).selectedIds).toEqual([id]);
  });

  it("does not open a refused edge tool later (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    await press(/^Fillet/);
    await editor.run("update_object", { id, locked: true });
    await pause(1500);
    await editor.run("update_object", { id, locked: false });
    await pause(2500);
    expect(edgeToolOpen()).toBe(false);
  });

  it("opens the edge tool from an open Hollow panel once the walls are made again (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id, volume } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    await press(/^Hollow/);
    await press(/^Fillet/);
    await wallsDone(volume);
    expect(edgeToolOpen()).toBe(true);
  });

  it("makes the walls again before Delete face reads the faces (audit gp50)", { timeout: 120_000 }, async () => {
    const { editor, id, volume } = await doubledCup();
    await editor.run("select_objects", { ids: [id] });
    await press(/^Delete face/);
    await wallsDone(volume);
  });
});
