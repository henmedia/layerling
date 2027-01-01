// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule from "manifold-3d";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, type LightLettersSettings } from "@/lib/lightLetters";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

// The parts of a light sign are put together off the page: the plate behind three lines of text is cut from well over a
// hundred layers, and the page stood still for it (up to 20 s and more), its Cancel with it.
const kernel = vi.hoisted(() => ({ runtime: null as Awaited<ReturnType<typeof manifoldModule>> | null, onPage: 0 }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => {
    kernel.onPage += 1;
    return kernel.runtime!;
  },
}));
// The mesh stands in for the exact body, so what comes back is what the layers gave.
vi.mock("@/lib/editorSketchCad", () => ({ cadShapeFromPrisms: async () => null }));

beforeAll(async () => {
  kernel.runtime = await manifoldModule();
  kernel.runtime.setup();
  rememberManifoldRuntime(kernel.runtime);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function setUp(answer = true) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
  kernel.onPage = 0;
  await (await import("@/lib/textFonts")).loadTextFonts();
  const { lightLettersPlan } = await import("@/lib/lightLettersPlan");
  const { packValue, unpackValue } = await import("@/lib/geometryTransfer");
  const { lightStackMesh } = await import("@/lib/lightLettersStack");
  const tasks: string[] = [];
  let ended = 0;
  vi.stubGlobal("Worker", class {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    constructor() {
      setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0);
    }
    postMessage({ requestId, task, payload, buffers }: { requestId: number; task: string; payload: unknown; buffers: Float64Array[] }) {
      tasks.push(task);
      if (task === "lightStack" && !answer) return;
      const args = unpackValue(payload, buffers) as { layers: Parameters<typeof lightStackMesh>[1] };
      const packed = packValue(task === "lightStack" ? lightStackMesh(kernel.runtime!, args.layers) : null);
      setTimeout(() => this.onmessage?.({ data: { requestId, ok: true, payload: packed.value, buffers: packed.buffers, displays: [] } }), 0);
    }
    terminate() {
      ended += 1;
    }
  });
  const { lightLettersShape } = await import("@/lib/editorLightLetters");
  const settings: LightLettersSettings = { ...LIGHT_LETTERS_DEFAULTS, text: "HI", base: "plate" };
  return { lightLettersShape, lightStackMesh, settings, plan: lightLettersPlan(kernel.runtime!, settings, null), tasks, ended: () => ended };
}

describe("the parts of a light sign", () => {
  it("are put together by the worker, every one of them as on the page", async () => {
    const { lightLettersShape, lightStackMesh, settings, plan, tasks } = await setUp();
    const sign = await lightLettersShape(settings, null, { plan });
    expect(tasks.filter((task) => task === "lightStack")).toHaveLength(plan.parts.length);
    expect(kernel.onPage).toBe(0);
    const triangles = (sign.groupedShapes ?? []).map((part) => part.importedMesh!.positions.length / 9).sort((a, b) => a - b);
    expect(triangles).toEqual(plan.parts.map((part) => lightStackMesh(kernel.runtime!, part.layers)!.positions.length / 9).sort((a, b) => a - b));
  });

  it("are called off with the window: the work is ended and the sign is not made", async () => {
    const { lightLettersShape, settings, plan, tasks, ended } = await setUp(false);
    const controller = new AbortController();
    const sign = lightLettersShape(settings, null, { plan, signal: controller.signal });
    await vi.waitFor(() => expect(tasks).toContain("lightStack"));
    controller.abort();
    await expect(sign).rejects.toThrow("Aborted");
    expect(ended()).toBe(1);
  });

  it("are asked for from the worker's own task", () => {
    const worker = readFileSync(join(process.cwd(), "apps/web/src/workers/geometry.worker.ts"), "utf8");
    expect(worker).toContain('request.task === "lightStack"');
    expect(worker).toContain("lightStackMesh(await getManifoldRuntime()");
  });
});
