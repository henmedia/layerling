import { describe, expect, it } from "vitest";
import { layerAtHeight } from "@/lib/layerCheck";

describe("Audit gp35-74: layerAtHeight stays consistent across IEEE 754 layer boundaries", () => {
  it("maps exact multiples of 0.2 mm (including 0.6, 1.2, 1.4) to the layer starting at that height", () => {
    const result = {
      layerHeight: 0.2,
      layers: Array.from({ length: 20 }, (_, index) => ({
        number: index + 1,
        bottom: index * 0.2,
        top: (index + 1) * 0.2,
        areaMm2: 100,
        islands: 1,
      })),
    };
    for (let step = 0; step < 15; step += 1) {
      const height = Number((step * 0.2).toFixed(1));
      expect(layerAtHeight(result, height), `height ${height} mm`).toBe(step + 1);
    }
    expect(layerAtHeight(result, 0.19)).toBe(1);
    expect(layerAtHeight(result, -1)).toBe(1);
    expect(layerAtHeight(result, 100)).toBe(20);
  });
});
