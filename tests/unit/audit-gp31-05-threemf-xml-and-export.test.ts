// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { exportMeshesTo3mf } from "@/lib/threemfExport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const SLIC3R = "http://schemas.slic3r.org/3mf/2017/06";

function make3mfBuf(verts: string, tris: string, withSlic3rpe = true) {
  const ns = withSlic3rpe ? ` xmlns:slic3rpe="${SLIC3R}"` : "";
  const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"${ns}><resources><object id="1" type="model"><mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
  const z = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  return z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength);
}

const VALID_VERTS = `<vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/>`;
const VALID_TRIS = `<triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="1" v3="3"/><triangle v1="1" v2="2" v3="3"/><triangle v1="2" v2="0" v3="3"/>`;

describe("Audit gp31-05: 3MF fast mesh parser matches DOMParser on malformed attributes & export rejects non-finite vertices", () => {
  it("falls back to DOMParser and rejects malformed XML attributes in <vertices> and <triangles>", () => {
    const malformedVertCases = [
      `<vertex x="1"y="2"z="3"/>`,
      `<vertex x="1" y="2" z="3" foo="a<b"/>`,
      `<vertex x="1" y="2" z="3" foo="1" foo="2"/>`,
      `<vertex x="1" y="2" z="3" 123="bad"/>`,
      `<vertex x="1" y="2" z="3" custom:tag="unbound"/>`,
    ];
    for (const badV of malformedVertCases) {
      expect(() => importedShapesFrom3mf("bad.3mf", make3mfBuf(VALID_VERTS + badV, VALID_TRIS)), badV).toThrow(/3MF XML is invalid/);
    }

    const malformedTriCases = [
      `<triangle v1="0"v2="1"v3="2"/>`,
      `<triangle v1="0" v2="1" v3="2" foo="a<b"/>`,
      `<triangle v1="0" v2="1" v3="2" foo="1" foo="2"/>`,
      `<triangle v1="0" v2="1" v3="2" 123="bad"/>`,
      `<triangle v1="0" v2="1" v3="2" custom:tag="unbound"/>`,
    ];
    for (const badT of malformedTriCases) {
      expect(() => importedShapesFrom3mf("bad.3mf", make3mfBuf(VALID_VERTS, VALID_TRIS + badT)), badT).toThrow(/3MF XML is invalid/);
    }

    // Unbound slic3rpe prefix must also be rejected when xmlns:slic3rpe is missing
    const unboundPrusa = `<triangle v1="0" v2="1" v3="2" slic3rpe:mmu_segmentation="4"/>`;
    expect(() => importedShapesFrom3mf("bad.3mf", make3mfBuf(VALID_VERTS, VALID_TRIS + unboundPrusa, false))).toThrow(/3MF XML is invalid/);
  });

  it("still accepts valid unknown attributes, slicer paint, and extra whitespace identically to DOMParser", () => {
    const validExtraV = `<vertex x="5" y="5" z="5" tag="ok"/>`;
    const validExtraT = `<triangle v1="0" v2="1" v3="2" p2="0" p3="0" paint_color="4" slic3rpe:mmu_segmentation="8"/>`;
    const fastRes = importedShapesFrom3mf("ok.3mf", make3mfBuf(VALID_VERTS + validExtraV, VALID_TRIS + validExtraT));
    const domRes = importedShapesFrom3mf("ok.3mf", make3mfBuf(`<!--dom-->${VALID_VERTS}${validExtraV}`, `<!--dom-->${VALID_TRIS}${validExtraT}`));
    expect(fastRes.shapes[0].importedMesh?.positions).toEqual(domRes.shapes[0].importedMesh?.positions);
    expect(fastRes.shapes[0].paint).toEqual(domRes.shapes[0].paint);
  });

  it("matches DOMParser across 500 fuzzed vertex/triangle attribute combinations (0 diffs)", () => {
    let seed = 0x3f10a5;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)];
    const vExtras = [
      ``, ` tag="ok"`, `tag="nospace"`, ` foo="a<b"`, ` foo="1" foo="2"`, ` 123="bad"`,
      ` custom:x="unbound"`, ` a="1" b="2"`, ` x="9"`, ` note="val\nline"`, ` ctrl="\x01"`,
    ];
    const tExtras = [
      ``, ` p2="0" p3="0"`, `p2="nospace"`, ` foo="a<b"`, ` foo="1" foo="2"`, ` 123="bad"`,
      ` custom:x="unbound"`, ` paint_color="4"`, ` slic3rpe:mmu_segmentation="8"`, ` v4="1" v4="2"`,
    ];

    let diffs = 0;
    for (let i = 0; i < 500; i += 1) {
      const withNs = next() > 0.3;
      const vBlock = VALID_VERTS + `<vertex x="5" y="5" z="5"${pick(vExtras)}/>`;
      const tBlock = VALID_TRIS + `<triangle v1="0" v2="1" v3="2"${pick(tExtras)}/>`;
      let fastOk = true;
      let domOk = true;
      let fastPos: number[] | undefined;
      let domPos: number[] | undefined;
      try { fastPos = importedShapesFrom3mf("f.3mf", make3mfBuf(vBlock, tBlock, withNs)).shapes[0]?.importedMesh?.positions; } catch { fastOk = false; }
      try { domPos = importedShapesFrom3mf("d.3mf", make3mfBuf(`<!--dom-->${vBlock}`, `<!--dom-->${tBlock}`, withNs)).shapes[0]?.importedMesh?.positions; } catch { domOk = false; }
      if (fastOk !== domOk || (fastOk && JSON.stringify(fastPos) !== JSON.stringify(domPos))) diffs += 1;
    }
    expect(diffs).toBe(0);
  });

  it("rejects non-finite vertex coordinates in exportMeshesTo3mf while keeping valid exports unchanged", () => {
    expect(() => exportMeshesTo3mf([{
      name: "Broken",
      vertices: [[0, 0, 0], [Number.NaN, 0, 0], [0, 1, 0]],
      faces: [[0, 1, 2]],
    }])).toThrow(/non-finite vertex/);

    expect(() => exportMeshesTo3mf([{
      name: "Inf",
      vertices: [[0, 0, 0], [Number.POSITIVE_INFINITY, 0, 0], [0, 1, 0]],
      faces: [[0, 1, 2]],
    }])).toThrow(/non-finite vertex/);

    // Control: small valid mesh with -0 rounds cleanly and reimports identically
    const bytes = exportMeshesTo3mf([{
      name: "Tet",
      color: "#336699",
      vertices: [[-0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]],
      faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]],
    }]);
    const re = importedShapesFrom3mf("tet.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    expect(re.shapes).toHaveLength(1);
    expect(re.shapes[0].importedMesh?.triangleCount).toBe(4);
  });
});

describe("the refusal of a broken body in the 3MF export", () => {
  it("is worded by the message tables, not shown in raw English", async () => {
    const { localizedErrorDetail } = await import("@/lib/userErrors");
    const { t } = await import("@/lib/i18n");
    expect(localizedErrorDetail("3MF export contains a non-finite vertex")).toBe(t("error.meshBroken"));
    expect(localizedErrorDetail("Mesh contains non-finite positions")).toBe(t("error.meshBroken"));
  });
});
