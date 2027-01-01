import { describe, expect, it } from "vitest";
import { PROFILES, bodyProfilePoints, buildVase, normalizeParams, profileFunction, profileSpline, vaseChecks } from "@/lib/vase/vase-geometry.mjs";
import { vaseExactSection } from "@/lib/vaseExact";
import { VASE_PURPOSE_PROFILES, normalizeVaseSettings, vasePurposeChoice, vaseSettingsChanges, vaseSettingsInFrame } from "@/lib/vaseSettings";

/**
 * The lampshade that is straight in the middle and narrower at its ends only (Discussion #3246): each end starts at a
 * height in mm measured from that end, narrows to a width of its own, and does so in a curve or in a slant.
 */
const shade = (over: Record<string, unknown> = {}) => ({ purpose: "lampe", profile: "schirmEnden", body: "hohl", wall: 1.2, lamp: "haengend", lampSpokes: 3, height: 160, diameter: 180, quality: "entwurf", vaseV2: true, ...over });
/** The radius of the outer wall (mm) at a height. */
const radius = (over: Record<string, unknown>, z: number) => {
  const p = normalizeParams(shade(over));
  return (profileFunction(bodyProfilePoints(p))(z / p.height) * p.diameter) / 2;
};

/** Every edge walked once each way: the body is closed and oriented. */
function openEdges(mesh: { vertices: Float64Array; indices: Uint32Array }) {
  const key = (i: number) => `${Math.round(mesh.vertices[i * 3] * 1e4)},${Math.round(mesh.vertices[i * 3 + 1] * 1e4)},${Math.round(mesh.vertices[i * 3 + 2] * 1e4)}`;
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const edge = `${key(mesh.indices[t + k])}>${key(mesh.indices[t + ((k + 1) % 3)])}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const [edge, count] of edges) {
    const [a, b] = edge.split(">");
    if (count !== 1 || edges.get(`${b}>${a}`) !== 1) bad += 1;
  }
  return bad;
}

describe("a lampshade with tapered ends", () => {
  it("starts each end at its height in mm and keeps the middle straight", () => {
    const ends = { endTop: 20, endTopWidth: 0.6, endBottom: 50, endBottomWidth: 0.8 };
    for (const endForm of ["rund", "gerade"]) {
      for (const z of [50, 51, 95, 139, 140]) expect(radius({ ...ends, endForm }, z), `${endForm} ${z}`).toBeCloseTo(90, 6);
      expect(radius({ ...ends, endForm }, 48)).toBeLessThan(90);
      expect(radius({ ...ends, endForm }, 142)).toBeLessThan(90);
      expect(radius({ ...ends, endForm }, 0)).toBeCloseTo(72, 6);
      expect(radius({ ...ends, endForm }, 160)).toBeCloseTo(54, 6);
    }
    // The start stays where it is in mm when the shade gets taller.
    expect(radius({ ...ends, height: 300 }, 50)).toBeCloseTo(90, 6);
    expect(radius({ ...ends, height: 300 }, 280)).toBeCloseTo(90, 6);
    expect(radius({ ...ends, height: 300 }, 282)).toBeLessThan(90);
  });

  it("slants evenly or curves in, leaving the straight wall without a kink", () => {
    const ends = { endTop: 40, endTopWidth: 0.5, endBottom: 0 };
    expect(radius({ ...ends, endForm: "gerade" }, 140)).toBeCloseTo(67.5, 6);
    expect(radius({ ...ends, endForm: "rund" }, 140)).toBeCloseTo(90 - 45 / 4, 6);
    const { mL, mR } = profileSpline(bodyProfilePoints(normalizeParams(shade({ ...ends, endForm: "rund" }))));
    expect(mL.at(-2)).toBeCloseTo(0, 9);
    expect(mR.at(-2)).toBeCloseTo(0, 9);
  });

  it("leaves an end without a start or without a narrower width as wide as the middle", () => {
    for (const over of [{ endTop: 0 }, { endTopWidth: 1 }]) {
      expect(radius(over, 160)).toBeCloseTo(90, 6);
      expect(radius(over, 0)).toBeCloseTo(76.5, 6);
    }
    for (const over of [{ endTop: 0, endBottom: 0 }, { endTopWidth: 1, endBottomWidth: 1 }]) for (const z of [0, 80, 160]) expect(radius(over, z)).toBeCloseTo(90, 6);
  });

  it("shortens ends that are taller than the shade together, so they meet", () => {
    for (const endForm of ["rund", "gerade"]) {
      for (const [endTop, endBottom, meet] of [[120, 40, 40], [240, 80, 40], [400, 400, 80], [400, 0, 0], [0, 400, 160]]) {
        const over = { endTop, endBottom, endForm };
        const points = bodyProfilePoints(normalizeParams(shade(over)));
        for (let i = 1; i < points.length; i += 1) expect(points[i][0]).toBeGreaterThan(points[i - 1][0]);
        expect([points[0][0], points.at(-1)![0]]).toEqual([0, 1]);
        expect(radius(over, meet), `${endForm} ${endTop}/${endBottom}`).toBeCloseTo(90, 6);
      }
    }
  });

  it("limits the settings and keeps an end at least a millimetre tall", () => {
    const limited = normalizeParams(shade({ endTop: 999, endTopWidth: 0, endBottom: 0.2, endBottomWidth: 7, endForm: "constructor" }));
    expect(limited).toMatchObject({ endTop: 400, endTopWidth: 0.2, endBottom: 1, endBottomWidth: 1, endForm: "rund" });
    expect(normalizeParams(shade({ endTop: -5 })).endTop).toBe(0);
    expect(normalizeParams(shade({ endTop: 1, endTopWidth: 0.2 }))).toMatchObject({ endTop: 1, endTopWidth: 0.2 });
  });

  it("gives the preset the points of the default settings", () => {
    const worked = bodyProfilePoints(normalizeParams(shade()));
    PROFILES.schirmEnden.points.forEach((point, i) => point.forEach((value, k) => expect(worked[i][k]).toBeCloseTo(value, 9)));
    expect(worked).toHaveLength(PROFILES.schirmEnden.points.length);
  });

  it("is saved with what was set and measures its ends in the frame's height", () => {
    const vase = normalizeVaseSettings(shade({ endTop: 12, endForm: "gerade" }));
    expect(vaseSettingsChanges(vase)).toMatchObject({ profile: "schirmEnden", endTop: 12, endForm: "gerade" });
    expect(vaseSettingsChanges(vase)).not.toHaveProperty("endBottom");
    const framed = vaseSettingsInFrame(vase, 100, 100, 80);
    expect(bodyProfilePoints(framed).at(-2)![0]).toBeCloseTo(68 / 80, 9);
  });

  it("is offered for a lampshade, and another use takes a body shape of its own", () => {
    expect(VASE_PURPOSE_PROFILES.lampe).toContain("schirmEnden");
    const { patch } = vasePurposeChoice(normalizeVaseSettings(shade()), "vase", { width: 180, depth: 180, height: 160 });
    expect(patch.profile).toBe("flasche");
  });

  it("builds a closed body with every kind of lamp, pattern and end", () => {
    const cases: Record<string, unknown>[] = [
      {}, { endForm: "gerade" }, { lamp: "stehend" }, { lamp: "puck" }, { lamp: "sockel" }, { lamp: "wand", wall: 1.6 }, { effect: "rillen", ribCount: 36 }, { effect: "waben" },
      { section: "vieleck", polySides: 6, twist: 60 }, { cutout: "rauten" }, { rimEdge: "rund", baseEdge: "fase" }, { body: "voll", lamp: "keine" },
      { endTop: 400, endBottom: 400, endTopWidth: 0.5, endBottomWidth: 0.5 }, { endTop: 1, endTopWidth: 0.7, endBottom: 0 }, { height: 20, diameter: 60, lamp: "keine" },
    ];
    for (const over of cases) {
      expect(openEdges(buildVase(shade(over))), JSON.stringify(over)).toBe(0);
    }
  });

  it("prints without supports as it comes, and the check names an end that goes in too far", () => {
    const overhang = (over: Record<string, unknown>) => vaseChecks(shade(over)).some((note) => note.startsWith("Überhang bis"));
    expect(overhang({})).toBe(false);
    expect(overhang({ endForm: "gerade" })).toBe(false);
    expect(overhang({ endBottomWidth: 0.5 })).toBe(true);
    // At the top the wall closes in, which overhangs on the inside.
    expect(overhang({ endTopWidth: 0.5 })).toBe(true);
    expect(overhang({ endTop: 80, endTopWidth: 0.6 })).toBe(false);
    // Also where all of it lies in the last millimetre, at a whole and at a broken height, as at the bottom.
    for (const height of [160, 160.4]) {
      expect(overhang({ height, endTop: 1, endTopWidth: 0.2, endBottom: 0 }), `${height}`).toBe(true);
      expect(overhang({ height, endTop: 0, endBottom: 1, endBottomWidth: 0.2 }), `${height}`).toBe(true);
    }
  });

  it("is an exact body where a plain round vase is one", () => {
    for (const endForm of ["rund", "gerade"]) {
      const section = vaseExactSection({ width: 180, depth: 180, height: 160, vase: shade({ lamp: "keine", endForm }) });
      const outer = section!.loop.segments.slice(1, 4);
      expect(outer.map((segment) => segment.kind)).toEqual(endForm === "rund" ? ["bezier", "line", "bezier"] : ["line", "line", "line"]);
      [30, 130, 160].forEach((z, i) => expect(outer[i].z).toBeCloseTo(z, 6));
    }
  });
});
