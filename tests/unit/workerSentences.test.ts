import { afterEach, describe, expect, it, vi } from "vitest";

describe("the parts a worker loads in the production build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    Reflect.deleteProperty(globalThis, "window");
  });

  it("come in English too, without asking for a window a worker does not have", async () => {
    vi.stubEnv("LAYERLING_SENTENCES_SPLIT", "true");
    vi.resetModules();
    const { loadAllSentences, setLanguage } = await import("@/lib/i18n");
    const { loadRepairing } = await import("@/lib/programFileRepair");
    await setLanguage("en", false);
    // As the build leaves a worker: `typeof window` was taken for "object", so what stands behind it reads the window.
    Object.defineProperty(globalThis, "window", { configurable: true, get: () => { throw new ReferenceError("window is not defined"); } });
    expect(() => loadAllSentences()).not.toThrow();
    await expect(loadAllSentences()).resolves.toBeUndefined();
    await expect(loadRepairing(async () => "the CAD kernel")).resolves.toBe("the CAD kernel");
  });
});
