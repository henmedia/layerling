// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { quaternionForShape } from "@/lib/geometryRotation";
import { sketchPoseOf } from "@/lib/sketchPlacement";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: a sketch body on a side wall whose edges were treated has its turn baked into its mesh. Given a height in the
 * same call that builds it again from its sketch, it was stretched first, the place of its sketch was lost with that, and
 * the new body lay flat on the plate. On the real editor through its bridge; the view and the sketch kernel are replaced.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown }));
const view = () => seen.view as { shapes: WorkplaneShape[] };
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/lib/editorSketchCad", async (original) => {
  const real = await original<typeof import("@/lib/editorSketchCad")>();
  /** The body the kernel gives for the outline below, in the sketch's own frame. */
  const built = (existing: WorkplaneShape, profile: SketchProfile, height: number) => ({
    id: existing.id, name: existing.name, kind: "mesh", color: existing.color, x: 10, z: 5, elevation: 0, rotation: 0, width: 20, depth: 10, height, size: 20,
    sketchProfile: profile, cadBrep: "new", cadBrepFrame: { x: 10, z: 5, elevation: 0, width: 20, depth: 10, height },
  }) as unknown as WorkplaneShape;
  return {
    ...real,
    cadShapeFromSketchProfile: async (profile: SketchProfile, height: number, existing: WorkplaneShape) => built(existing, profile, height),
    sketchBodyAsOperation: async (existing: WorkplaneShape, profile: SketchProfile, operation: "extrude" | "revolve" | "sweep", _settings?: object, height = 10) => {
      const made = built(existing, profile, operation === "extrude" ? height : 30);
      return { ...made, sketchOperation: operation, ...real.switchedSketchBodyPlace(existing, operation, made.height) };
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

type Answer = { ok: boolean; error?: string; data?: object };
async function ask(target: WorkplaneShape, params: object): Promise<WorkplaneShape> {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  let answered = (_answer: Answer) => {};
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answered(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const shapes = [canonicalizeShape(target)];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let answer!: Answer;
  await act(async () => {
    const wait = new Promise<Answer>((resolve) => { answered = resolve; });
    queue.push({ id: "c1", action: "update_object", params: { id: target.id, ...params } });
    wake();
    answer = await wait;
  });
  expect(answer.error).toBeUndefined();
  return view().shapes.find((shape) => shape.id === target.id)!;
}

const outline = {
  points: [["a", 0, 0], ["b", 20, 0], ["c", 20, 10], ["d", 0, 10]].map(([id, x, z]) => ({ id, x, z })),
  segments: ["a", "b", "c", "d"].map((id, index, all) => ({ id: `s${id}`, type: "line", startId: id, endId: all[(index + 1) % 4] })),
} as unknown as SketchProfile;

/** A sketch body 8 mm high standing out of a side wall, with a chamfer, which bakes its turn into the mesh. */
function treated(sketchOperation: "extrude" | "sweep") {
  const source = {
    id: "body", name: "body", kind: "mesh", color: "#cc8844", x: 40, z: -20, elevation: 25, rotation: 0, rotationX: 90, width: 20, depth: 10, height: 8, size: 20,
    sketchOperation, sketchProfile: outline, cadBrep: "exact", cadBrepFrame: { x: 10, z: 5, elevation: 0, width: 20, depth: 10, height: 8 },
  } as unknown as WorkplaneShape;
  const middle = new THREE.Vector3(source.x, source.elevation! + 4, source.z);
  const corners = [-10, 10].flatMap((x) => [-4, 4].flatMap((y) => [-5, 5].map((z) => new THREE.Vector3(x, y, z).applyQuaternion(quaternionForShape(source)).add(middle))));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const baked = shapeFromCadMesh(source, new Float32Array(corners.flatMap((corner) => corner.toArray())), new Float32Array(0), new Uint32Array(faces), "treated")!;
  return { ...baked, edgeTreatments: [{ kind: "chamfer", amount: 1, edgeCount: 1 }] } as unknown as WorkplaneShape;
}
/** Which way the body stands up, and where the middle of its foot is. */
function standing(shape: WorkplaneShape) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  const foot = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, -shape.height / 2);
  return [...up.toArray(), ...foot.toArray()].map((value) => Math.round(value * 1e4) / 1e4 + 0);
}

describe("gp33-84: a treated sketch body on a side wall keeps standing out of it", () => {
  const asks: [string, "extrude" | "sweep", object, number][] = [
    ["made an extrusion with a height", "sweep", { sketchOperation: "extrude", height: 25 }, 25],
    ["made an extrusion without one", "sweep", { sketchOperation: "extrude" }, 10],
    ["given an outline and made an extrusion with a height", "sweep", { sketchProfile: outline, sketchOperation: "extrude", height: 25 }, 25],
    ["given an outline and a height", "extrude", { sketchProfile: outline, height: 25 }, 25],
    ["given an outline", "extrude", { sketchProfile: outline }, 8],
    ["given a stroke and a height", "extrude", { stroke: { width: 2 }, height: 25 }, 25],
    ["made a revolve, a height given too", "extrude", { sketchOperation: "revolve", height: 25 }, 30],
  ];
  it.each(asks)("gp33-84 %s", async (_name, kind, params, height) => {
    const target = treated(kind);
    expect(target.rotationX ?? 0).toBe(0);
    const made = await ask(target, params);
    expect(made.height).toBe(height);
    expect(standing(made)).toEqual(standing(sketchPoseOf(target)));
  });

  it("gp33-84 a height alone still stretches the body", async () => {
    const target = treated("extrude");
    expect(await ask(target, { height: 25 })).toMatchObject({ height: 25, edgeTreatments: target.edgeTreatments });
  });
});
