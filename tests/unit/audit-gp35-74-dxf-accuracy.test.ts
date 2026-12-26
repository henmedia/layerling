import { describe, expect, it } from "vitest";
import { dxfLoopEntities, outlinesToDxf, type DxfEntity, type DxfPoint } from "@/lib/dxfExport";

function parseDxfHeaderAndCircles(dxf: string) {
  const lines = dxf.split(/\r?\n/);
  const extMin = [NaN, NaN];
  const extMax = [NaN, NaN];
  const circles: Array<{ cx: number; cy: number; r: number }> = [];
  let section = "";
  let headerVar = "";
  let inCircle = false;
  let cx = 0, cy = 0, r = 0;
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i].trim());
    const val = lines[i + 1];
    if (code === 2 && (val === "HEADER" || val === "ENTITIES")) { section = val; continue; }
    if (code === 0 && val === "ENDSEC") {
      if (inCircle) { circles.push({ cx, cy, r }); inCircle = false; }
      section = "";
      continue;
    }
    if (section === "HEADER") {
      if (code === 9) headerVar = val;
      else if (headerVar === "$EXTMIN" && code === 10) extMin[0] = Number(val);
      else if (headerVar === "$EXTMIN" && code === 20) extMin[1] = Number(val);
      else if (headerVar === "$EXTMAX" && code === 10) extMax[0] = Number(val);
      else if (headerVar === "$EXTMAX" && code === 20) extMax[1] = Number(val);
    } else if (section === "ENTITIES") {
      if (code === 0) {
        if (inCircle) circles.push({ cx, cy, r });
        inCircle = val === "CIRCLE";
        cx = 0; cy = 0; r = 0;
      } else if (inCircle) {
        if (code === 10) cx = Number(val);
        else if (code === 20) cy = Number(val);
        else if (code === 40) r = Number(val);
      }
    }
  }
  return { extMin, extMax, circles };
}

describe("Audit gp35-74: DXF export preserves sub-mm ellipses and true circle extents", () => {
  it("does not collapse a 0.05 x 0.036 mm ellipse into a single circle, while keeping a true 0.05 mm circle as CIRCLE", () => {
    const ellipse: DxfPoint[] = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [0.025 * Math.cos(a), 0.018 * Math.sin(a)];
    });
    const ellipseEntities = dxfLoopEntities(ellipse);
    expect(ellipseEntities.some((e) => e.type === "circle")).toBe(false);

    const trueCircle: DxfPoint[] = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [0.025 * Math.cos(a), 0.025 * Math.sin(a)];
    });
    const circleEntities = dxfLoopEntities(trueCircle);
    expect(circleEntities).toHaveLength(1);
    expect(circleEntities[0].type).toBe("circle");
    expect((circleEntities[0] as Extract<DxfEntity, { type: "circle" }>).radius).toBeCloseTo(0.025, 6);
  });

  it("sets $EXTMIN/$EXTMAX and width/height from fitted CIRCLE entities so a rotated 500 mm circle starts at (0,0) and measures 500 mm", () => {
    const r = 250;
    const sides = 200;
    const loop: DxfPoint[] = Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      return [1000 + r * Math.cos(a), -1000 + r * Math.sin(a)];
    });
    const result = outlinesToDxf({ loops: [loop] });
    const parsed = parseDxfHeaderAndCircles(result.dxf);
    expect(parsed.circles).toHaveLength(1);
    expect(parsed.circles[0].r).toBeCloseTo(250, 4);
    expect(parsed.circles[0].cx).toBeCloseTo(250, 4);
    expect(parsed.circles[0].cy).toBeCloseTo(250, 4);
    expect(parsed.circles[0].cx - parsed.circles[0].r).toBeGreaterThanOrEqual(-1e-6);
    expect(parsed.circles[0].cy - parsed.circles[0].r).toBeGreaterThanOrEqual(-1e-6);
    expect(parsed.extMax[0]).toBeCloseTo(500, 4);
    expect(parsed.extMax[1]).toBeCloseTo(500, 4);
    expect(result.width).toBeCloseTo(500, 4);
    expect(result.height).toBeCloseTo(500, 4);
  });
});
