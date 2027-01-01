import { describe, expect, it } from "vitest";
import type { SectionLoop } from "@/lib/sectionSvg";
import { normalizeSectionCutFace, sectionCapArea, sectionCapMesh, sectionHatchSpacing, sectionHatchTexels, sectionHatchTurned, sectionHatchUvs } from "@/lib/sectionCaps";

const square = (u: number, v: number, size: number, closed = true): SectionLoop => ({
  points: [{ u, v }, { u: u + size, v }, { u: u + size, v: v + size }, { u, v: v + size }],
  closed,
});

describe("the filled cut of the section view (#516)", () => {
  it("fills a solid", () => {
    expect(sectionCapArea(sectionCapMesh([square(0, 0, 10)]))).toBeCloseTo(100, 6);
  });

  it("leaves a hole inside a solid empty (#516)", () => {
    const mesh = sectionCapMesh([square(0, 0, 20), square(5, 5, 10)]);
    expect(sectionCapArea(mesh)).toBeCloseTo(400 - 100, 6);
  });

  it("fills a body that lies inside a hole again", () => {
    const mesh = sectionCapMesh([square(0, 0, 30), square(5, 5, 20), square(10, 10, 10)]);
    expect(sectionCapArea(mesh)).toBeCloseTo(900 - 400 + 100, 6);
  });

  it("fills separate bodies and a wall with two holes", () => {
    const mesh = sectionCapMesh([square(0, 0, 30), square(5, 5, 8), square(17, 5, 8), square(100, 0, 10)]);
    expect(sectionCapArea(mesh)).toBeCloseTo(900 - 64 - 64 + 100, 6);
  });

  it("keeps a hole a hole that touches the rim with its corners, whichever corner comes first (audit gp55-43)", () => {
    const diamond = [{ u: 20, v: 10 }, { u: 10, v: 20 }, { u: 0, v: 10 }, { u: 10, v: 0 }];
    const across = [{ u: 20, v: 10 }, { u: 10, v: 14 }, { u: 0, v: 10 }, { u: 10, v: 6 }];
    const notch = [{ u: 20, v: 8 }, { u: 12, v: 12 }, { u: 12, v: 4 }];
    for (const [hole, area] of [[diamond, 200], [across, 80], [notch, 32]] as const) {
      for (let first = 0; first < hole.length; first += 1) {
        for (const turned of [0, 0.3, 1.1, 2.5]) {
          // Turned, a corner lies beside the rim by a rounding, on either side of it.
          const turn = (points: readonly { u: number; v: number }[]): SectionLoop => ({
            points: points.map(({ u, v }) => ({ u: u * Math.cos(turned) - v * Math.sin(turned), v: u * Math.sin(turned) + v * Math.cos(turned) })),
            closed: true,
          });
          const mesh = sectionCapMesh([turn(square(0, 0, 20).points), turn([...hole.slice(first), ...hole.slice(0, first)])]);
          expect(sectionCapArea(mesh), `corner ${first}, turned ${turned}`).toBeCloseTo(400 - area, 4);
        }
      }
    }
  });

  it("fills two bodies that touch in a corner, and a body that touches the hole it lies in (audit gp55-43)", () => {
    expect(sectionCapArea(sectionCapMesh([square(0, 0, 10), square(10, 10, 6)]))).toBeCloseTo(136, 6);
    const island = [{ u: 15, v: 10 }, { u: 10, v: 12 }, { u: 8, v: 10 }];
    for (let first = 0; first < 3; first += 1) {
      const body: SectionLoop = { points: [...island.slice(first), ...island.slice(0, first)], closed: true };
      expect(sectionCapArea(sectionCapMesh([square(0, 0, 20), square(5, 5, 10), body]))).toBeCloseTo(400 - 100 + 7, 6);
    }
  });

  it("fills nothing beside a spike an outline runs out to and straight back from (audit gp55-43)", () => {
    const points = [[-8, -13], [-4.309341907501221, -13], [-5.793501853942871, 1.1208380460739136], [2.743941220060166, 2.018159355422944], [2, 1.9399679899215698], [2, 6], [-6, 6], [-6, 3], [-8, 3]];
    expect(sectionCapArea(sectionCapMesh([{ points: points.map(([u, v]) => ({ u, v })), closed: true }]))).toBeCloseTo(81.236, 3);
  });

  it("ignores open lines and outlines without area", () => {
    expect(sectionCapMesh([square(0, 0, 10, false), { points: [{ u: 0, v: 0 }, { u: 5, v: 0 }, { u: 10, v: 0 }], closed: true }]).triangles).toHaveLength(0);
    expect(sectionCapMesh([]).points).toHaveLength(0);
  });
});

describe("the hatch on the cut face (#446)", () => {
  it("starts hatched and knows only its three looks", () => {
    expect(normalizeSectionCutFace(null)).toBe("hatch");
    expect(normalizeSectionCutFace("fill")).toBe("fill");
    expect(normalizeSectionCutFace("open")).toBe("open");
    expect(normalizeSectionCutFace("striped")).toBe("hatch");
  });

  it("spaces the lines by the size of the cut, on a step of 1, 2 or 5", () => {
    expect(sectionHatchSpacing([sectionCapMesh([square(0, 0, 40)])])).toBe(1);
    expect(sectionHatchSpacing([sectionCapMesh([square(0, 0, 60)])])).toBe(2);
    expect(sectionHatchSpacing([sectionCapMesh([square(0, 0, 150)])])).toBe(5);
    expect(sectionHatchSpacing([sectionCapMesh([square(0, 0, 10)]), sectionCapMesh([square(190, 0, 10)])])).toBe(5);
    // A tiny part and an empty cut stay within bounds.
    expect(sectionHatchSpacing([sectionCapMesh([square(0, 0, 2)])])).toBe(0.2);
    expect(sectionHatchSpacing([])).toBe(1);
  });

  it("puts one line every spacing millimetres, square to the 45 degree lines", () => {
    const [a, b] = [{ u: 0, v: 0 }, { u: 2, v: 2 }];
    const uvs = sectionHatchUvs([a, b], 2 * Math.SQRT2);
    // From a to b is 2.83 mm across the lines, one spacing: u + v grows by exactly one line.
    expect(uvs[2] + uvs[3] - (uvs[0] + uvs[1])).toBeCloseTo(1, 9);
    const turned = sectionHatchUvs([{ u: 1, v: 0 }], 1, true);
    expect(turned[0]).toBeLessThan(0);
    expect(turned[1]).toBeCloseTo(0, 9);
  });

  it("fills beside a hole that touches the rim with a corner that points into the hole (GP55-46)", () => {
    const turned = (points: number[][], angle: number): SectionLoop => ({
      points: points.map(([u, v]) => ({ u: u * Math.cos(angle) - v * Math.sin(angle), v: u * Math.sin(angle) + v * Math.cos(angle) })),
      closed: true,
    });
    const rim = [[0, 0], [20, 0], [20, 20], [10.5, 20], [10, 12], [9.5, 20], [0, 20]];
    const hole = [[10, 0], [18, 6], [16, 18], [10, 12], [4, 18], [2, 6]];
    for (const inner of [hole, [...hole].reverse()]) {
      for (let step = 0; step < 120; step += 1) {
        const angle = (step / 120) * 2 * Math.PI;
        expect(Math.abs(sectionCapArea(sectionCapMesh([turned(rim, angle), turned(inner, angle)])) - 216), `step ${step}`).toBeLessThan(0.1);
      }
    }
  });

  it("turns the hatch of a body that lies inside another, as the truffle in the cube (#446)", () => {
    const body = (...loops: SectionLoop[]) => ({ cap: sectionCapMesh(loops), loops });
    const cube = body(square(0, 0, 30));
    const truffle = body(square(10, 10, 10));
    const beside = body(square(50, 0, 10));
    expect(sectionHatchTurned([cube, truffle, beside])).toEqual([false, true, false]);
    // The cut takes the truffle out of the cube as a hole; it still lies inside the cube.
    const cubeWithHole = body(square(0, 0, 30), square(10, 10, 10));
    expect(sectionCapArea(cubeWithHole.cap)).toBeCloseTo(800, 6);
    expect(sectionHatchTurned([cubeWithHole, truffle])).toEqual([false, true]);
    // A seed in the truffle in the cube turns back.
    const seed = body(square(14, 14, 2));
    expect(sectionHatchTurned([cube, truffle, seed])).toEqual([false, true, false]);
  });

  it("turns the hatch of a solid shaft in a thin sleeve, whose filled ring is smaller than the shaft", () => {
    const body = (...loops: SectionLoop[]) => ({ cap: sectionCapMesh(loops), loops });
    // A sleeve 30 wide with a wall of 1 around a shaft of 28: the ring holds 116 mm2, the shaft 784.
    const sleeve = body(square(0, 0, 30), square(1, 1, 28));
    const shaft = body(square(1, 1, 28));
    expect(sectionCapArea(sleeve.cap)).toBeLessThan(sectionCapArea(shaft.cap));
    expect(sectionHatchTurned([sleeve, shaft])).toEqual([false, true]);
    expect(sectionHatchTurned([shaft, sleeve])).toEqual([true, false]);
    // A pipe in a pipe with a core: each one in turns against the one around it.
    const inner = body(square(3, 3, 24), square(4, 4, 22));
    const core = body(square(5, 5, 20));
    expect(sectionHatchTurned([sleeve, inner, core])).toEqual([false, true, false]);
    // Two bodies side by side, and one cut into two islands beside a third, stay as they are.
    const islands = body(square(0, 0, 10), square(40, 0, 10));
    expect(sectionHatchTurned([islands, body(square(20, 0, 12))])).toEqual([false, false]);
    // Two solid bodies that overlap: the smaller counts as inside the larger, never the other way round.
    expect(sectionHatchTurned([body(square(0, 0, 30)), body(square(20, 20, 20))])).toEqual([false, false]);
  });

  it("draws a tile that wraps without a seam", () => {
    const size = 16;
    const texels = sectionHatchTexels(size);
    const at = (x: number, y: number) => texels[((y % size) * size + (x % size)) * 4];
    expect(Math.min(...Array.from({ length: size }, (_, x) => at(x, size - 1 - x)))).toBeLessThan(160);
    expect(at(0, size / 2 - 1)).toBe(255);
    for (let x = 0; x < size; x += 1) expect(at(x, 0)).toBe(at(x + 1, size - 1));
  });
});
