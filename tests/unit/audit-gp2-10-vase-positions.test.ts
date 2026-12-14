import { describe, expect, it } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";
import { buildVaseBody } from "@/lib/vaseBody";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { createVaseGeometry, vasePrintReport } from "@/lib/vaseShape";

describe("Audit gp2-10: skip unused flat positions in vase builds", () => {
  it("produces bit-identical vertices, indices, geometry and print report when positions are omitted", () => {
    const params = normalizeVaseSettings({
      body: "hohl",
      diameter: 100,
      height: 140,
      effect: "rillen",
      quality: "standard",
    });
    const withPos = buildVase(params, { positions: true });
    const withoutPos = buildVase(params, { positions: false });

    expect(withoutPos.positions.length).toBe(0);
    expect(withPos.positions.length).toBe(withPos.indices.length * 3);
    expect(withoutPos.triangleCount).toBe(withPos.triangleCount);
    expect(withoutPos.vertices).toEqual(withPos.vertices);
    expect(withoutPos.indices).toEqual(withPos.indices);

    const body = buildVaseBody(params);
    expect(body.vertices).toEqual(withPos.vertices);
    expect(body.indices).toEqual(withPos.indices);

    const shape = { width: 100, depth: 100, height: 140, vase: params };
    const geom = createVaseGeometry(shape);
    geom.computeBoundingBox();
    expect(geom.boundingBox).not.toBeNull();
    expect(geom.boundingBox!.max.y - geom.boundingBox!.min.y).toBeCloseTo(140, 3);
    geom.dispose();

    const report = vasePrintReport(shape);
    expect(report.grams).toBeGreaterThan(0);
    expect(report.meters).toBeGreaterThan(0);
  });
});
