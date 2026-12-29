import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readSrc = (rel: string) => readFileSync(resolve(process.cwd(), "apps/web/src", rel), "utf8").replace(/\r\n/g, "\n");

describe("Audit gp45-07: accessible names for transform handles, sketch range slider, and video-save cancel button", () => {
  it("gives transform handles and rotate handles explicit type=button and aria-label", () => {
    const src = readSrc("components/workplane/TransformOverlay.tsx");
    const transformStart = src.indexOf('className={`transform-handle ${handle.className}`}');
    expect(transformStart).toBeGreaterThan(-1);
    const transformWindow = src.slice(transformStart - 160, transformStart + 360);
    expect(transformWindow).toContain('type="button"');
    expect(transformWindow).toContain('aria-label={locked ? t("status.objectLocked") : handle.title}');

    const rotateStart = src.indexOf('className={`rotate-handle ${handle.className}`}');
    expect(rotateStart).toBeGreaterThan(-1);
    const rotateWindow = src.slice(rotateStart - 180, rotateStart + 420);
    expect(rotateWindow).toContain('type="button"');
    expect(rotateWindow).toContain('aria-label={locked ? t("status.objectLocked") : t("transform.rotateHandle")}');
  });

  it("gives the range slider in SketchImageRangeField an explicit aria-label", () => {
    const src = readSrc("components/SketchWorkspace.tsx");
    const fnStart = src.indexOf('className="range-property sketch-image-range"');
    expect(fnStart).toBeGreaterThan(-1);
    const rangeStart = src.indexOf('type="range"', fnStart);
    expect(rangeStart).toBeGreaterThan(fnStart);
    const rangeTag = src.slice(rangeStart - 20, src.indexOf("/>", rangeStart) + 2);
    expect(rangeTag).toContain("aria-label={label}");
  });

  it("gives the presentation video-save cancel button an explicit aria-label", () => {
    const src = readSrc("components/workplane/ViewModeExit.tsx");
    const cancelStart = src.indexOf('title={t("viewMode.saveCancelHint")}');
    expect(cancelStart).toBeGreaterThan(-1);
    const btnTag = src.slice(cancelStart - 80, cancelStart + 120);
    expect(btnTag).toContain('aria-label={t("viewMode.saveCancelHint")}');
  });
});
