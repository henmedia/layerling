import { describe, expect, it } from "vitest";
import { buildVase, normalizeParams } from "@/lib/vase/vase-geometry.mjs";

/*
 * The wall of a vase with a relief (vase-geometry.mjs, buildVase): each quad of the grid is split along the diagonal
 * that comes nearer the real surface. What a row of quads shares is now worked out once per row, and a flat quad is
 * no longer held against the surface at all - quicker, and not one point or triangle may have changed. The meshes
 * are held here against what the build gave before, as fingerprints over every coordinate and every index.
 */

type Mesh = { vertices: ArrayLike<number>; indices: ArrayLike<number> };

/** FNV-1a over the bits of the numbers given (as 64-bit floats, so a last bit counts). */
function hash(values: ArrayLike<number>) {
  const bytes = new Uint8Array(Float64Array.from(values as ArrayLike<number>).buffer);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

function fingerprint(mesh: Mesh) {
  return [mesh.vertices.length / 3, mesh.indices.length / 3, hash(mesh.vertices), hash(mesh.indices)];
}

const small = { height: 90, diameter: 60, quality: "entwurf" };

/** Vases whose walls take every way through the split: a turned grid, print-friendly or not, flat stretches. */
const cases: [string, Record<string, unknown>][] = [
  ["flow petals", { ...small, effect: "blueten" }],
  ["flow petals, overhanging", { ...small, effect: "blueten", printFriendly: "nein" }],
  ["knit, leaning pattern and twisted vase", { ...small, effect: "strick", patternTwist: 30, twist: 60 }],
  ["hexagons in a height range", { ...small, effect: "waben", zoneFrom: 30, zoneTo: 60 }],
  ["leaves that keep their size, hollow", { ...small, effect: "blaetter", leafFixed: "ja", body: "hohl" }],
  ["wisp ribs on a wavy cross-section", { ...small, effect: "wisp", section: "welle", patternTwist: -40 }],
  ["bricks at Standard", { height: 60, diameter: 40, quality: "standard", effect: "ziegel", rimEdge: "rund", baseEdge: "fase" }],
];

const expected: Record<string, (string | number)[]> = {
  "flow petals": [26084, 52164, "841e319f", "2c4a8deb"],
  "flow petals, overhanging": [26084, 52164, "8d48e31f", "ff6ea2cb"],
  "knit, leaning pattern and twisted vase": [65282, 130560, "416b2eee", "33e7f7db"],
  "hexagons in a height range": [26084, 52164, "a9b4277a", "32734d9d"],
  "leaves that keep their size, hollow": [24950, 49896, "3a3ec3d6", "48eb9d62"],
  "wisp ribs on a wavy cross-section": [256037, 512070, "21010d07", "235c54b1"],
  "bricks at Standard": [126338, 252672, "7c2e91f5", "c20c7f4f"],
};

describe("the wall of a relief vase", () => {
  for (const [label, settings] of cases) {
    it(`builds the same mesh as before: ${label}`, () => {
      const mesh = buildVase(normalizeParams(settings)) as Mesh;
      expect(mesh.indices.length).toBeGreaterThan(30000);
      expect(fingerprint(mesh)).toEqual(expected[label]);
    });
  }
});
