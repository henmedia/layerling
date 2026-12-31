// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sketchImportFromSvg } from "@/lib/svgSketch";

describe("Audit gp46-01: svgSketch smoothedChain budget exhaustion and sliver guard", () => {
  it("keeps the un-split long handle untouched when the sliver guard rejects the split", () => {
    // Cubic with c1 = c2 = start = (20, 0) and end = (20 + L*cos(kink), -L*sin(kink)) meeting horizontal line to (40, -L*sin(kink)).
    // Tail handle length is L = 0.7 mm, allowed = 0.56 mm (share ≈ 0.80 <= 0.9), so splitPieceAt(piece, 1 - share ≈ 0.20)
    // yields split[0] with span t^3 * L ≈ 0.0056 mm < MIN_SKETCH_SVG_PIECE_MM (0.01 mm).
    // The sliver guard rejects the split; the un-split long handle must stay as drawn (angle ≈ 11.5°) rather than rotating to 0°.
    const kink = (11.5 * Math.PI) / 180;
    const L = 0.7;
    const ex = 20 + L * Math.cos(kink);
    const ey = -L * Math.sin(kink);
    const d = `M 0 0 L 20 0 C 20 0 20 0 ${ex} ${ey} L 40 ${ey} L 40 20 L 0 20 Z`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><path d="${d}"/></svg>`;

    const imported = sketchImportFromSvg(svg);
    const byId = new Map(imported.points.map((point) => [point.id, point]));
    const bezierSegments = imported.segments.filter((seg) => seg.kind === "bezier");
    expect(bezierSegments).toHaveLength(1);
    const endPoint = byId.get(bezierSegments[0].endId)!;
    expect(endPoint.handleIn).toBeDefined();
    // Keeping the un-split handle as drawn preserves its ~11.5° arrival angle (rotating it would collapse angleDeg to ~0°).
    const dx = endPoint.x - endPoint.handleIn!.x;
    const dz = endPoint.handleIn!.z - endPoint.z;
    const angleDeg = (Math.atan2(Math.abs(dz), Math.abs(dx)) * 180) / Math.PI;
    expect(angleDeg).toBeGreaterThan(8);
  });

  it("still smooths a short end handle (needs no budget) when the start handle ran out of split budget", () => {
    // 5000 curves with two long handles exhaust the smoothing split budget (10000 - 5000 = 5000 splits -> 2500 curves).
    // The final curve has a long start handle (needs budget -> skipped) and a short end handle (needs NO budget -> must smooth!).
    const count = 4999;
    const kink = (4 * Math.PI) / 180;
    let d = "M 0 0 ";
    for (let i = 0; i < count; i += 1) {
      const x0 = i * 20;
      const x1 = (i + 1) * 20;
      const h = 8;
      d += `C ${x0 + h * Math.cos(kink)} ${h * Math.sin(kink)} ${x1 - h * Math.cos(kink)} ${h * Math.sin(kink)} ${x1} 0 `;
    }
    // Last curve: long start handle (hStart = 8 -> share <= 0.9, needs budget), tiny end handle (hEnd = 0.5 -> share > 0.9, needs NO budget),
    // followed by a straight horizontal line so the smooth join direction at the end is strictly horizontal (dz = 0).
    const x0 = count * 20;
    const x1 = x0 + 20;
    const hStart = 8;
    const hEnd = 0.5;
    d += `C ${x0 + hStart * Math.cos(kink)} ${hStart * Math.sin(kink)} ${x1 - hEnd * Math.cos(kink)} ${hEnd * Math.sin(kink)} ${x1} 0 L ${x1 + 20} 0`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120000 100"><path d="${d}" fill="none" stroke="black"/></svg>`;

    const imported = sketchImportFromSvg(svg);
    const byId = new Map(imported.points.map((point) => [point.id, point]));
    // Second-to-last segment is the final bezier; last segment is the straight horizontal line.
    const lastBezier = imported.segments[imported.segments.length - 2];
    expect(lastBezier.kind).toBe("bezier");
    const endPoint = byId.get(lastBezier.endId)!;
    expect(endPoint.handleIn).toBeDefined();
    // Because the short end handle needed no split budget, it must be aligned smoothly with the following horizontal line (dz ≈ 0).
    const dx = endPoint.x - endPoint.handleIn!.x;
    const dz = endPoint.handleIn!.z - endPoint.z;
    const angleDeg = (Math.atan2(Math.abs(dz), Math.abs(dx)) * 180) / Math.PI;
    expect(angleDeg).toBeLessThan(0.5);
  });
});
