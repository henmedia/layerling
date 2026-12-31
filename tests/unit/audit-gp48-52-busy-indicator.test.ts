import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/editorBooleans", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/editorBooleans")>();
  return {
    ...actual,
    faceReadPositions: vi.fn(async () => new Float64Array([0, 0, 0])),
  };
});

describe("Audit gp48-52: busy indicator for page-fallback tasks and editor status pill", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("signals geometry busy on wholeOnThePage success, error, and abort, and stays quiet for quiet face reads", async () => {
    vi.resetModules();
    const { wholeOnThePage, faceReadPositionsOffThread, subscribeGeometryBusy } = await import("@/lib/geometryWorker");
    const events: boolean[] = [];
    const unsub = subscribeGeometryBusy((busy) => events.push(busy));

    // 1. Success: busy -> true, then false
    const value = await wholeOnThePage(async () => 42);
    expect(value).toBe(42);
    expect(events).toEqual([true, false]);

    // 2. Error: busy -> true, then false even on rejection
    events.length = 0;
    await expect(wholeOnThePage(async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(events).toEqual([true, false]);

    // 3. Abort while pending: busy -> true, then false immediately on abort
    events.length = 0;
    const controller = new AbortController();
    let releaseWork: (() => void) | undefined;
    const pending = wholeOnThePage(() => new Promise<string>((resolve) => {
      releaseWork = () => resolve("late");
    }), controller.signal);
    void pending;
    await Promise.resolve();
    expect(events).toEqual([true]);
    controller.abort();
    expect(events).toEqual([true, false]);
    releaseWork?.();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(events).toEqual([true, false]);

    // 4. Quiet face read on a non-worker shape must not emit busy=true
    events.length = 0;
    const box = { id: "box", kind: "box", width: 10, depth: 10, height: 10, size: 10, x: 0, z: 0, elevation: 0, rotation: 0, color: "#fff" } as unknown as WorkplaneShape;
    await faceReadPositionsOffThread(box, undefined, true);
    expect(events).not.toContain(true);

    unsub();
  }, 15_000);

  it("uses working notice mode for geometry busy pill and editor .lyl opening", () => {
    const editorSrc = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editorSrc).toContain('setNotice(t("status.computing"), "working")');
    expect(editorSrc).toContain('const validating = t("status.validatingFile", { name: projectFiles[0].name });');
    expect(editorSrc).toContain('setNotice(validating, "working");');
    expect(editorSrc).toContain('if (noticeRef.current === validating) dismissNotice();');
  });
});
