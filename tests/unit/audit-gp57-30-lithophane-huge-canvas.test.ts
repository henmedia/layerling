// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { lithophanePhotoFromFile } from "@/components/workplane/LithophanePhotoCard";
import { lithophanePhotoBytes, LITHOPHANE_PHOTO_SIZE } from "@/lib/lithophane/photo";

const BROWSER_MAX_CANVAS_PIXELS = 16384 * 16384; // Chromium's 268M px canvas backing-store cap

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function runWithMockImage(naturalWidth: number, naturalHeight: number) {
  const allocated: Array<{ width: number; height: number }> = [];
  const origCreate = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((tag: string, options?: ElementCreationOptions) => {
    const el = origCreate(tag, options);
    if (tag.toLowerCase() === "canvas") {
      const canvas = el as HTMLCanvasElement;
      let painted = false;
      (canvas as unknown as { __painted?: () => boolean }).__painted = () => painted;
      canvas.getContext = (() => ({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
        drawImage(source: CanvasImageSource, _x: number, _y: number, w: number, h: number) {
          allocated.push({ width: canvas.width, height: canvas.height });
          const sourceOk = !(source instanceof HTMLCanvasElement)
            ? true
            : Boolean((source as unknown as { __painted?: () => boolean }).__painted?.());
          // Simulate Chromium's silent blank canvas when backing store exceeds 16384x16384 pixels.
          painted = sourceOk && canvas.width * canvas.height <= BROWSER_MAX_CANVAS_PIXELS && w > 0 && h > 0;
        },
        getImageData(_x: number, _y: number, w: number, h: number) {
          const data = new Uint8ClampedArray(w * h * 4);
          if (painted) {
            // Solid dark pixel (0, 0, 0, 255) when drawImage succeeded; all zeros (transparent -> white) if blank!
            for (let i = 0; i < data.length; i += 4) data[i + 3] = 255;
          }
          return { data, width: w, height: h } as ImageData;
        },
      })) as unknown as HTMLCanvasElement["getContext"];
    }
    return el;
  }) as typeof document.createElement);

  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => "blob:mock-litho"),
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal("Image", class MockImage {
    src = "";
    naturalWidth = naturalWidth;
    naturalHeight = naturalHeight;
    decode() {
      return Promise.resolve();
    }
  });

  return { allocated };
}

describe("audit gp57-30: lithophanePhotoFromFile caps intermediate downscale canvas size", () => {
  it("does not exceed safe canvas dimensions or turn blank white on a 36000x36000 image", async () => {
    const { allocated } = runWithMockImage(36000, 36000);
    const photo = await lithophanePhotoFromFile(new File(["x"], "huge.svg", { type: "image/svg+xml" }));

    expect(photo.width).toBe(LITHOPHANE_PHOTO_SIZE);
    expect(photo.height).toBe(LITHOPHANE_PHOTO_SIZE);
    // Every intermediate canvas must stay within 4 * LITHOPHANE_PHOTO_SIZE (4096) per side.
    for (const step of allocated) {
      expect(step.width).toBeLessThanOrEqual(LITHOPHANE_PHOTO_SIZE * 4);
      expect(step.height).toBeLessThanOrEqual(LITHOPHANE_PHOTO_SIZE * 4);
    }
    // Pixels must preserve the dark image (0), not silently turn blank white (255).
    const bytes = lithophanePhotoBytes(photo)!;
    expect(bytes[0]).toBe(0);
  });

  it("keeps identical halving steps for normal photos up to 8192px", async () => {
    const { allocated } = runWithMockImage(4000, 3000);
    const photo = await lithophanePhotoFromFile(new File(["x"], "normal.png", { type: "image/png" }));

    expect(photo.width).toBe(1024);
    expect(photo.height).toBe(768);
    expect(allocated).toEqual([
      { width: 2000, height: 1500 },
      { width: 1024, height: 768 },
    ]);
  });
});
