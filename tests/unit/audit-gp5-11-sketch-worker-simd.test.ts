import { afterEach, describe, expect, it, vi } from "vitest";
import { CAD_KERNEL_NEEDS_SIMD_MESSAGE } from "@/lib/wasmSupport";

describe("sketchCad.worker WebAssembly SIMD guard (audit gp5-11)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("posts the localized SIMD refusal before attempting to load occt-wasm when SIMD is unsupported", async () => {
    vi.doMock("@/lib/wasmSupport", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/wasmSupport")>();
      return {
        ...actual,
        assertCadKernelRunnable: () => {
          throw new Error(actual.CAD_KERNEL_NEEDS_SIMD_MESSAGE);
        },
      };
    });

    const posted: unknown[] = [];
    const originalSelf = globalThis.self;
    const mockSelf = {
      postMessage(message: unknown) {
        posted.push(message);
      },
      onmessage: null as ((event: MessageEvent) => void) | null,
    };
    Object.defineProperty(globalThis, "self", { value: mockSelf, configurable: true, writable: true });

    try {
      await import("@/workers/sketchCad.worker");
      expect(typeof mockSelf.onmessage).toBe("function");
      mockSelf.onmessage!({
        data: { type: "remesh", requestId: 42, brep: "", deflection: { linear: 0.1, angular: 0.5 }, capped: { linear: 0.1, angular: 0.5 } },
      } as MessageEvent);
      await new Promise((resolve) => setTimeout(resolve, 20));
      const reply = posted.find((entry) => typeof entry === "object" && entry !== null && (entry as { requestId?: number }).requestId === 42) as { type?: string; message?: string } | undefined;
      expect(reply?.type).toBe("error");
      expect(reply?.message).toBe(CAD_KERNEL_NEEDS_SIMD_MESSAGE);
    } finally {
      Object.defineProperty(globalThis, "self", { value: originalSelf, configurable: true, writable: true });
    }
  });
});
