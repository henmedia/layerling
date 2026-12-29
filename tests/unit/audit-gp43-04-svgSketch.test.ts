// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { MAX_SVG_SKETCH_SEGMENTS, sketchImportFromSvg } from "@/lib/svgSketch";

function segmentSpan(
  start: { x: number; z: number; handleOut?: { x: number; z: number } },
  end: { x: number; z: number; handleIn?: { x: number; z: number } },
  kind: string | undefined,
) {
  const chord = Math.hypot(end.x - start.x, end.z - start.z);
  if (kind !== "bezier" || !start.handleOut || !end.handleIn) return chord;
  const poly =
    Math.hypot(start.handleOut.x - start.x, start.handleOut.z - start.z) +
    Math.hypot(end.handleIn.x - start.handleOut.x, end.handleIn.z - start.handleOut.z) +
    Math.hypot(end.x - end.handleIn.x, end.z - end.handleIn.z);
  return Math.max(chord, poly);
}

describe("GP43-04: sketchImportFromSvg smoothing cap and sliver guard", () => {
  it("does not split off sub-0.01 mm slivers when both ends of one cubic smooth near share 0.9", () => {
    const kink = (11.5 * Math.PI) / 180;
    const h1 = 0.625;
    const h2 = 5.53;
    const d = `M 0 0 L 20 0 C ${20 + h1 * Math.cos(kink)} ${h1 * Math.sin(kink)} ${21 - h2 * Math.cos(kink)} ${h2 * Math.sin(kink)} 21 0 L 40 0 L 40 20 L 0 20 Z`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><path d="${d}"/></svg>`;

    const imported = sketchImportFromSvg(svg);
    const byId = new Map(imported.points.map((point) => [point.id, point]));
    const minSpan = Math.min(
      ...imported.segments.map((seg) => segmentSpan(byId.get(seg.startId)!, byId.get(seg.endId)!, seg.kind)),
    );
    expect(minSpan).toBeGreaterThanOrEqual(0.01);
    for (const point of imported.points) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.z)).toBe(true);
    }
  });

  it("never exceeds MAX_SVG_SKETCH_SEGMENTS after smoothing while still accepting SVGs up to the raw cap", () => {
    const count = 6000;
    const kink = (4 * Math.PI) / 180;
    let d = "M 0 0 ";
    for (let i = 0; i < count; i += 1) {
      const x0 = i * 20;
      const x1 = (i + 1) * 20;
      const h = 8;
      d += `C ${x0 + h * Math.cos(kink)} ${h * Math.sin(kink)} ${x1 - h * Math.cos(kink)} ${h * Math.sin(kink)} ${x1} 0 `;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120000 100"><path d="${d}" fill="none" stroke="black"/></svg>`;

    const imported = sketchImportFromSvg(svg);
    expect(imported.segments.length).toBeGreaterThanOrEqual(count);
    expect(imported.segments.length).toBeLessThanOrEqual(MAX_SVG_SKETCH_SEGMENTS);
    // The last curves have no segment left for a cut: they stay as drawn instead of turning a whole long handle.
    const last = imported.segments[imported.segments.length - 1];
    const from = imported.points.find((point) => point.id === last.startId)!;
    const to = imported.points.find((point) => point.id === last.endId)!;
    const size = Math.hypot(to.x - from.x, to.z - from.z) / 20;
    expect(Math.hypot(from.handleOut!.x - from.x, from.handleOut!.z - from.z) / size).toBeCloseTo(8, 1);
    expect(Math.abs(from.handleOut!.z - from.z) / size).toBeCloseTo(8 * Math.sin(kink), 2);
  });
});
