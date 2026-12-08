// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseSvgForImport, svgProfilePaths } from "@/lib/svgImport";

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

function profileCount(source: string) {
  return svgProfilePaths(parseSvgForImport(source).paths).length;
}

describe("round 29 finding 7: <use> and <symbol> in the SVG import", () => {
  it("reads a <use> in an SVG without xmlns instead of crashing", () => {
    const source = '<svg viewBox="0 0 20 20"><defs><rect id="r" width="5" height="5" fill="#000"/></defs><use href="#r" x="10"/></svg>';
    expect(profileCount(source)).toBe(1);
  });

  it("refuses a <use> that refers to itself, directly or through a chain", () => {
    expect(() => parseSvgForImport(`<svg ${SVG_NS}><g id="a"><use href="#a"/></g></svg>`)).toThrow(/SVG is too complex/);
    expect(() => parseSvgForImport(`<svg ${SVG_NS}><defs><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g></defs><use href="#a"/></svg>`)).toThrow(
      /SVG is too complex/,
    );
  });

  it("refuses a chain of <use> that doubles at every step before it freezes the tab", () => {
    let defs = '<rect id="l0" width="1" height="1" fill="#000"/>';
    for (let level = 1; level <= 20; level++) defs += `<g id="l${level}"><use href="#l${level - 1}"/><use href="#l${level - 1}" x="2"/></g>`;
    const source = `<svg ${SVG_NS}><defs>${defs}</defs><use href="#l20"/></svg>`;
    const started = Date.now();
    expect(() => parseSvgForImport(source)).toThrow(/SVG is too complex/);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("still repeats a shape a few times, with each copy at its place", () => {
    const source = `<svg ${SVG_NS}><defs><rect id="r" width="2" height="2" fill="#000"/></defs><use href="#r"/><use href="#r" x="5"/><use href="#r" x="10" transform="translate(0 4)"/></svg>`;
    const paths = svgProfilePaths(parseSvgForImport(source).paths);
    expect(paths).toHaveLength(3);
    const starts = paths
      .map((path) => {
        const points = path.subPaths[0].getPoints();
        return [Math.min(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y))];
      })
      .sort((a, b) => a[0] - b[0]);
    expect(starts).toEqual([
      [0, 0],
      [5, 0],
      [10, 4],
    ]);
  });

  it("draws a top-level <symbol> only where a <use> places it", () => {
    const source = `<svg ${SVG_NS}><symbol id="s"><rect width="2" height="2" fill="#000"/></symbol><use href="#s" x="10"/></svg>`;
    const paths = svgProfilePaths(parseSvgForImport(source).paths);
    expect(paths).toHaveLength(1);
    expect(Math.min(...paths[0].subPaths[0].getPoints().map((p) => p.x))).toBe(10);
  });

  it("judges visibility by the <use> and its parents, not by where the template sits", () => {
    const hiddenUse = `<svg ${SVG_NS}><defs><rect id="r" width="2" height="2" fill="#000"/></defs><use href="#r" display="none"/><g style="display:none"><use href="#r" x="5"/></g></svg>`;
    expect(profileCount(hiddenUse)).toBe(0);
    const templateInHiddenGroup = `<svg ${SVG_NS}><g display="none"><rect id="r" width="2" height="2" fill="#000"/></g><use href="#r" x="5"/></svg>`;
    expect(profileCount(templateInHiddenGroup)).toBe(1);
  });
});
