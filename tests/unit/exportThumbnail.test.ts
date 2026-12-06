import { afterEach, describe, expect, it, vi } from "vitest";
import { capturedDesignPicture, EXPORT_PICTURE_DEADLINE_MS, exportThumbnail } from "@/lib/backupDownload";

type Capture = (onlyIds?: readonly string[]) => Promise<string>;
const setCapture = (capture: Capture) => vi.stubGlobal("window", { layerlingCaptureCanvasAsync: capture });

afterEach(() => vi.unstubAllGlobals());

describe("the picture an export asks the view for (3MF thumbnail)", () => {
  it("goes without it when the view never answers (hidden tab)", async () => {
    setCapture(() => new Promise<string>(() => undefined));
    expect(await capturedDesignPicture(undefined, 20)).toBe("");
  });

  it("gives what the view gives within the deadline", async () => {
    setCapture(async () => "data:image/png;base64,AAAA");
    expect(await capturedDesignPicture(undefined, 1000)).toBe("data:image/png;base64,AAAA");
  });

  it("asks for nothing for other formats, hidden shapes, reference images and an empty list", async () => {
    const capture = vi.fn<Capture>(async () => "");
    setCapture(capture);
    expect(await exportThumbnail("stl", [{ id: "a" }])).toBeUndefined();
    expect(await exportThumbnail("3mf", [])).toBeUndefined();
    expect(await exportThumbnail("3mf", [{ id: "h", hidden: true }, { id: "r", imagePlate: {} }])).toBeUndefined();
    expect(capture).not.toHaveBeenCalled();
  });

  it("names only the shapes that go into the file", async () => {
    const capture = vi.fn<Capture>(async () => "");
    setCapture(capture);
    await exportThumbnail("3mf", [{ id: "a" }, { id: "h", hidden: true }, { id: "r", imagePlate: {} }, { id: "b" }]);
    expect(capture).toHaveBeenCalledWith(["a", "b"]);
  });

  it("goes without it when the picture is made too slowly, whatever step stands still", async () => {
    vi.useFakeTimers();
    try {
      setCapture(() => new Promise<string>(() => undefined));
      const result = exportThumbnail("3mf", [{ id: "a" }]);
      await vi.advanceTimersByTimeAsync(EXPORT_PICTURE_DEADLINE_MS + 1);
      expect(await result).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
