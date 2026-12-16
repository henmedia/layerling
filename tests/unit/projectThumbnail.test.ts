import { describe, expect, it } from "vitest";
import {
  pictureIsBlack,
  picturedBoxes,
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

  it("knows a picture the graphics card left black (Discussion #2622)", () => {
    expect(pictureIsBlack([0, 0, 0, 255, 0, 0, 0, 255])).toBe(true);
    expect(pictureIsBlack([0, 0, 0, 255, 0, 0, 1, 255])).toBe(false);
    // The darkest background of the view is still a picture.
    expect(pictureIsBlack([0x14, 0x12, 0x10, 255])).toBe(false);
  });

  describe("which bodies a card's picture is framed on (Discussion #2622)", () => {
    const box = (x: number, size = 40, y = 0, z = 0) => ({
      min: [x - size / 2, y, z - size / 2] as [number, number, number],
      max: [x + size / 2, y + size, z + size / 2] as [number, number, number],
    });

    it("leaves out a part far from the rest, on any axis and in any order", () => {
      expect(picturedBoxes([box(0), box(60), box(2000, 20)])).toEqual([0, 1]);
      expect(picturedBoxes([box(-8000), box(0), box(60)])).toEqual([1, 2]);
      expect(picturedBoxes([box(0), box(60), box(0, 20, 50000)])).toEqual([0, 1]);
      expect(picturedBoxes([box(0), box(60), box(0, 20, 0, -3000)])).toEqual([0, 1]);
    });

    it("with one part on each side keeps the one on the plate", () => {
      expect(picturedBoxes([box(2000, 20), box(0)])).toEqual([1]);
      expect(picturedBoxes([box(0), box(2000, 20)])).toEqual([0]);
    });

    it("keeps every part of an ordinary design", () => {
      expect(picturedBoxes([])).toEqual([]);
      expect(picturedBoxes([box(5000)])).toEqual([0]);
      // Two small parts in opposite corners of a plate.
      expect(picturedBoxes([box(-170, 5), box(170, 5)])).toEqual([0, 1]);
      // Small parts on the first and the last of five plates, the ones between still empty, and two brackets 0.6 m apart.
      expect(picturedBoxes([box(0, 15), box(1080, 15)])).toEqual([0, 1]);
      expect(picturedBoxes([box(0, 30), box(600, 30)])).toEqual([0, 1]);
      // A row of build plates.
      const row = Array.from({ length: 20 }, (_, index) => box(index * 300));
      expect(picturedBoxes(row)).toHaveLength(20);
      // A large design with a part beside it: the rest is still well seen.
      expect(picturedBoxes([box(0, 900), box(2500, 100)])).toEqual([0, 1]);
      // Scattered everywhere: no part is the design and the others strays.
      expect(picturedBoxes([box(0), box(5000), box(10000)])).toEqual([0, 1, 2]);
    });

    it("never frames a body without finite corners", () => {
      expect(picturedBoxes([box(0), box(Number.NaN), box(Infinity)])).toEqual([0]);
    });
  });
});
