import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { pattiesPlan } from "@/lib/pattiesPattern";
import { pattiesMotifOutlines } from "@/lib/pattiesMotifShapes";
import { defaultTraceSettings, preparePicture, tracePicture } from "@/lib/pictureTrace";
import { shellKeptForOpenings } from "@/lib/shellGridLimits";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";
import { triangulate } from "@/lib/vase/mesh-tools.mjs";
import { readSvg } from "@/lib/vase/svg-import.mjs";

/*
 * Points from the review in Discussion #2232 that change what a tool makes: the hollow panel's switches, the picture
 * trace's clicked areas, the vase's carrier and SVG import, the layer check of a sunk hollow body, and the pattern
 * plate's motifs of several parts.
 */

describe("the hollow panel when the openings change", () => {
  const tray = { x: 0, z: 0, insert: true, insertKnob: "bar" as const, insertKnobSize: 20 };

  it("keeps a drawer's knob only while the box is open at a side as well", () => {
    expect(shellKeptForOpenings(["top", "front"], tray, 0).dividers).toEqual(tray);
    const back = shellKeptForOpenings(["top"], tray, 0);
    expect(back.topOnly).toBe(true);
    expect(back.dividers).toEqual({ x: 0, z: 0, insert: true });
    // Dividers without a knob stay as they are.
    const plain = { x: 2, z: 1 };
    expect(shellKeptForOpenings(["top"], plain, 0).dividers).toBe(plain);
  });

  it("switches the shelf ledge off for openings that offer none, and keeps it where they do", () => {
    expect(shellKeptForOpenings(["top"], null, 12).shelf).toBe(12);
    expect(shellKeptForOpenings(["front"], null, 12).shelf).toBe(12);
    expect(shellKeptForOpenings(["top", "front"], null, 12).shelf).toBe(0);
    expect(shellKeptForOpenings(["top", "bottom"], null, 12).shelf).toBe(0);
  });
});

describe("the picture trace's clicked area", () => {
  it("takes a thin white stroke on a black or transparent ground, not the ground beside it", () => {
    for (const ground of [[0, 0, 0, 255], [0, 0, 0, 0]] as const) {
      // A white stroke 2 pixels wide in a picture of 100 x 100.
      const data = new Uint8ClampedArray(100 * 100 * 4);
      for (let y = 0; y < 100; y += 1) {
        for (let x = 0; x < 100; x += 1) data.set(x >= 49 && x < 51 && y >= 30 && y < 70 ? [255, 255, 255, 255] : ground, (y * 100 + x) * 4);
      }
      const prepared = preparePicture({ width: 100, height: 100, data });
      const trace = tracePicture(prepared, { ...defaultTraceSettings(prepared), areas: [{ id: "stroke", x: 49.5, y: 50 }] });
      expect(trace.rejected).toBeUndefined();
      expect(trace.rings.filter((ring) => ring.source === "area")).toHaveLength(1);
    }
  });
});

describe("the vase", () => {
  it("builds a hanging lamp's carrier whose windows lie level with a corner of the plate", () => {
    const shade = { height: 160, profile: "schirmTrommel", body: "hohl", wall: 1.2, lamp: "haengend", quality: "entwurf" };
    // Settings that ended on "a hole lies too near the edge": the ray from a window met a corner of the border.
    for (const extra of [{}, { profile: "schirmKuppel" }, { section: "vieleck", polySides: 6 }, { section: "vieleck", polySides: 5 }, { lamp: "stehend", footHeight: 12 }]) {
      for (const lampRing of [8, 12]) expect(() => buildVase({ ...shade, ...extra, diameter: 130, lampSpokes: 4, lampSpokeWidth: 10, lampRing, lampHole: 28 })).not.toThrow();
    }
  });

  it("bridges a hole to the corner its ray ends on, also where a hole further on lies level with it", () => {
    const outer = [[10, 0], [6.235, 7.818], [-2.225, 9.749], [-9.01, 4.339], [-9.01, -4.339], [-2.225, -9.749], [6.235, -7.818]];
    const holes = [[[6.3, 0], [6, 0.3], [5.7, 0], [6, -0.3]], [[0.3, 4.339], [0, 4.639], [-0.3, 4.339], [0, 4.039]], [[-5.7, 0], [-6, 0.3], [-6.3, 0], [-6, -0.3]], [[0.3, -4.339], [0, -4.039], [-0.3, -4.339], [0, -4.639]]];
    expect(triangulate(outer, holes).complete).toBe(true);
  });

  it("keeps a group's transform for the shapes after a path written with its own closing tag", () => {
    const { paths } = readSvg('<svg width="100mm" height="100mm" viewBox="0 0 100 100"><g transform="scale(2)"><path d="M0 0 L5 0 L5 5 Z"></path><rect x="10" y="0" width="10" height="10"></rect></g></svg>');
    expect(paths).toHaveLength(2);
    const xs = paths[1].segs.map((seg: { p: number[] }) => seg.p[0]);
    // The rect from 10 to 20, scaled by 2: from 20 to 40 mm.
    expect(Math.min(...xs)).toBeCloseTo(20, 6);
    expect(Math.max(...xs)).toBeCloseTo(40, 6);
  });
});

describe("the layer check of a hollow body sunk into the bed", () => {
  it("names it in the bed once, not again for its hollow inside", async () => {
    const kernel = await Module();
    kernel.setup();
    // A 20 mm cube with a closed 10 mm hollow, 8 mm below the plate; z up, turned into the scene's frame.
    const outer = kernel.Manifold.cube([20, 20, 20], true).translate([0, 0, 2]);
    const inner = kernel.Manifold.cube([10, 10, 10], true).translate([0, 0, 0]);
    const body = outer.subtract(inner).rotate([-90, 0, 0]);
    const result = checkLayersOfSolid(kernel, body as never, {}, [{ id: "part", name: "Teil", box: { min: [-1000, -1000, -1000], max: [1000, 1000, 1000] } }]);
    const inBed = result.findings.filter((finding) => finding.kind === "inBed");
    expect(inBed).toHaveLength(1);
    expect(inBed[0].areaMm2).toBeGreaterThan(0);
  });
});

describe("the pattern plate's motifs", () => {
  it("keeps a motif of several parts whole or not at all at the edge of a round, star or polygon plate", () => {
    const parts = pattiesMotifOutlines("paw", undefined).length;
    expect(parts).toBeGreaterThan(1);
    for (const outline of ["round", "star", "polygon"] as const) {
      for (const count of [4, 6, 9]) {
        const plan = pattiesPlan({ pattern: "motif", motif: "paw", outline, count }, 80, 80);
        expect(plan.figures.length % parts).toBe(0);
        expect(plan.figures.length).toBeGreaterThan(0);
      }
    }
  });
});
