import { describe, expect, it } from "vitest";
import { normalizeSurfaceTexture, surfaceTextureImageTile } from "@/lib/surfaceTexture";
import { SURFACE_TEXTURE_LABELS } from "@/lib/surfaceTextureShape";
import { SURFACE_TEXTURE_ROUND_IMAGES, surfaceTexturePresetImage, type GreyImage } from "@/lib/surfaceTextureImages";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

const at = (image: GreyImage, x: number, y: number) => image.data[y * image.width + x];

describe("the tree rings image (Discussion #2309)", () => {
  it("is a round ready image with a label and a tile width", () => {
    expect(normalizeSurfaceTexture({ pattern: "image", image: "treeRings" }).image).toBe("treeRings");
    expect(SURFACE_TEXTURE_ROUND_IMAGES).toContain("treeRings");
    expect(surfaceTextureImageTile("treeRings")).toBeGreaterThanOrEqual(45);
    const key = SURFACE_TEXTURE_LABELS.image.treeRings as keyof typeof MESSAGES_EN;
    expect(MESSAGES_EN[key]).toBe("Tree rings");
    expect(MESSAGES_DE[key]).toBe("Jahresringe");
  });

  it("keeps the corners flat and lays a raised band of bark round the disc", () => {
    const image = surfaceTexturePresetImage("treeRings", 256);
    for (const [x, y] of [[0, 0], [255, 0], [0, 255], [255, 255], [10, 10]]) expect(at(image, x, y)).toBe(0);
    // Round the bark band, nearly everywhere raised.
    let raised = 0;
    for (let k = 0; k < 72; k += 1) {
      const turn = (k / 72) * 2 * Math.PI, r = 0.92 * 0.47 * 256;
      if (at(image, Math.round(127.5 + r * Math.cos(turn)), Math.round(127.5 - r * Math.sin(turn))) > 90) raised += 1;
    }
    expect(raised).toBeGreaterThan(60);
  });

  it("draws many annual rings from the pith outwards, not evenly far apart", () => {
    const image = surfaceTexturePresetImage("treeRings", 512);
    // Ring lines crossed along a ray to the left, from the middle to the bark.
    const peaks: number[] = [];
    for (let x = 250; x > 60; x -= 1) {
      const here = at(image, x, 256);
      if (here > 200 && at(image, x + 1, 256) <= here && at(image, x - 1, 256) < here) peaks.push(x);
    }
    expect(peaks.length).toBeGreaterThanOrEqual(12);
    const gaps = peaks.slice(1).map((x, i) => peaks[i] - x).filter((gap) => gap > 2);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(2);
  });

  it("cuts a few drying cracks in from the bark, down to the bottom", () => {
    const image = surfaceTexturePresetImage("treeRings", 512);
    // Round a circle just inside the bark, the wood dips to nothing only in the cracks.
    let runs = 0, wasDown = false;
    for (let k = 0; k <= 2000; k += 1) {
      const turn = (k / 2000) * 2 * Math.PI, r = 0.8 * 0.47 * 512;
      const down = at(image, Math.round(255.5 + r * Math.cos(turn)), Math.round(255.5 - r * Math.sin(turn))) < 20;
      if (down && !wasDown) runs += 1;
      wasDown = down;
    }
    expect(runs).toBeGreaterThanOrEqual(2);
    expect(runs).toBeLessThanOrEqual(4);
  });
});
