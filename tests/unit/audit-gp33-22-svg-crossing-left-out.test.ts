// @vitest-environment jsdom
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { importModelFiles } from "@/lib/modelImport";
import { buildSvgExtrusionFromPaths, importedShapeFromSvg, parseSvgForImport } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const PLATE = "M0 0 H100 V100 H0 Z";
const RIGHT = "M190 0 H200 V100 H190 Z";
const BOW_TIE = "M120 20 L180 80 L180 20 L120 80 Z";
/** The same two halves as outlines of their own. */
const HALVES = "M120 20 L150 50 L120 80 Z M180 20 L180 80 L150 50 Z";
const svg = (...paths: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">${paths.join("")}</svg>`;
const path = (d: string, colour = "#000") => `<path d="${d}" fill="${colour}"/>`;
const LEFT_OUT = /(\d+) shapes? of plate\.svg did not build into a solid and w/;

async function imported(source: string, svgAsSketch?: (mesh: WorkplaneShape) => Promise<WorkplaneShape | null>) {
  const result = (await importModelFiles([new File([source], "plate.svg", { type: "image/svg+xml" })], svgAsSketch ? { svgAsSketch } : {}))!;
  expect(result.failures).toEqual([]);
  return { shapes: result.shapes, leftOut: result.notes.map((note) => Number(LEFT_OUT.exec(note)?.[1] ?? 0)).reduce((sum, count) => sum + count, 0) };
}

describe("Audit gp33-22: an outline that crosses itself in the middle, beside others", () => {
  it("is named as left out, and the drawing comes in as it did", async () => {
    const alone = await imported(svg(path(PLATE)));
    expect(alone.leftOut).toBe(0);
    for (const source of [svg(path(`${PLATE} ${BOW_TIE}`)), svg(path(PLATE), path(BOW_TIE))]) {
      const both = await imported(source);
      expect(both.leftOut).toBe(1);
      expect(both.shapes[0].importedMesh!.positions).toEqual(alone.shapes[0].importedMesh!.positions);
    }
    expect((await imported(svg(path(RIGHT), path(BOW_TIE), path("M20 20 L80 80 L80 20 L20 80 Z")))).leftOut).toBe(2);
  });

  it("is not named where it comes in: alone, or alone in its colour", async () => {
    expect((await imported(svg(path(BOW_TIE)))).leftOut).toBe(0);
    const colours = await imported(svg(path(PLATE, "#f00"), path(BOW_TIE, "#00f")));
    expect(colours.shapes.map((shape) => shape.color)).toEqual(["#ff0000", "#0000ff"]);
    expect(colours.leftOut).toBe(0);
    expect((await imported(svg(path(PLATE, "#f00"), path(RIGHT, "#00f"), path(BOW_TIE, "#00f")))).leftOut).toBe(1);
  });

  it("is not named for a line that runs out and back, which encloses nothing", async () => {
    expect((await imported(svg(path(`${PLATE} M120 20 L180 80 L120 20 Z M120 0 L150 0 L180 0 L130 0 Z`)))).leftOut).toBe(0);
  });

  it("is not named when the sketch body has it, and is when that has not", async () => {
    const source = svg(path(`${PLATE} ${RIGHT} ${BOW_TIE}`));
    const having = importedShapeFromSvg("plate.svg", svg(path(PLATE), path(RIGHT), path(HALVES)));
    const lacking = importedShapeFromSvg("plate.svg", svg(path(PLATE), path(RIGHT)));
    expect((await imported(source, async () => having)).leftOut).toBe(0);
    expect((await imported(source, async () => lacking)).leftOut).toBe(1);
    expect((await imported(source, async () => null)).leftOut).toBe(1);
  });

  it("a damaged outline ends in the usual sentence, as it did, and does not stop the ones beside it", () => {
    class Broken extends THREE.LineCurve {
      override getPoints(): THREE.Vector2[] {
        throw new Error("boom in getPoints");
      }
    }
    const damaged = new THREE.ShapePath();
    const outline = new THREE.Path();
    outline.curves.push(new Broken(new THREE.Vector2(0, 0), new THREE.Vector2(1, 1)));
    damaged.subPaths.push(outline);
    (damaged as THREE.ShapePath & { userData: unknown }).userData = { style: { fill: "#000", fillOpacity: 1, opacity: 1 } };
    expect(() => buildSvgExtrusionFromPaths([damaged])).toThrow("SVG has no readable filled paths");
    const plate = parseSvgForImport(svg(path(PLATE))).paths;
    expect(buildSvgExtrusionFromPaths([...plate, damaged]).rawPositions).toEqual(buildSvgExtrusionFromPaths(plate).rawPositions);
  });
});
