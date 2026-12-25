import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import type { GeometryWorkerResponse } from "@/lib/geometryWorkerTypes";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold, FIRST_FAULT } from "./breakManifold";

/*
 * Audit gp33-123 (Antigravity 25.12.2026, B1.2): a task that answers a fault of the kernel in words of its own, or with a stand-in, was
 * a good answer to the page, which kept the worker with the dead kernel in it.
 */

const ASSETS = pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href;
const box = (id: string, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#2b6cb0", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra } as WorkplaneShape);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("the worker's side", () => {
  async function worker() {
    vi.resetModules();
    const replies: GeometryWorkerResponse[] = [];
    const self = { postMessage: (message: GeometryWorkerResponse) => replies.push(message), onmessage: null as ((event: unknown) => void) | null };
    vi.stubGlobal("self", self);
    await import("@/workers/geometry.worker");
    const { getManifoldRuntime, setManifoldAssetBase } = await import("@/lib/editorMeshCore");
    setManifoldAssetBase(ASSETS);
    let requestId = 0;
    return {
      runtime: getManifoldRuntime,
      ask: async (task: string, args: unknown) => {
        const id = requestId += 1;
        const packed = packValue(args);
        self.onmessage!({ data: { requestId: id, task, language: "en", assetBase: ASSETS, payload: packed.value, buffers: packed.buffers } });
        return vi.waitFor(() => replies.find((reply) => "requestId" in reply && reply.requestId === id) as GeometryWorkerResponse & { requestId: number } ?? Promise.reject(new Error("no answer yet")), { timeout: 20_000, interval: 10 });
      },
    };
  }

  it.each([
    // [task, arguments, the answer's ok, the call it breaks at]
    ["lid", { targets: [box("a")], options: {} }, true, 2],
    ["lidTop", { targets: [box("a", { kind: "cylinder" } as never)] }, true, 4],
    ["printCheck", { source: [box("a")], options: {} }, false, 2],
  ] as const)("says after the task %s that the kernel is lost", async (task, args, ok, at) => {
    const { ask, runtime } = await worker();
    const sound = await ask(task, args);
    expect(sound).toMatchObject({ ok: true });
    expect(sound).not.toHaveProperty("kernelLost");
    breakManifold(await runtime(), at);
    const lost = await ask(task, args);
    expect(lost).toMatchObject({ ok, kernelLost: true });
    if (ok && task === "lid") expect(JSON.stringify(unpackValue((lost as never as { payload: never }).payload, (lost as never as { buffers: never }).buffers))).toContain("out of memory");
    // Nothing of it is left for the next, should the page not have replaced the worker yet.
    expect(await ask(task, args)).not.toHaveProperty("kernelLost");
  }, 60_000);

  it("says so of a kernel that broke without a word: a shape drawn without it after any error", async () => {
    const { ask, runtime } = await worker();
    const dead = await runtime();
    breakManifold(dead, 1);
    expect(() => dead.Manifold.cube(1)).toThrow(FIRST_FAULT);
    expect(await ask("simplifyForget", {})).toMatchObject({ ok: true, kernelLost: true });
  }, 60_000);
});

describe("the page's side", () => {
  class FakeWorker {
    static made: FakeWorker[] = [];
    onmessage: ((event: { data: unknown }) => void) | null = null;
    posted: Array<{ requestId: number }> = [];
    terminated = false;
    constructor() { FakeWorker.made.push(this); }
    postMessage(message: { requestId: number }) { this.posted.push(message); }
    terminate() { this.terminated = true; }
  }

  it.each([
    ["an answer", { ok: true, payload: null, buffers: [], displays: [] }],
    ["an error of its own", { ok: false, message: "The body is not closed", name: "Error" }],
  ])("replaces the worker after %s with kernelLost, and only then", async (_name, answer) => {
    FakeWorker.made = [];
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true });
    const { lidTopOffThread } = await import("@/lib/geometryWorker");
    const task = async (extra: object) => {
      const answered = lidTopOffThread([box("a")]).then(() => "ok", (error: Error) => error.message);
      const current = FakeWorker.made.at(-1)!;
      const before = current.posted.length;
      current.onmessage!({ data: { type: "build", build: "" } });
      await vi.waitFor(() => expect(current.posted.length).toBe(before + 1));
      current.onmessage!({ data: { requestId: current.posted.at(-1)!.requestId, ...answer, ...extra } });
      return [await answered, current.terminated];
    };
    const expected = answer.ok ? "ok" : "The body is not closed";
    expect(await task({})).toEqual([expected, false]);
    expect(await task({ kernelLost: true })).toEqual([expected, true]);
    // The next task has a worker again.
    expect(await task({})).toEqual([expected, false]);
    expect(FakeWorker.made).toHaveLength(2);
  });
});
