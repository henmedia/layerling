import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHROMIUM_CANDIDATES, findChromium } from "../../scripts/find-chromium.mjs";

const root = path.resolve(__dirname, "../..");

describe("audit gp-02: shared cross-platform Chromium lookup", () => {
  it("prefers configured env vars and falls back across Windows, macOS, and Linux candidates", () => {
    const custom = "/opt/custom/chrome";
    expect(findChromium(["EDGE_PATH", "CHROME_PATH"], (p) => p === custom, { EDGE_PATH: custom })).toBe(custom);
    expect(findChromium(["EDGE_PATH", "CHROME_PATH"], (p) => p === custom, { CHROME_PATH: custom })).toBe(custom);

    for (const candidate of CHROMIUM_CANDIDATES) {
      expect(findChromium(["EDGE_PATH", "CHROME_PATH"], (p) => p === candidate, {})).toBe(candidate);
    }

    expect(findChromium(["EDGE_PATH", "CHROME_PATH"], () => false, {})).toBeNull();
  });

  it("is shared by guide-screenshots, build-brand-kit, and render-social-card", () => {
    for (const script of [
      "scripts/guide-screenshots.mjs",
      "scripts/build-brand-kit.mjs",
      "scripts/render-social-card.mjs",
    ]) {
      const source = readFileSync(path.join(root, script), "utf8");
      expect(source, script).toContain('from "./find-chromium.mjs"');
      expect(source, script).not.toContain("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe");
    }
  });
});
