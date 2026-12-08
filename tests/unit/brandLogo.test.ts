import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND_LOGO_DEFAULT,
  BRAND_LOGO_FAVICON_BOOT_SCRIPT,
  BRAND_LOGO_XMAS,
  getBrandLogoSrc,
  isDecember,
} from "@/lib/brandLogo";

describe("brandLogo", () => {
  it("switches to the separate December logo for the entire month of December", () => {
    expect(isDecember(new Date(2026, 10, 30, 23, 59, 59))).toBe(false);
    expect(isDecember(new Date(2026, 11, 1, 0, 0, 0))).toBe(true);
    expect(isDecember(new Date(2026, 11, 24, 12, 0, 0))).toBe(true);
    expect(isDecember(new Date(2026, 11, 31, 23, 59, 59))).toBe(true);
    expect(isDecember(new Date(2027, 0, 1, 0, 0, 0))).toBe(false);

    expect(getBrandLogoSrc(new Date(2026, 10, 30))).toBe(BRAND_LOGO_DEFAULT);
    expect(getBrandLogoSrc(new Date(2026, 11, 1))).toBe(BRAND_LOGO_XMAS);
    expect(getBrandLogoSrc(new Date(2026, 11, 31))).toBe(BRAND_LOGO_XMAS);
    expect(getBrandLogoSrc(new Date(2027, 0, 1))).toBe(BRAND_LOGO_DEFAULT);
  });

  it("uses two distinct public SVG assets that both exist on disk", () => {
    expect(BRAND_LOGO_XMAS).not.toBe(BRAND_LOGO_DEFAULT);
    expect(BRAND_LOGO_FAVICON_BOOT_SCRIPT).toContain(BRAND_LOGO_XMAS);

    const publicDir = path.resolve(process.cwd(), "apps/web/public");
    for (const assetUrl of [BRAND_LOGO_DEFAULT, BRAND_LOGO_XMAS]) {
      const filePath = path.join(publicDir, assetUrl.replace(/^\//, ""));
      expect(fs.existsSync(filePath), `${filePath} should exist`).toBe(true);
      const svg = fs.readFileSync(filePath, "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain('viewBox="0 0 64 64"');
    }
  });

  it("ships the downloadable brand kit assets and logos.html page", () => {
    const publicDir = path.resolve(process.cwd(), "apps/web/public");
    const requiredFiles = [
      "logos.html",
      "assets/layerling/layerling-logo.svg",
      "assets/layerling/layerling-logo-512.png",
      "assets/layerling/layerling-logo-1024.png",
      "assets/layerling/layerling-wordmark-light.svg",
      "assets/layerling/layerling-wordmark-light.png",
      "assets/layerling/layerling-wordmark-dark.svg",
      "assets/layerling/layerling-wordmark-dark.png",
      "assets/layerling/layerling-icon.svg",
      "assets/layerling/layerling-icon-512.png",
      "assets/layerling/layerling-brand-kit.zip",
    ];
    for (const rel of requiredFiles) {
      const full = path.join(publicDir, rel);
      expect(fs.existsSync(full), `${rel} should exist`).toBe(true);
      expect(fs.statSync(full).size, `${rel} should be non-empty`).toBeGreaterThan(0);
    }
  });
});
