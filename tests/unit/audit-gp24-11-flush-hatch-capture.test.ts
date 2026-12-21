import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing start anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp24-11: clean PNG export and design thumbnails hide flushHatchLayer", () => {
  it("hides state.flushHatchLayer inside window.layerlingCaptureImage", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const captureBlock = sliceBetween(
      source,
      "window.layerlingCaptureImage =",
      "const hidden = helpers.filter",
    );
    expect(captureBlock).toContain("state.flushHatchLayer");
  });

  it("hides state.flushHatchLayer inside takeDesignPicture and restores it in finally", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const pictureBlock = sliceBetween(
      source,
      "const takeDesignPicture = async",
      "window.layerlingCaptureCanvasAsync =",
    );
    expect(pictureBlock).toContain("state.flushHatchLayer");
    // Must push into leftOut (which finally restores) so flushHatchLayer visibility is always restored.
    expect(pictureBlock).toMatch(/state\.flushHatchLayer[\s\S]*?leftOut\.push\(state\.flushHatchLayer\)/);
  });
});
