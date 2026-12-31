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

describe("a program file that does not reach a worker of the production build", () => {
  /** As the build leaves a worker: `typeof window` was taken for "object", so what stands behind it reads the window. */
  const withoutWindow = () => Object.defineProperty(globalThis, "window", { configurable: true, get: () => { throw new ReferenceError("window is not defined"); } });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.doUnmock("@/lib/messages.de");
    vi.doUnmock("@/lib/messages.de?part=rest");
    vi.resetModules();
    Reflect.deleteProperty(globalThis, "window");
  });

  it("is asked for once more, and the error that stays is the file's own", async () => {
    vi.resetModules();
    const { loadFileRepairing, repairProgramFile } = await import("@/lib/programFileRepair");
    vi.stubGlobal("location", { origin: "https://layerling.test" });
    withoutWindow();
    const lost = new Error("Loading chunk 5959 failed");
    let asked = 0;
    await expect(loadFileRepairing(async () => {
      asked += 1;
      if (asked === 1) throw lost;
      return "the CAD kernel";
    })).resolves.toBe("the CAD kernel");
    await expect(loadFileRepairing(async () => { throw lost; })).rejects.toBe(lost);
    await expect(repairProgramFile(lost)).resolves.toBe(false);
  });

  it("leaves the job in English when it was the language", async () => {
    vi.stubEnv("LAYERLING_SENTENCES_SPLIT", "true");
    vi.resetModules();
    let missing = true;
    vi.doMock("@/lib/messages.de", () => {
      if (missing) throw new Error("offline");
      return { MESSAGES_DE: { "common.cancel": "Abbrechen" } };
    });
    vi.doMock("@/lib/messages.de?part=rest", () => { throw new Error("offline"); });
    const { getLanguage, loadAllSentences, setLanguage } = await import("@/lib/i18n");
    withoutWindow();
    await expect(setLanguage("de", false)).resolves.toBeUndefined();
    expect(getLanguage()).toBe("en");
    // The next job asks again and gets it; the sentences of the later parts still do not come.
    missing = false;
    await setLanguage("de", false);
    expect(getLanguage()).toBe("de");
    await expect(loadAllSentences()).resolves.toBeUndefined();
  });

  it("is told as a rejected promise, though webpack throws at once in a worker", async () => {
    const { createCatalogueStore } = await import("@/lib/i18n");
    const lost = new Error("Failed to execute 'importScripts' on 'WorkerGlobalScope'");
    let missing = true;
    const store = createCatalogueStore({ en: {} }, { de: () => {
      if (missing) throw lost;
      return Promise.resolve({ "common.cancel": "Abbrechen" });
    } });
    let asked: Promise<void> | undefined;
    expect(() => { asked = store.load("de"); }).not.toThrow();
    await expect(asked).rejects.toBe(lost);
    missing = false;
    await store.load("de");
    expect(store.text("de", "common.cancel")).toBe("Abbrechen");
  });
});
