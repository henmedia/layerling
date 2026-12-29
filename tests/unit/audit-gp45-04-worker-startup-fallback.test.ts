// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

// A vase or a texture built on the page takes over five seconds on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

describe("Audit gp45-04: surface texture and vase workers report startup failure and fall back to page execution", () => {
  it("dispatches PROGRAM_FILE_MISSING_EVENT, prevents default, and falls back to page after surfaceTexture worker fails to start", async () => {
    const events: string[] = [];
    const onMissing = (e: Event) => events.push(String((e as CustomEvent).detail));
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, onMissing);
    const preventDefault = vi.fn();

    class DeadSurfaceWorker {
      static spawns = 0;
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event?: { preventDefault?: () => void }) => void) | null = null;
      onmessageerror: (() => void) | null = null;
      terminated = false;
      constructor() {
        DeadSurfaceWorker.spawns += 1;
      }
      postMessage() {
        queueMicrotask(() => this.onerror?.({ preventDefault }));
      }
      terminate() {
        this.terminated = true;
      }
    }
    vi.stubGlobal("Worker", DeadSurfaceWorker);

    const { textureSurfaceOffThread } = await import("@/lib/surfaceTextureShape");
    const { normalizeSurfaceTexture } = await import("@/lib/surfaceTexture");
    const settings = normalizeSurfaceTexture({ pattern: "bricks" });
    const cubeSoup = () => new Float64Array([
      0, 0, 0, 20, 0, 0, 20, 20, 0,
      0, 0, 0, 20, 20, 0, 0, 20, 0,
    ]);

    try {
      await expect(textureSurfaceOffThread(cubeSoup(), settings)).rejects.toThrow("The surface texture worker stopped");
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(events).toEqual(["surfaceTexture worker failed to start"]);
      expect(DeadSurfaceWorker.spawns).toBe(1);

      // Next attempt runs on the page instead of spawning another dead worker forever.
      const fallback = await textureSurfaceOffThread(cubeSoup(), settings);
      expect(DeadSurfaceWorker.spawns).toBe(1);
      expect(fallback.positions.length).toBeGreaterThan(0);
    } finally {
      window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, onMissing);
    }
  });

  it("disables a surfaceTexture worker from a different build and falls back to page execution", async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "build-page");
    class MismatchedWorker {
      static spawns = 0;
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: (() => void) | null = null;
      onmessageerror: (() => void) | null = null;
      terminated = false;
      constructor() {
        MismatchedWorker.spawns += 1;
      }
      postMessage() {
        queueMicrotask(() => this.onmessage?.({ data: { type: "build", build: "build-other" } }));
      }
      terminate() {
        this.terminated = true;
      }
    }
    vi.stubGlobal("Worker", MismatchedWorker);

    const { textureSurfaceOffThread } = await import("@/lib/surfaceTextureShape");
    const { normalizeSurfaceTexture } = await import("@/lib/surfaceTexture");
    const settings = normalizeSurfaceTexture({ pattern: "bricks" });
    const soup = () => new Float64Array([0, 0, 0, 20, 0, 0, 20, 20, 0]);

    try {
      await expect(textureSurfaceOffThread(soup(), settings)).rejects.toThrow("The surface texture worker stopped");
      expect(MismatchedWorker.spawns).toBe(1);

      const fallback = await textureSurfaceOffThread(soup(), settings);
      expect(MismatchedWorker.spawns).toBe(1);
      expect(fallback.positions.length).toBeGreaterThan(0);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("dispatches PROGRAM_FILE_MISSING_EVENT and disables vase worker after startup onerror, while still building on page", async () => {
    const events: string[] = [];
    const onMissing = (e: Event) => events.push(String((e as CustomEvent).detail));
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, onMissing);
    const preventDefault = vi.fn();

    class DeadVaseWorker {
      static spawns = 0;
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event?: { preventDefault?: () => void }) => void) | null = null;
      onmessageerror: (() => void) | null = null;
      constructor() {
        DeadVaseWorker.spawns += 1;
      }
      postMessage() {
        queueMicrotask(() => this.onerror?.({ preventDefault }));
      }
      terminate() {}
    }
    vi.stubGlobal("Worker", DeadVaseWorker);

    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
    const frame = { id: "vase-1", width: 70, depth: 70, height: 100 };

    try {
      const applied1 = vi.fn();
      vaseShapePatchOffThread(frame, normalizeVaseSettings({ quality: "entwurf", section: "vieleck" }), applied1);
      await vi.waitFor(() => expect(applied1).toHaveBeenCalledTimes(1));
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(events).toEqual(["vaseBody worker failed to start"]);
      expect(DeadVaseWorker.spawns).toBe(1);

      // Next change builds synchronously on page without spawning another dead worker.
      const applied2 = vi.fn();
      vaseShapePatchOffThread(frame, normalizeVaseSettings({ quality: "entwurf", section: "welle" }), applied2);
      expect(applied2).toHaveBeenCalledTimes(1);
      expect(DeadVaseWorker.spawns).toBe(1);
    } finally {
      window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, onMissing);
    }
  });
});
