import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import {
  calibratedReferenceImage,
  newImageSides,
  referenceImagePixelDistance,
  referenceImageShape,
} from "@/lib/referenceImage";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwMYAAAZ8QHvGmkkmQAAAABJRU5ErkJggg==";
const SVG_DATA = "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E";

describe("Audit gp29-06: referenceImage sizing, calibration, and 0x0 SVG", () => {
  it("falls back to default proportions instead of returning NaN or distorting when newImageSides receives width <= 0 or non-finite", () => {
    for (const badWidth of [0, -10, -0.001, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const sides = newImageSides(1600, 800, badWidth);
      expect(Number.isFinite(sides.width), `width for ${String(badWidth)}`).toBe(true);
      expect(Number.isFinite(sides.depth), `depth for ${String(badWidth)}`).toBe(true);
      expect(sides).toEqual({ width: 100, depth: 50 });
    }
    // Extreme positive finite widths must not overflow/underflow to NaN or lose proportions.
    expect(newImageSides(100, 1000, 1e308)).toEqual({ width: 200, depth: 2000 });
    expect(newImageSides(1600, 800, 1e-320)).toEqual({ width: 2, depth: 1 });
  });

  it("keeps valid newImageSides inputs unchanged", () => {
    expect(newImageSides(945, 945)).toEqual({ width: 100, depth: 100 });
    expect(newImageSides(1600, 800)).toEqual({ width: 100, depth: 50 });
    expect(newImageSides(800, 1600)).toEqual({ width: 50, depth: 100 });
    expect(newImageSides(2000, 10)).toEqual({ width: 200, depth: 1 });
    expect(newImageSides(10, 2000)).toEqual({ width: 1, depth: 200 });
    expect(newImageSides(100, 1000, 500)).toEqual({ width: 200, depth: 2000 });
    expect(newImageSides(800, 600, 80)).toEqual({ width: 80, depth: 60 });
  });

  it("keeps proportions when calibratedReferenceImage hits the 1 mm or 2000 mm side bounds", () => {
    // Thin 200 x 1 mm picture scaled down by 0.5x: old code clamped depth to 1 independently -> 100 x 1 (distorted 2x).
    const thin = referenceImageShape({ dataUrl: PNG, mimeType: "image/png", pixelWidth: 2000, pixelHeight: 10 }, "Thin", "thin");
    expect({ width: thin.width, depth: thin.depth }).toEqual({ width: 200, depth: 1 });
    const down = calibratedReferenceImage(thin, 10, 5)!;
    expect(down).toEqual({ width: 200, depth: 1, size: 200 });

    // 2:1 picture scaled up past 2000 mm: old code returned 2000 x 1500 (4:3 instead of 2:1).
    const wide = referenceImageShape({ dataUrl: PNG, mimeType: "image/png", pixelWidth: 1600, pixelHeight: 800 }, "Wide", "wide");
    const up = calibratedReferenceImage(wide, 1, 30)!;
    expect(up).toEqual({ width: 2000, depth: 1000, size: 2000 });

    // 2:1 picture scaled down below 1 mm: old code returned 1 x 1 (1:1 instead of 2:1).
    const tiny = calibratedReferenceImage(wide, 100, 1)!;
    expect(tiny).toEqual({ width: 2, depth: 1, size: 2 });

    // Extreme factor overflow/underflow stays finite and keeps 2:1 proportions.
    expect(calibratedReferenceImage(wide, 1e-5, 1e308)).toEqual({ width: 2000, depth: 1000, size: 2000 });
    expect(calibratedReferenceImage(wide, 1e308, 1e-5)).toEqual({ width: 2, depth: 1, size: 2 });

    // Ordinary calibration within bounds stays identical.
    const normal = calibratedReferenceImage(wide, 40, 85)!;
    expect(normal.width).toBeCloseTo(212.5, 6);
    expect(normal.depth).toBeCloseTo(106.25, 6);
    expect(normal.size).toBeCloseTo(212.5, 6);
  });

  it("handles 0 x 0 pixel SVG images in both reference and sketch .lyl round-trips", async () => {
    expect(newImageSides(0, 0)).toEqual({ width: 100, depth: 100 });
    const svgRef = referenceImageShape(
      { dataUrl: SVG_DATA, mimeType: "image/svg+xml", pixelWidth: 0, pixelHeight: 0 },
      "Vector",
      "svg-ref",
    );
    expect(svgRef.width).toBe(100);
    expect(svgRef.depth).toBe(100);
    expect(
      referenceImagePixelDistance(
        svgRef as Parameters<typeof referenceImagePixelDistance>[0],
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ),
    ).toBeCloseTo(100, 6);
    expect(calibratedReferenceImage(svgRef, 50, 100)).toEqual({ width: 200, depth: 200, size: 200 });

    const sketchWithZeroSvg = {
      id: "sk-svg-0",
      name: "Sketch",
      kind: "sketch",
      color: "#d41721",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
      sketchProfile: {
        points: [
          { id: "p1", x: 0, z: 0 },
          { id: "p2", x: 10, z: 0 },
          { id: "p3", x: 0, z: 10 },
        ],
        segments: [
          { id: "s1", startId: "p1", endId: "p2" },
          { id: "s2", startId: "p2", endId: "p3" },
          { id: "s3", startId: "p3", endId: "p1" },
        ],
        images: [{
          id: "img-svg-0",
          name: "vector.svg",
          dataUrl: SVG_DATA,
          mimeType: "image/svg+xml",
          pixelWidth: 0,
          pixelHeight: 0,
          x: 0,
          z: 0,
          width: 100,
          depth: 100,
          opacity: 0.55,
          lockAspect: true,
          locked: false,
        }],
      },
    } as unknown as WorkplaneShape;

    const bytes = await exportLylProject({
      projectId: "svg-zero-roundtrip",
      projectName: "SVG Zero",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [svgRef, sketchWithZeroSvg],
      history: [editorHistoryEntry([svgRef, sketchWithZeroSvg], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    const restoredRef = restored.shapes.find((s) => s.id === "svg-ref")!;
    expect(restoredRef.imagePlate?.pixelWidth).toBe(0);
    expect(restoredRef.imagePlate?.pixelHeight).toBe(0);
    const restoredSketchImg = restored.shapes.find((s) => s.id === "sk-svg-0")!.sketchProfile?.images?.[0];
    expect(restoredSketchImg?.pixelWidth).toBe(0);
    expect(restoredSketchImg?.pixelHeight).toBe(0);
  });
});
