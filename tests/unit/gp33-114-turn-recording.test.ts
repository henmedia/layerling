// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { TurnPictures } from "@/lib/turnRecording";
import type { TurnSaving } from "@/lib/useTurnRecording";

/* The turn saved as a video or a GIF (Discussion #3031): in a covered window, and when its code does not load. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const code = vi.hoisted(() => ({ loads: true, encodes: true }));
vi.mock("@/lib/programFileRepair", () => ({
  loadRepairing: (load: () => Promise<unknown>) => (code.loads ? load() : Promise.reject(new Error("Loading chunk 77 failed.\n(error: http://localhost:3000/_next/static/chunks/77.a.js)"))),
}));
vi.mock("mediabunny", () => ({
  canEncodeVideo: async () => code.encodes,
  BufferTarget: class { buffer = new ArrayBuffer(8); },
  CanvasSource: class { add = async () => undefined; },
  Mp4OutputFormat: class {},
  WebMOutputFormat: class {},
  Output: class { addVideoTrack() {} start = async () => undefined; finalize = async () => undefined; cancel = async () => undefined; },
}));

const pictures = (): TurnPictures => ({
  width: 8,
  height: 4,
  canvas: null as unknown as HTMLCanvasElement,
  draw: () => ({ data: new Uint8ClampedArray(8 * 4 * 4) }) as unknown as ImageData,
  close: () => undefined,
});

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  code.loads = true;
  code.encodes = true;
  delete (window as { layerlingTurnPictures?: unknown }).layerlingTurnPictures;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

/** The presentation's "Save" as the editor holds it. */
async function saving(download: (name: string, blob: Blob) => Promise<void> = async () => undefined) {
  vi.stubGlobal("VideoEncoder", class {});
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  window.layerlingTurnPictures = pictures;
  const { useTurnRecording } = await import("@/lib/useTurnRecording");
  const held: { now: TurnSaving; allow: (allowed: boolean) => Promise<void> } = {
    now: null as unknown as TurnSaving,
    allow: async (allowed) => act(async () => root!.render(createElement(Holder, { allowed }))),
  };
  function Holder({ allowed }: { allowed: boolean }) {
    held.now = useTurnRecording({ allowed, projectName: () => "Cup", plateIds: () => undefined, download });
    return null;
  }
  root = createRoot(document.createElement("div"));
  await held.allow(true);
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return held;
}

describe("saving the turn (Discussion #3031)", () => {
  it("waits for no timer between two pictures: a covered window gives it one a second, later one a minute", async () => {
    const { recordTurn } = await import("@/lib/turnRecording");
    const timer = vi.spyOn(globalThis, "setTimeout");
    for (const format of ["gif", "video"] as const) {
      await recordTurn(format, { open: pictures, signal: new AbortController().signal, onProgress: () => undefined });
    }
    expect(timer).not.toHaveBeenCalled();
  });

  it("does not say the browser cannot write videos when only the code for it did not load", async () => {
    code.loads = false;
    const missing = vi.fn();
    window.addEventListener("layerling:program-file-missing", missing);
    const hold = await saving();
    expect(hold.now.videoKind).toBeUndefined();
    expect(missing).not.toHaveBeenCalled();
    await act(async () => { await expect(hold.now.save("video")).rejects.toThrow(t("error.programPartLoadFailed")); });
    expect(missing).toHaveBeenCalledTimes(1);
    window.removeEventListener("layerling:program-file-missing", missing);
    code.loads = true;
    await act(async () => { await expect(hold.now.save("video")).resolves.toMatchObject({ fileName: "Cup.mp4", format: "mp4" }); });
    // The menu, open again in the same presentation, names the format now.
    expect(hold.now.videoKind).toBe("mp4");
  });

  it("still says so of a browser that cannot", async () => {
    code.encodes = false;
    const hold = await saving();
    expect(hold.now.videoKind).toBeNull();
    await act(async () => { await expect(hold.now.save("video")).rejects.toThrow(t("viewMode.saveNoVideo")); });
  });

  it("turns a second start away, stops when the presentation is left, and can start again afterwards", async () => {
    const files: string[] = [];
    const hold = await saving(async (name) => void files.push(name));
    let first: Promise<unknown> = Promise.resolve();
    await act(async () => {
      first = hold.now.save("gif");
      first.catch(() => undefined);
      await expect(hold.now.save("video")).rejects.toThrow(t("viewMode.saveBusy"));
    });
    await hold.allow(false);
    await act(async () => { await expect(first).rejects.toThrow(t("viewMode.saveCancelled")); });
    expect([files, hold.now.state.phase]).toEqual([[], "idle"]);
    await hold.allow(true);
    await act(async () => { await hold.now.save("gif"); });
    expect([files, hold.now.state.phase]).toEqual([["Cup.gif"], "done"]);
  });
});
