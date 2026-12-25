// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { simplifyTrianglePositions } from "@/lib/meshSimplify";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import type { WorkplaneShape } from "@/types/layerling";

/* Simplify on a mesh painted by faces: its paint goes over in the geometry worker, in the one step Apply is. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const simplified = vi.hoisted(() => ({ positions: [] as number[] }));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<typeof import("@/lib/geometryWorker")>()),
  simplifyKeptSourceOffThread: async () => ({ positions: simplified.positions, triangleCount: simplified.positions.length / 9 }),
}));

const CELLS = 12;
/** A flat box with a fine top, one half of it red. */
function body(): WorkplaneShape {
  const positions: number[] = [];
  const faces: number[] = [];
  const at = (index: number) => (index / CELLS - 0.5) * 20;
  for (let i = 0; i < CELLS; i += 1) for (let j = 0; j < CELLS; j += 1) {
    const [x, X, z, Z] = [at(i), at(i + 1), at(j), at(j + 1)];
    if (i < CELLS / 2) faces.push(positions.length / 9, positions.length / 9 + 1);
    positions.push(x, 4, z, x, 4, Z, X, 4, z, X, 4, z, x, 4, Z, X, 4, Z);
    positions.push(x, 0, z, X, 0, z, x, 0, Z, X, 0, z, X, 0, Z, x, 0, Z);
  }
  for (let i = 0; i < CELLS; i += 1) {
    const [p, q] = [at(i), at(i + 1)];
    positions.push(p, 0, 10, q, 0, 10, p, 4, 10, q, 0, 10, q, 4, 10, p, 4, 10, p, 0, -10, p, 4, -10, q, 0, -10, q, 0, -10, p, 4, -10, q, 4, -10);
    positions.push(10, 0, p, 10, 4, p, 10, 0, q, 10, 0, q, 10, 4, p, 10, 4, q, -10, 0, p, -10, 0, q, -10, 4, p, -10, 0, q, -10, 4, q, -10, 4, p);
  }
  const triangleCount = positions.length / 9;
  return {
    id: "m", name: "m", kind: "mesh", color: "#3388ff", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 4, rotation: 0,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 4, triangleCount, sourceFormat: "json" },
    paint: [{ mode: "faces", color: "#FF0000", size: [20, 4, 20], faces: faces.flatMap((face) => [face, 1]), faceCount: triangleCount }],
  } as unknown as WorkplaneShape;
}

/** The same hollowed once and wider since: its history says that it stretches as a whole, without keeping its edges' size. */
function hollowedAndWider(): WorkplaneShape {
  const shape = body();
  const feature = { kind: "shell", amount: 1, edgeCount: 0, openings: "top" };
  return {
    ...shape, width: 30, size: 30, edgeResizeMode: "preserve", edgeTreatments: [feature],
    edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before: { ...shape, kind: "box", importedMesh: undefined, paint: undefined }, appliedFrame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 4, size: 20, rotation: 0, rotationX: 0, rotationZ: 0 } }],
  } as unknown as WorkplaneShape;
}

let root: Root | null = null;
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("a mesh painted by faces, simplified in the worker", () => {
  it.each([["a plain one", body], ["one hollowed and made wider", hollowedAndWider]])("is the same body as on the page, and never answers once called off: %s", async (_name, make) => {
    const shape = make();
    vi.resetModules();
    const { positions } = await simplifyTrianglePositions(shape.importedMesh!.positions, 200);
    const onPage = simplifiedMeshShape(shape, positions)!;
    expect(onPage.paint?.length).toBeGreaterThan(0);
    const made: { asked: { requestId: number; task: string; payload: unknown; buffers: ArrayBuffer[] }[]; terminated: boolean; onmessage: ((event: { data: unknown }) => void) | null }[] = [];
    vi.stubGlobal("Worker", class {
      onmessage = null; onerror = null; asked = []; terminated = false;
      constructor() { made.push(this); queueMicrotask(() => (this.onmessage as unknown as ((event: unknown) => void) | null)?.({ data: { type: "build", build: "" } })); }
      postMessage(message: never) { (this.asked as unknown[]).push(message); }
      terminate() { this.terminated = true; }
    });
    const { simplifiedMeshShapeOffThread } = await import("@/lib/geometryWorker");
    const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
    const answer = simplifiedMeshShapeOffThread(shape, positions);
    await settled();
    const request = made[0].asked.shift()!;
    expect(request.task).toBe("simplifyPainted");
    const args = unpackValue(structuredClone(request.payload), request.buffers) as { shape: WorkplaneShape; positions: number[] };
    const packed = packValue(simplifiedMeshShape(args.shape, args.positions));
    made[0].onmessage!({ data: { requestId: request.requestId, ok: true, payload: packed.value, buffers: packed.buffers } });
    expect(JSON.stringify(await answer)).toBe(JSON.stringify(onPage));

    const abort = new AbortController();
    let answered = false;
    void simplifiedMeshShapeOffThread(shape, positions, abort.signal).then(() => { answered = true; });
    await settled();
    abort.abort();
    await settled();
    expect(made[0].terminated).toBe(true);
    expect(answered).toBe(false);

    // Without such paint nothing goes to the worker.
    await simplifiedMeshShapeOffThread({ ...shape, paint: undefined }, positions);
    expect(made).toHaveLength(1);
    vi.stubGlobal("Worker", undefined);
    expect(JSON.stringify(await simplifiedMeshShapeOffThread(shape, positions))).toBe(JSON.stringify(onPage));
  });

  it("holds the panel until it is done, and Cancel, another shape and leaving call it off", async () => {
    const shape = body();
    simplified.positions = (await simplifyTrianglePositions(shape.importedMesh!.positions, 200)).positions;
    const runs: { signal: AbortSignal; done: () => void }[] = [];
    const onCancel = vi.fn();
    const show = (now: WorkplaneShape) => act(() => root!.render(createElement(MeshSimplifyPanel, {
      shape: now,
      onApply: (_positions: number[], _keepEdges: boolean, signal: AbortSignal) => new Promise<void>((resolve) => runs.push({ signal, done: resolve })),
      onCancel,
    })));
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    show(shape);
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    const apply = () => host.querySelector<HTMLButtonElement>("button.primary")!;
    const cancel = () => host.querySelector<HTMLButtonElement>("button.secondary")!;
    expect(apply().disabled).toBe(false);
    act(() => apply().click());
    expect(apply().disabled).toBe(true);
    expect(host.querySelector<HTMLInputElement>("input[type=range]")!.disabled).toBe(true);
    expect(cancel().disabled).toBe(false);
    act(() => apply().click());
    expect(runs).toHaveLength(1);
    await act(async () => runs[0].done());
    expect(apply().disabled).toBe(false);

    // Undone or changed meanwhile: what is worked out is for a body that is not there any more.
    act(() => apply().click());
    show({ ...shape, x: 5 });
    expect(runs[1].signal.aborted).toBe(true);
    expect(apply().disabled).toBe(false);

    act(() => apply().click());
    act(() => cancel().click());
    expect(onCancel).toHaveBeenCalledTimes(1);
    // The editor takes the panel away then.
    act(() => root!.unmount());
    expect(runs[2].signal.aborted).toBe(true);
  });
});
