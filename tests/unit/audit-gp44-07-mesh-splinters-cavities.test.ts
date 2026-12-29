import { describe, expect, it } from "vitest";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import type { MeshData } from "@/lib/editorMeshCore";
import { removeLooseSplinters } from "@/lib/meshSplinters";

type Vec = [number, number, number];
type Part = { vertices: Vec[]; faces: [number, number, number][] };

function box(min: Vec, max: Vec, inverted = false): Part {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  const v: Vec[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    if (inverted) faces.push([a, c, b], [a, d, c]);
    else faces.push([a, b, c], [a, c, d]);
  }
  return { vertices: v, faces };
}

function prism(sides: number, radius: number, height: number, offset: Vec = [0, 0, 0], inverted = false): Part {
  const vertices: Vec[] = [];
  for (let level = 0; level < 2; level += 1) {
    for (let k = 0; k < sides; k += 1) {
      vertices.push([
        offset[0] + radius * Math.cos((k / sides) * 2 * Math.PI),
        offset[1] + level * height,
        offset[2] + radius * Math.sin((k / sides) * 2 * Math.PI),
      ]);
    }
  }
  const faces: [number, number, number][] = [];
  const push = (a: number, b: number, c: number) => faces.push(inverted ? [a, c, b] : [a, b, c]);
  for (let k = 1; k < sides - 1; k += 1) {
    push(0, k, k + 1);
    push(sides, sides + k + 1, sides + k);
  }
  for (let k = 0; k < sides; k += 1) {
    const next = (k + 1) % sides;
    push(k, sides + next, next);
    push(k, sides + k, sides + next);
  }
  return { vertices, faces };
}

function tetra(a: Vec, b: Vec, c: Vec, d: Vec): Part {
  return { vertices: [a, b, c, d], faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]] };
}

function signedVolume(part: Part): number {
  let sum = 0;
  for (const [a, b, c] of part.faces) {
    const [ax, ay, az] = part.vertices[a];
    const [bx, by, bz] = part.vertices[b];
    const [cx, cy, cz] = part.vertices[c];
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}

function join(name: string, parts: Part[]): MeshData {
  const vertices: Vec[] = [];
  const faces: [number, number, number][] = [];
  for (const part of parts) {
    const offset = vertices.length;
    vertices.push(...part.vertices);
    for (const [a, b, c] of part.faces) faces.push([a + offset, b + offset, c + offset]);
  }
  return { name, vertices, faces };
}

describe("Audit gp44-07: removeLooseSplinters preserves closed internal cavities", () => {
  it("keeps a small closed cavity (< 0.5 mm3) inside a box while still dropping external splinters", () => {
    const outer = box([0, 0, 0], [20, 20, 20]);
    // 0.6 x 0.6 x 0.6 closed cavity (-0.216 mm3 < SPLINTER_MAX_VOLUME = 0.5).
    const cavity = box([9.7, 9.7, 9.7], [10.3, 10.3, 10.3], true);
    const externalSplinter = tetra([30, 0, 0], [30.4, 0, 0], [30, 0.4, 0], [30, 0, 0.4]);
    const mesh = join("hollow-with-splinter", [outer, cavity, externalSplinter]);

    const cleaned = removeLooseSplinters(mesh);
    expect(cleaned.removed).toBe(1);
    expect(cleaned.mesh.faces.length).toBe(outer.faces.length + cavity.faces.length);
    expect(closedMeshVolume(cleaned.mesh.vertices, cleaned.mesh.faces)).toBeCloseTo(20 ** 3 - 0.6 ** 3, 3);
  });

  it("does not let a finely tessellated cavity displace a 12-triangle outer box as the largest piece", () => {
    // 0.7^3 outer box (12 tris, +0.343 mm3 < 0.5) containing a 32-sided prism cavity (124 tris, ~-0.031 mm3).
    const outer = box([-0.35, -0.35, -0.35], [0.35, 0.35, 0.35]);
    const cavity = prism(32, 0.2, 0.25, [0, -0.125, 0], true);
    const outerVol = signedVolume(outer);
    const cavitySignedVol = signedVolume(cavity);
    expect(outerVol).toBeCloseTo(0.7 ** 3, 5);
    expect(cavitySignedVol).toBeLessThan(-0.02);
    const mesh = join("fine-cavity", [outer, cavity]);
    const expectedVol = closedMeshVolume(mesh.vertices, mesh.faces);
    expect(expectedVol).toBeCloseTo(outerVol + cavitySignedVol, 5);

    const cleaned = removeLooseSplinters(mesh);
    expect(cleaned.removed).toBe(0);
    expect(cleaned.mesh.faces.length).toBe(mesh.faces.length);
    expect(closedMeshVolume(cleaned.mesh.vertices, cleaned.mesh.faces)).toBeCloseTo(expectedVol, 4);
  });
});
