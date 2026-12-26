import { afterEach, describe, expect, it, vi } from "vitest";
import { capturedDesignPicture, EXPORT_PICTURE_DEADLINE_MS } from "@/lib/backupDownload";
import { editorSource } from "./editorPiece";

const PICTURE = "data:image/png;base64,AAAA";
const never = () => new Promise<string>(() => undefined);

function page(hidden: boolean, capture: () => Promise<string>) {
  const view = { hidden };
  vi.stubGlobal("window", { layerlingCaptureCanvasAsync: capture });
  vi.stubGlobal("document", view);
  vi.useFakeTimers();
  return view;
}

async function settledWithin(work: Promise<string>, ms: number) {
  let result: string | undefined;
  void work.then((picture) => { result = picture; });
  await vi.advanceTimersByTimeAsync(ms);
  return result;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("saving a design while its window is hidden (gp35-29)", () => {
  it("goes on without a picture: a hidden window never gives one", async () => {
    page(true, never);
    expect(await settledWithin(capturedDesignPicture(), EXPORT_PICTURE_DEADLINE_MS + 50)).toBe("");
  });

  it("goes on too when the window is hidden while the picture is being taken", async () => {
    const view = page(false, never);
    const work = capturedDesignPicture();
    expect(await settledWithin(work, 100)).toBeUndefined();
    view.hidden = true;
    expect(await settledWithin(work, 2 * EXPORT_PICTURE_DEADLINE_MS)).toBe("");
  });

  it("still waits for a slow picture in a window that is shown", async () => {
    page(false, () => new Promise((resolve) => { setTimeout(() => resolve(PICTURE), 20_000); }));
    expect(await settledWithin(capturedDesignPicture(), 21_000)).toBe(PICTURE);
  });

  it("waits as before where the picture is a must, saving to the server by hand", async () => {
    page(true, () => new Promise((resolve) => { setTimeout(() => resolve(PICTURE), 20_000); }));
    expect(await settledWithin(capturedDesignPicture(undefined, Infinity), 21_000)).toBe(PICTURE);
    expect(editorSource("const thumbnailDataUrl = await capturedDesignPicture(", ";")).toContain('target === "shared" ? Infinity : undefined');
  });
});
