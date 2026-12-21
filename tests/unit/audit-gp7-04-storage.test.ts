import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Audit gp7-04: storage and BroadcastChannel fault injection", () => {
  const originalBroadcastChannel = globalThis.BroadcastChannel;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalBroadcastChannel === undefined) {
      delete (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel;
    } else {
      globalThis.BroadcastChannel = originalBroadcastChannel;
    }
  });

  it("onMyShapesChanged does not throw when BroadcastChannel constructor throws SecurityError", async () => {
    (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = class {
      constructor() {
        throw new DOMException("Blocked", "SecurityError");
      }
    };
    const { onMyShapesChanged } = await import("@/lib/myShapes");
    const unsubscribe = onMyShapesChanged(() => {});
    expect(typeof unsubscribe).toBe("function");
    expect(() => unsubscribe()).not.toThrow();
  });

  it("onStoredCustomFontsChanged does not throw when BroadcastChannel constructor throws SecurityError", async () => {
    (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = class {
      constructor() {
        throw new DOMException("Blocked", "SecurityError");
      }
    };
    const { onStoredCustomFontsChanged } = await import("@/lib/customFontStore");
    const unsubscribe = onStoredCustomFontsChanged(() => {});
    expect(typeof unsubscribe).toBe("function");
    expect(() => unsubscribe()).not.toThrow();
  });

  it("setAppTheme does not throw when window.localStorage getter throws SecurityError", async () => {
    const fakeWindow: Record<string, unknown> = {};
    Object.defineProperty(fakeWindow, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
    vi.stubGlobal("window", fakeWindow);
    try {
      const { setAppTheme } = await import("@/lib/appTheme");
      expect(() => setAppTheme("dark", true)).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("TabPresenceNotice guards BroadcastChannel construction against SecurityError", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/TabPresenceNotice.tsx"), "utf8");
    const start = source.indexOf("new BroadcastChannel(");
    expect(start).toBeGreaterThan(-1);
    const before = source.slice(Math.max(0, start - 120), start);
    expect(before).toContain("try");
  });

  it("page.tsx startup effect does not access window.localStorage unguarded", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).not.toContain("migrateLegacyStorageKeys(window.localStorage)");
    expect(source).not.toContain('window.localStorage.removeItem("layerling.activeChallengeTutorial")');
  });
});
