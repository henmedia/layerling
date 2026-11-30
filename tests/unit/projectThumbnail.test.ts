import { describe, expect, it } from "vitest";
import {
  projectThumbnailDimensions,
  projectThumbnailSceneChanged,
  viewCanBePictured,
} from "@/lib/projectThumbnail";

describe("project thumbnails", () => {
  it("reduces a high-DPI editor canvas to the thumbnail bounds", () => {
    expect(projectThumbnailDimensions(2048, 992)).toEqual({ width: 512, height: 248 });
    expect(projectThumbnailDimensions(800, 1200)).toEqual({ width: 213, height: 320 });
    expect(projectThumbnailDimensions(320, 180)).toEqual({ width: 320, height: 180 });
  });

  it("captures only changed scenes within the same project", () => {
    const original = { projectId: "project-1", fingerprint: "scene-a" };
    expect(projectThumbnailSceneChanged(null, original)).toBe(false);
    expect(projectThumbnailSceneChanged(original, original)).toBe(false);
    expect(projectThumbnailSceneChanged(original, { ...original, fingerprint: "scene-b" })).toBe(true);
    expect(projectThumbnailSceneChanged(original, { projectId: "project-2", fingerprint: "scene-b" })).toBe(false);
  });

  it("takes no picture of a hidden view shrunk to one pixel (Discussion #2264)", () => {
    expect(viewCanBePictured(1280, 720, 2560, 1440)).toBe(true);
    // Behind the start page: display none, no layout size, a drawing buffer of one pixel.
    expect(viewCanBePictured(0, 0, 1, 1)).toBe(false);
    expect(viewCanBePictured(1280, 720, 1, 1)).toBe(false);
    expect(viewCanBePictured(0, 0, 2560, 1440)).toBe(false);
    expect(viewCanBePictured(Number.NaN, 720, 2560, 1440)).toBe(false);
  });
});
