import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh, type ExactMeshOptions } from "@/lib/cadMeshExact";

/*
 * Audit gp33-41: a post or a hole that tapers by less than half a degree to the side, read back from an STL. Its side
 * was refused as a cone and came out as a row of spheres, 0.44 mm too wide, as strips of cylinders or as facets.
 */
let cad: OcctKernel;
beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

const tapered = (radius: number, height: number, degrees: number) =>
  degrees === 0 ? cad.makeCylinder(radius, height) : cad.makeCone(radius, radius - height * Math.tan((degrees * Math.PI) / 180), height);
const turned = (solid: ShapeHandle) => cad.translate(cad.rotate(solid, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0.3, y: -0.4, z: 0.2 } }, 0.7), 12, -31, 8);

/** The solid's triangles as an STL has them, each corner moved by up to `noise`. */
function soupOf(solid: ShapeHandle, noise = 0, linearDeflection = 0.05, angularDeflection = 0.3) {
  const mesh = cad.tessellate(solid, { linearDeflection, angularDeflection });
  const moved = new Map<string, number[]>();
  let seed = 1;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  const soup = new Float32Array(mesh.indices.length * 3);
  mesh.indices.forEach((vertex, index) => {
    const corner = [0, 1, 2].map((axis) => mesh.positions[vertex * 3 + axis]);
    const key = corner.map((value) => Math.round(value * 1e5)).join();
    if (!moved.has(key)) moved.set(key, corner.map((value) => value + noise * next()));
    soup.set(moved.get(key)!, index * 3);
  });
  return soup;
}

function rebuilt(source: ShapeHandle, noise = 0, options: ExactMeshOptions = { freeNumbers: true }) {
  const { solid, report } = exactSolidFromMesh(cad, soupOf(source, noise), undefined, options)!;
  const [is, was] = [cad.getBoundingBox(solid), cad.getBoundingBox(source)];
  return {
    kinds: `${report.cone} cone ${report.cylinder} cylinder ${report.sphere} sphere ${report.plane} plane ${report.facets} facets`,
    volume: cad.getVolume(solid) / cad.getVolume(source) - 1,
    wide: Math.max(...(["xmin", "ymin", "zmin", "xmax", "ymax", "zmax"] as const).map((side) => Math.abs(is[side] - was[side]))),
    valid: cad.isValid(solid),
  };
}

describe("audit gp33-41: Make exact on faces that taper by less than half a degree", () => {
  it("finds the one cone of a post, at its true size", () => {
    for (const [radius, height, degrees] of [[10, 30, 0.25], [6, 20, 0.12], [15, 40, 0.45], [4, 50, 0.3]]) {
      const post = rebuilt(turned(tapered(radius, height, degrees)));
      expect(post.kinds, `${degrees} degrees`).toBe("1 cone 0 cylinder 0 sphere 2 plane 0 facets");
      expect(Math.abs(post.volume), `${degrees} degrees`).toBeLessThan(0.001);
      expect(post.wide, `${degrees} degrees`).toBeLessThan(0.02);
      expect(post.valid).toBe(true);
    }
  }, 60_000);

  it("finds it beside other faces: a drafted hole in a block, a drafted post with a straight bore", () => {
    const block = cad.cut(cad.makeBox(26, 24, 15), cad.translate(tapered(6, 17, 0.3), 13, 12, -1));
    expect(rebuilt(turned(block)).kinds).toBe("1 cone 0 cylinder 0 sphere 6 plane 0 facets");
    const tube = cad.cut(tapered(12, 25, 0.2), cad.translate(cad.makeCylinder(6, 27), 0, 0, -1));
    expect(rebuilt(turned(tube)).kinds).toBe("1 cone 1 cylinder 0 sphere 2 plane 0 facets");
  }, 60_000);

  it("takes no straight side for a cone, however rough the mesh", () => {
    // At 0.003 mm cones fit two strips of this hole's side: the search with slight cones is made, and its answer left.
    const block = cad.cut(cad.makeBox(18, 16, 15), cad.translate(cad.makeCylinder(4, 17), 9, 8, -1));
    expect(rebuilt(turned(block), 0.003).kinds).toBe("0 cone 8 cylinder 0 sphere 92 plane 0 facets");
    expect(rebuilt(turned(block)).kinds).toBe("0 cone 1 cylinder 0 sphere 6 plane 0 facets");
    expect(rebuilt(turned(tapered(10, 30, 0)), 0.001).kinds).toMatch(/^0 cone 1 cylinder 0 sphere /);
  }, 60_000);

  it("leaves a taper of a few micrometres as it was: a cylinder does as well for it", () => {
    expect(rebuilt(turned(tapered(4, 3, 0.12))).kinds).toBe("0 cone 3 cylinder 0 sphere 4 plane 0 facets");
  }, 60_000);

  it("leaves the edge tool's rebuild as it was: saved edge numbers count its faces", () => {
    expect(rebuilt(turned(tapered(10, 30, 0.25)), 0, {}).kinds).toMatch(/^0 cone /);
  }, 60_000);
});
