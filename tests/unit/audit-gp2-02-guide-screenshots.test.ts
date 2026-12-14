import { describe, expect, it } from "vitest";
import { browserFillsScreen } from "@/lib/focusMode";
import { scenes } from "../../scripts/guide-scenes.mjs";
import { deviceMetrics, parseCliOption } from "../../scripts/guide-screenshots.mjs";

describe("audit gp2-02: guide-screenshots and guide-scenes viewport metrics", () => {
  it("keeps screenWidth and screenHeight larger than the viewport so F11 focus mode stays off", () => {
    for (const [w, h] of [[1280, 800], [1280, 1180], [1440, 900]] as const) {
      const metrics = deviceMetrics(w, h);
      expect(
        browserFillsScreen({
          innerWidth: metrics.width,
          innerHeight: metrics.height,
          outerWidth: metrics.width,
          screen: { width: metrics.screenWidth, height: metrics.screenHeight },
        }),
      ).toBe(false);
    }
  });

  it("property-reset preserves non-fullscreen screen metrics and restores viewport size on error", async () => {
    const overrides: Array<{ width: number; height: number; screenWidth: number; screenHeight: number }> = [];
    const ctx = {
      WIDTH: 1400,
      HEIGHT: 900,
      async setViewportSize(w = 1400, h = 900) {
        overrides.push(deviceMetrics(w, h));
      },
      async goto() {
        throw new Error("simulated failure");
      },
      async clearScene() {},
      t: (k: string) => k,
      async mcp() {
        return { id: "c1" };
      },
      async wait() {},
      async shot() {},
    };

    await expect(scenes["property-reset"](ctx)).rejects.toThrow("simulated failure");
    expect(overrides).toHaveLength(2);
    expect(overrides[0]).toMatchObject({ width: 1400, height: 1180, screenWidth: 2040, screenHeight: 1580 });
    expect(overrides[1]).toMatchObject({ width: 1400, height: 900, screenWidth: 2040, screenHeight: 1300 });
  });

  it("falls back when a CLI flag has no value instead of returning undefined or the next flag", () => {
    expect(parseCliOption(["--lang"], "lang", "de,en")).toBe("de,en");
    expect(parseCliOption(["--lang", "--only", "paint"], "lang", "de,en")).toBe("de,en");
    expect(parseCliOption(["--lang", "en", "--only", "paint"], "only", "")).toBe("paint");
  });
});
