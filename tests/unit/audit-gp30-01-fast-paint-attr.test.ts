// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const SLIC3R = "http://schemas.slic3r.org/3mf/2017/06";

describe("Audit gp30-01: fast triangle parser duplicate paint attributes", () => {
  it("rejects duplicate paint_color or slic3rpe:mmu_segmentation attributes consistently with DOMParser", () => {
    for (const dupAttrs of [
      `paint_color="4" paint_color="8"`,
      `slic3rpe:mmu_segmentation="4" slic3rpe:mmu_segmentation="8"`,
    ]) {
      const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:slic3rpe="${SLIC3R}"><resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/></vertices><triangles><triangle v1="0" v2="1" v3="2" ${dupAttrs}/><triangle v1="0" v2="1" v3="3"/><triangle v1="1" v2="2" v3="3"/><triangle v1="2" v2="0" v3="3"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
      const zipped = zipSync({ "3D/3dmodel.model": strToU8(xml) });
      const buf = zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
      expect(() => importedShapesFrom3mf("dup.3mf", buf)).toThrow(/3MF XML is invalid/);
    }
  });
});
