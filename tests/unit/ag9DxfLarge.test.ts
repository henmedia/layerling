import { describe, expect, it } from "vitest";
import { DxfImportError, MAX_DXF_COLLECTED_PIECES, sketchProfileFromDxf } from "@/lib/dxfImport";

/*
 * A DXF with far more pieces than a sketch takes is refused as too complex. Between the cap on the pieces read
 * (200,000) and that answer, the size of an outline was measured by handing all its corners to Math.max at once and a
 * run was added to its chain the same way: beyond some ten thousand pieces that ran out of stack, and the file was
 * reported as unreadable (a RangeError) instead of too complex.
 */

const header = "0\nSECTION\n2\nENTITIES\n";
const footer = "0\nENDSEC\n0\nEOF\n";

/** A polyline round a circle of `radius` mm with `count` corners. */
function polyline(count: number, closed: boolean, radius = 500) {
  const lines = ["0", "LWPOLYLINE", "8", "0", "90", String(count), "70", closed ? "1" : "0"];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    lines.push("10", (Math.cos(angle) * radius).toFixed(6), "20", (Math.sin(angle) * radius).toFixed(6));
  }
  return `${lines.join("\n")}\n`;
}

const line = (x1: number, y1: number, x2: number, y2: number) => `0\nLINE\n8\n0\n10\n${x1}\n20\n${y1}\n11\n${x2}\n21\n${y2}\n`;

function reasonOf(text: string) {
  try {
    sketchProfileFromDxf(text);
  } catch (error) {
    if (error instanceof DxfImportError) return error.reason;
    throw error;
  }
  return "read";
}

describe("DXF import: outlines of very many pieces", () => {
  it("refuses a closed polyline of 150,000 pieces as too complex", () => {
    expect(150_000).toBeLessThan(MAX_DXF_COLLECTED_PIECES);
    expect(reasonOf(header + polyline(150_000, true) + footer)).toBe("tooComplex");
  });

  it("refuses an open polyline of 150,000 pieces closed by a line as too complex", () => {
    // The line comes first and ends where the polyline starts, so the long run is added to the line's chain.
    const count = 150_000;
    const lastAngle = (count / (count + 1)) * Math.PI * 2;
    const closing = line(Number((Math.cos(lastAngle) * 500).toFixed(6)), Number((Math.sin(lastAngle) * 500).toFixed(6)), 500, 0);
    expect(reasonOf(header + closing + polyline(count + 1, false) + footer)).toBe("tooComplex");
  });

  it("still reads a closed polyline of 2,000 pieces, round its middle", () => {
    const result = sketchProfileFromDxf(header + polyline(2000, true, 50) + footer);
    expect(result.profile.segments).toHaveLength(2000);
    const xs = result.profile.points.map((point) => point.x);
    const zs = result.profile.points.map((point) => point.z);
    expect(Math.max(...xs)).toBeCloseTo(50, 5);
    expect(Math.min(...xs)).toBeCloseTo(-50, 5);
    expect(Math.max(...zs)).toBeCloseTo(50, 3);
    expect(Math.min(...zs)).toBeCloseTo(-50, 3);
  });

  it("takes runs that all lie within the join tolerance for no outline, as before", () => {
    // Open polylines of two tiny steps each, one going on where the other ends, all inside a hundredth of a
    // millimetre: the chain comes back to its start again and again without ever taking anything round.
    const runs: string[] = [];
    const at = (index: number) => [((index % 2) * 0.004).toFixed(6), (index * 1e-6).toFixed(7)];
    for (let index = 0; index < 500; index += 1) {
      const lines = ["0", "LWPOLYLINE", "8", "0", "90", "3", "70", "0"];
      for (const step of [0, 1, 2]) lines.push("10", at(index * 2 + step)[0], "20", at(index * 2 + step)[1]);
      runs.push(`${lines.join("\n")}\n`);
    }
    expect(reasonOf(header + runs.join("") + footer)).toBe("empty");
  });
});
