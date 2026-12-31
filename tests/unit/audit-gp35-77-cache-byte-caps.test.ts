import { describe, expect, it } from "vitest";
import { clearRegisteredSessionCaches, trimByteLru } from "@/lib/sessionCacheRelease";
import { archPartBuild } from "@/lib/archPartShape";
import { pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { ownGreyImage } from "@/lib/surfaceTextureImages";

describe("audit gp35-77: byte-bounded geometry and image caches with editor-close release", () => {
  it("enforces both byte budget and count limit while keeping at least the newest entry", () => {
    const map = new Map<string, Uint8Array>();
    const add = (key: string, bytes: number) => {
      map.delete(key);
      map.set(key, new Uint8Array(bytes));
      trimByteLru(map, 10, 1024, (v) => v.byteLength);
    };

    // 4 entries of 400 bytes each would exceed 1024 bytes even though count (4) <= 10.
    add("a", 400);
    add("b", 400);
    add("c", 400);
    add("d", 400);
    expect([...map.keys()]).toEqual(["c", "d"]);
    expect([...map.values()].reduce((s, v) => s + v.byteLength, 0)).toBe(800);

    // A single entry larger than the budget is kept alone so immediate follow-up reads still hit.
    add("huge", 2048);
    expect([...map.keys()]).toEqual(["huge"]);

    // Adding a smaller entry after the huge one evicts the huge entry once size > 1.
    add("small", 128);
    expect([...map.keys()]).toEqual(["small"]);
  });

  it("evicts large own surface texture images by byte budget before count cap and clears on session end", () => {
    clearRegisteredSessionCaches();
    // Each 2048x3072 greyscale image is 6 MB; 3 would be 18 MB > 16 MB cap even though count 3 <= 4.
    const makeImg = (fill: number) => {
      const bytes = new Uint8Array(2048 * 3072);
      bytes[0] = fill;
      bytes[bytes.length - 1] = fill;
      return { width: 2048, height: 3072, data: Buffer.from(bytes).toString("base64") };
    };
    const img1 = makeImg(11);
    const img2 = makeImg(22);
    const img3 = makeImg(33);

    const first = ownGreyImage(img1);
    expect(ownGreyImage(img1)).toBe(first); // cache hit
    ownGreyImage(img2);
    ownGreyImage(img3);
    // img1 was evicted by the 16 MB byte budget (6+6+6=18 > 16), so asking for img1 rebuilds a new buffer.
    const rebuilt = ownGreyImage(img1);
    expect(rebuilt).not.toBe(first);
    expect(rebuilt.data[0]).toBe(11);

    // Closing the editor clears registered caches and rebuilds identical values on next use.
    clearRegisteredSessionCaches();
    const afterClear = ownGreyImage(img1);
    expect(afterClear).not.toBe(rebuilt);
    expect(afterClear.data[0]).toBe(11);
  }, 30_000);

  it("clears archPart and pictureFrame caches on editor close and rebuilds bit-identical triangles", () => {
    const arch1 = archPartBuild({ archPartModel: "window" });
    expect(archPartBuild({ archPartModel: "window" })).toBe(arch1);

    const frame1 = pictureFrameTriangles({ width: 90, depth: 70, height: 12, pictureFrame: { openingWidth: 70, openingHeight: 50 } as never });
    clearRegisteredSessionCaches();

    const arch2 = archPartBuild({ archPartModel: "window" });
    expect(arch2).not.toBe(arch1);
    expect(arch2.positions).toEqual(arch1.positions);

    const frame2 = pictureFrameTriangles({ width: 90, depth: 70, height: 12, pictureFrame: { openingWidth: 70, openingHeight: 50 } as never });
    expect(frame2).toEqual(frame1);
  });
});
