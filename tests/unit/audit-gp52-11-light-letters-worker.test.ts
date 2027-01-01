// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule from "manifold-3d";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, type LightLettersSettings, type LightOutline } from "@/lib/lightLetters";
import type { LightLettersPlan } from "@/lib/lightLettersPlan";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts, resetCustomFontsForTests } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};

const kernel = vi.hoisted(() => ({ runtime: null as Promise<Awaited<ReturnType<typeof manifoldModule>>> | null }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime!,
}));

const cleanups: Array<() => void> = [];

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  await loadTextFonts();
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  resetCustomFontsForTests();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("audit gp52-11: lightLettersPlanOffThread worker orchestration, cancellation and fallback", () => {
  it("geometry.worker forwards settings, outline and textLines into lightLettersPlan", () => {
    const workerSource = readFileSync(join(process.cwd(), "apps/web/src/workers/geometry.worker.ts"), "utf8");
    const branch = workerSource.slice(workerSource.indexOf('request.task === "lightLettersPlan"'), workerSource.indexOf('request.task === "warm"'));
    expect(branch).toContain("textLines");
    expect(branch).toContain("lightLettersPlan(await getManifoldRuntime(), settings, outline, textLines)");
  });

  it("offloads lightLettersPlan to the geometry worker with pre-extracted outlines and does not run it on the main thread", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    await (await import("@/lib/textFonts")).loadTextFonts();

    const { lightLettersPlan } = await import("@/lib/lightLettersPlan");
    const runtime = await kernel.runtime!;
    const posted: Array<{ requestId: number; task: string; payload: Record<string, unknown> }> = [];
    let terminated = 0;

    class FakeWorker {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event: { preventDefault(): void }) => void) | null = null;
      constructor() {
        setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0);
      }
      postMessage(message: { requestId: number; task: string; payload: Record<string, unknown>; buffers: Float64Array[] }) {
        posted.push({ requestId: message.requestId, task: message.task, payload: message.payload });
        if (message.task === "warm") {
          setTimeout(() => this.onmessage?.({ data: { requestId: message.requestId, ok: true, payload: null, buffers: [], displays: [] } }), 0);
          return;
        }
        const { settings, outline, textLines } = message.payload as {
          settings: LightLettersSettings;
          outline: LightOutline | null;
          textLines: Parameters<typeof lightLettersPlan>[3];
        };
        const result = lightLettersPlan(runtime, settings, outline, textLines);
        setTimeout(() => this.onmessage?.({
          data: { requestId: message.requestId, ok: true, payload: result, buffers: [], displays: [] },
        }), 0);
      }
      terminate() {
        terminated += 1;
      }
    }

    vi.stubGlobal("Worker", FakeWorker);
    const planMod = await import("@/lib/lightLettersPlan");
    const mainPlanSpy = vi.spyOn(planMod, "lightLettersPlan");
    const { lightLettersPlanOffThread } = await import("@/lib/geometryWorker");

    const plan = await lightLettersPlanOffThread({ ...LIGHT_LETTERS_DEFAULTS, text: "HI" }, null, undefined, true);
    expect(plan.problem).toBeNull();
    expect(plan.letters.map((l) => l.label)).toEqual(["H", "I"]);
    expect(posted.filter((p) => p.task === "lightLettersPlan")).toHaveLength(1);
    expect(Array.isArray(posted[0].payload.textLines)).toBe(true);
    expect(mainPlanSpy).not.toHaveBeenCalled();

    // Outline source sends textLines: null.
    const outline: LightOutline = { rings: [[[0, 0], [60, 0], [60, 60], [0, 60]]] };
    const outlinePlan = await lightLettersPlanOffThread({ ...LIGHT_LETTERS_DEFAULTS, source: "outline", height: 60 }, outline, undefined, true);
    expect(outlinePlan.problem).toBeNull();
    expect(posted.at(-1)?.payload.textLines).toBeNull();
    expect(terminated).toBe(0);
  });

  it("drops stale aborted requests quietly and terminates the in-flight worker", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    await (await import("@/lib/textFonts")).loadTextFonts();

    const { lightLettersPlan } = await import("@/lib/lightLettersPlan");
    const runtime = await kernel.runtime!;
    const inFlight: Array<{ reply: () => void; worker: FakeWorker }> = [];
    let terminated = 0;

    class FakeWorker {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event: { preventDefault(): void }) => void) | null = null;
      constructor() {
        setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0);
      }
      postMessage(message: { requestId: number; task: string; payload: Record<string, unknown> }) {
        if (message.task === "warm") {
          setTimeout(() => this.onmessage?.({ data: { requestId: message.requestId, ok: true, payload: null, buffers: [], displays: [] } }), 0);
          return;
        }
        const { settings, outline, textLines } = message.payload as {
          settings: LightLettersSettings;
          outline: LightOutline | null;
          textLines: Parameters<typeof lightLettersPlan>[3];
        };
        const result = lightLettersPlan(runtime, settings, outline, textLines);
        inFlight.push({
          worker: this,
          reply: () => this.onmessage?.({ data: { requestId: message.requestId, ok: true, payload: result, buffers: [], displays: [] } }),
        });
      }
      terminate() {
        terminated += 1;
      }
    }

    vi.stubGlobal("Worker", FakeWorker);
    const { callOffGeometryTask, lightLettersPlanOffThread } = await import("@/lib/geometryWorker");

    const firstAbort = new AbortController();
    let firstSettled = false;
    void lightLettersPlanOffThread({ ...LIGHT_LETTERS_DEFAULTS, text: "OLD" }, null, firstAbort.signal, true).then(
      () => { firstSettled = true; },
      () => { firstSettled = true; },
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(inFlight).toHaveLength(1);

    // Supersede first request: abort it and start second request.
    callOffGeometryTask(firstAbort);
    expect(terminated).toBeGreaterThanOrEqual(1);
    // Even if the old worker somehow tried to deliver a late answer, it must never settle.
    inFlight[0].reply();

    const secondAbort = new AbortController();
    const secondPromise = lightLettersPlanOffThread({ ...LIGHT_LETTERS_DEFAULTS, text: "NEW" }, null, secondAbort.signal, true);
    await new Promise((r) => setTimeout(r, 20));
    expect(inFlight).toHaveLength(2);
    inFlight[1].reply();

    const newest = await secondPromise;
    expect(newest.letters.map((l) => l.label)).toEqual(["N", "E", "W"]);
    expect(firstSettled).toBe(false);
  });

  it("falls back to the main thread with identical plan and error texts when the worker fails to start", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    await (await import("@/lib/textFonts")).loadTextFonts();

    class BrokenWorker {
      constructor() {
        throw new Error("worker blocked");
      }
    }

    vi.stubGlobal("Worker", BrokenWorker);
    const { lightLettersPlanOffThread } = await import("@/lib/geometryWorker");
    const { lightLettersProblemText } = await import("@/lib/editorLightLetters");

    const okSettings: LightLettersSettings = { ...LIGHT_LETTERS_DEFAULTS, text: "OK" };
    const plan = await lightLettersPlanOffThread(okSettings, null, undefined, true);
    expect(plan.problem).toBeNull();
    expect(plan.letters.map((l) => l.label)).toEqual(["O", "K"]);

    const emptySettings: LightLettersSettings = { ...LIGHT_LETTERS_DEFAULTS, text: "   " };
    const emptyPlan = await lightLettersPlanOffThread(emptySettings, null, undefined, true);
    expect(emptyPlan.problem).toBe("empty");
    expect(lightLettersProblemText(emptyPlan, emptySettings)).toBe("Type at least one letter");
  });
});

describe("audit gp52-11: LightLettersPanel OK plan reuse and AI bridge parity", () => {
  async function flushPlan(ms = 160) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  it("reuses the preview plan on OK when settings, outline and fonts match (including layout/lit toggles), and drops it when stale", async () => {
    const fontsMod = await import("@/lib/textFonts");
    await fontsMod.loadTextFonts();
    const { LightLettersPanel } = await import("@/components/workplane/LightLettersPanel");
    const onCreate = vi.fn(async () => "sign-1");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(LightLettersPanel, {
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE },
        editing: null,
        selection: null,
        onTakeSelection: async () => ({ rings: [] }),
        onClose: () => {},
        onCreate,
      }));
    });
    await flushPlan();

    // Toggle layout and lit: preview plan still belongs to these settings and must be reused on OK.
    act(() => { host.querySelector<HTMLButtonElement>('[data-testid="light-letters-layout-assembled"]')!.click(); });
    act(() => { host.querySelector<HTMLInputElement>('[data-testid="light-letters-lit"]')!.click(); });
    await act(async () => { host.querySelector<HTMLButtonElement>('[data-testid="light-letters-ok"]')!.click(); });

    expect(onCreate).toHaveBeenCalledTimes(1);
    const reusedPlan = onCreate.mock.calls[0][4] as LightLettersPlan | null;
    expect(reusedPlan).not.toBeNull();
    expect(reusedPlan?.problem).toBeNull();

    // Change text and click OK immediately before the 80ms debounce fires: stale plan must NOT be passed.
    const area = host.querySelector<HTMLTextAreaElement>('[data-testid="light-letters-text"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area, "ZZ");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { host.querySelector<HTMLButtonElement>('[data-testid="light-letters-ok"]')!.click(); });

    expect(onCreate).toHaveBeenCalledTimes(2);
    expect(onCreate.mock.calls[1][4]).toBeNull();

    // Wait for ZZ plan to settle, then mutate custom fonts and click OK immediately: stale plan must NOT be passed.
    await flushPlan();
    const sansData = fontsMod.textFont("Sans").data as FontData;
    act(() => {
      fontsMod.registerCustomFont({ id: "custom:gp52-11-stale-check", name: "Stale Check", data: sansData }, true);
    });
    await act(async () => { host.querySelector<HTMLButtonElement>('[data-testid="light-letters-ok"]')!.click(); });
    expect(onCreate).toHaveBeenCalledTimes(3);
    expect(onCreate.mock.calls[2][4]).toBeNull();
    fontsMod.resetCustomFontsForTests();
  });

  it("lightLettersShape skips lightLettersPlan when a precomputed plan is passed, and honors AbortSignal when computing anew", async () => {
    const fontsMod = await import("@/lib/textFonts");
    await fontsMod.loadTextFonts();
    const planMod = await import("@/lib/lightLettersPlan");
    const { lightLettersShape } = await import("@/lib/editorLightLetters");
    const runtime = await kernel.runtime!;
    const settings: LightLettersSettings = { ...LIGHT_LETTERS_DEFAULTS, text: "I", height: 60 };
    const precomputed = planMod.lightLettersPlan(runtime, settings, null);

    const planSpy = vi.spyOn(planMod, "lightLettersPlan");
    const onPlan = vi.fn();
    const shapeWithReuse = await lightLettersShape(settings, null, { plan: precomputed, onPlan });
    expect(planSpy).not.toHaveBeenCalled();
    expect(onPlan).toHaveBeenCalledWith(precomputed);
    expect(shapeWithReuse.groupedShapes?.length).toBeGreaterThan(0);

    // Without precomputed plan (e.g. AI bridge): computes plan and produces matching part structure.
    const shapeAnew = await lightLettersShape(settings, null);
    expect(planSpy).toHaveBeenCalledTimes(1);
    expect((shapeAnew.groupedShapes ?? []).map((p) => ({ name: p.name, color: p.color }))).toEqual(
      (shapeWithReuse.groupedShapes ?? []).map((p) => ({ name: p.name, color: p.color })),
    );

    // Aborted signal rejects with AbortError.
    const abort = new AbortController();
    abort.abort();
    await expect(lightLettersShape(settings, null, { signal: abort.signal })).rejects.toMatchObject({ name: "AbortError" });
  });
});
