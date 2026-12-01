import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { createPattiesGeometry } from "@/lib/pattiesGeometry";
import { DEFAULT_PATTIES, PATTIES_PRESETS, normalizePatties, type PattiesSettings } from "@/lib/pattiesPattern";
import { meshIsClosed } from "@/lib/punchTool";

/*
 * Round 9, points 17b and 17c: two things made quicker that must answer as before.
 *
 * meshIsClosed found every corner's place by a text of its three rounded numbers and kept the edges in a Map; now the
 * places and the edges are in flat lists. The answer is the plain rule it always was: corners at the same place to a
 * ten-thousandth are one, and every edge between two places is run as often one way as the other.
 *
 * A pattern plate with sloping openings no longer makes the face that only straight openings share.
 */

/** The rule, written the slow and plain way. */
function closedByTheRule(mesh: MeshData) {
  const place = (index: number) => mesh.vertices[index].map((value) => String(Math.round(value * 1e4))).join(",");
  const runs = new Map<string, number>();
  for (const face of mesh.faces) {
    const [a, b, c] = face.map(place);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      if (from === to) continue;
      const forward = from < to;
      const key = forward ? `${from}|${to}` : `${to}|${from}`;
      runs.set(key, (runs.get(key) ?? 0) + (forward ? 1 : -1));
    }
  }
  return [...runs.values()].every((count) => count === 0);
}

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function meshOf(geometry: THREE.BufferGeometry, loose: boolean): MeshData {
  const source = loose ? geometry.toNonIndexed() : geometry;
  const position = source.getAttribute("position");
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push([position.getX(i), position.getY(i), position.getZ(i)]);
  const faces: [number, number, number][] = [];
  const index = source.getIndex();
  if (index) for (let i = 0; i < index.count; i += 3) faces.push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
  else for (let i = 0; i < position.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { name: "test", vertices, faces };
}

/** A number that likes to sit where rounding to a ten-thousandth tips over, on both sides of zero. */
function awkward(rand: () => number): number {
  const pick = rand();
  const cell = Math.round((rand() - 0.5) * 6);
  if (pick < 0.3) return cell * 1e-4;
  if (pick < 0.6) return (cell + 0.5) * 1e-4 + (rand() - 0.5) * 1e-17 * (1 + Math.abs(cell));
  if (pick < 0.75) return (rand() - 0.5) * 1e-4;
  if (pick < 0.8) return rand() < 0.5 ? -0 : 0;
  if (pick < 0.9) return cell * 1e-4 + (rand() - 0.5) * 0.9e-4;
  if (pick < 0.95) return (rand() - 0.5) * 1e13;
  return (rand() - 0.5) * 2000;
}

/** A few triangles over a few places: mostly each with its partner the other way round, then spoiled now and then. */
function randomMesh(rand: () => number): MeshData {
  const places = 3 + Math.floor(rand() * 8);
  const pool: Vec3[] = Array.from({ length: places }, () => [awkward(rand), awkward(rand), awkward(rand)]);
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const corner = (place: number) => {
    const found = rand() < 0.5 ? vertices.indexOf(pool[place]) : -1;
    if (found >= 0) return found;
    const p = pool[place];
    vertices.push(rand() < 0.3 ? [p[0] + (rand() - 0.5) * 1e-6, p[1] + (rand() - 0.5) * 1e-6, p[2] + (rand() - 0.5) * 1e-6] : rand() < 0.5 ? p : [p[0], p[1], p[2]]);
    return vertices.length - 1;
  };
  const paired = rand() < 0.75;
  const count = 1 + Math.floor(rand() * 10);
  for (let i = 0; i < count; i += 1) {
    const a = Math.floor(rand() * places), b = Math.floor(rand() * places), c = Math.floor(rand() * places);
    faces.push([corner(a), corner(b), corner(c)]);
    if (paired) {
      const back = [[c, b, a], [b, a, c], [a, c, b]][Math.floor(rand() * 3)];
      faces.push([corner(back[0]), corner(back[1]), corner(back[2])]);
    }
  }
  if (rand() < 0.25 && faces.length > 1) faces.splice(Math.floor(rand() * faces.length), 1);
  if (rand() < 0.15) faces.push([...faces[Math.floor(rand() * faces.length)]]);
  if (rand() < 0.15) {
    const face = faces[Math.floor(rand() * faces.length)];
    [face[0], face[1]] = [face[1], face[0]];
  }
  return { name: "random", vertices, faces };
}

describe("meshIsClosed with flat lists", () => {
  it("answers as the plain rule does on random meshes: open, doubled, turned over, of no size, at rounding's edge", () => {
    const rand = random(917);
    let closed = 0, open = 0;
    for (let n = 0; n < 20000; n += 1) {
      const mesh = randomMesh(rand);
      const expected = closedByTheRule(mesh);
      if (meshIsClosed(mesh) !== expected) throw new Error(`mesh ${n} should be ${expected ? "closed" : "open"}: ${JSON.stringify(mesh)}`);
      if (expected) closed += 1; else open += 1;
    }
    // Both answers come often, or the test would say little.
    expect(closed).toBeGreaterThan(2000);
    expect(open).toBeGreaterThan(2000);
  });

  it("knows real bodies, whole and spoiled, with shared corners and as loose triangles, far from zero too", () => {
    const rand = random(18);
    const bodies = [new THREE.BoxGeometry(10, 7, 3, 3, 2, 4), new THREE.SphereGeometry(5, 24, 12), new THREE.TorusKnotGeometry(10, 3, 64, 8), new THREE.CylinderGeometry(3, 5, 9, 16, 3)];
    for (const body of bodies) for (const loose of [false, true]) for (const shift of [0, -123.45678, 0.00005]) {
      const whole = meshOf(body, loose);
      // Moved by half a rounding step, corners that were one place can fall either side of it: then the rule says open.
      whole.vertices = whole.vertices.map((v) => [v[0] + shift, v[1] - shift, v[2] + shift / 3]);
      if (shift === 0) expect(meshIsClosed(whole)).toBe(true);
      const at = Math.floor(rand() * whole.faces.length);
      const [a, b, c] = whole.faces[at];
      const spoiled: MeshData[] = [
        whole,
        { ...whole, faces: whole.faces.filter((_, i) => i !== at) },
        { ...whole, faces: [...whole.faces, [a, b, c]] },
        { ...whole, faces: whole.faces.map((face, i) => (i === at ? [a, c, b] : face)) },
        { ...whole, faces: [...whole.faces, [a, b, c], [a, c, b]] },
        { ...whole, faces: [...whole.faces, [a, a, b], [c, c, c]] },
      ];
      spoiled.forEach((mesh, kind) => expect(meshIsClosed(mesh), `${body.type} ${loose ? "loose" : "shared"} ${shift} ${kind}`).toBe(closedByTheRule(mesh)));
    }
    // A triangle gone, one twice, one turned over: open. One and its mirror added, or one of no size: still closed.
    const box = meshOf(new THREE.BoxGeometry(10, 7, 3), true);
    const [a, b, c] = box.faces[5];
    expect(meshIsClosed(box)).toBe(true);
    expect(meshIsClosed({ ...box, faces: box.faces.filter((_, i) => i !== 5) })).toBe(false);
    expect(meshIsClosed({ ...box, faces: [...box.faces, [a, b, c]] })).toBe(false);
    expect(meshIsClosed({ ...box, faces: box.faces.map((face, i) => (i === 5 ? [a, c, b] : face)) })).toBe(false);
    expect(meshIsClosed({ ...box, faces: [...box.faces, [a, b, c], [a, c, b]] })).toBe(true);
    expect(meshIsClosed({ ...box, faces: [...box.faces, [a, a, b], [c, c, c]] })).toBe(true);
  });

  it("takes zero and minus zero as one place, and a hair either side of a rounding step as two", () => {
    const tetra = (apex: Vec3, again: Vec3): MeshData => ({
      name: "tetra",
      vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], apex, again],
      faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 4]],
    });
    expect(meshIsClosed(tetra([0, 0, 1], [0, 0, 1]))).toBe(true);
    expect(meshIsClosed(tetra([-0.00001, 0, 1], [0.00001, -0, 1]))).toBe(true);
    expect(meshIsClosed(tetra([0.00004, 0, 1], [0.00006, 0, 1]))).toBe(false);
    expect(meshIsClosed(tetra([-0.00004, 0, 1], [-0.00006, 0, 1]))).toBe(false);
    expect(meshIsClosed({ name: "none", vertices: [], faces: [] })).toBe(true);
  });
});

describe("a pattern plate whose openings slope", () => {
  const settingsFor = (change: Partial<PattiesSettings>) => normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.cells, pattern: "cells", ...change });
  const mesh = (patties: PattiesSettings): MeshData => meshOf(createPattiesGeometry(80, 3, 70, { patties }), false);

  it("is closed whichever way it is built", () => {
    const straight = mesh(settingsFor({ mode: "stencil", tilt: 0 }));
    const sloped = mesh(settingsFor({ mode: "stencil", tilt: 20 }));
    expect(meshIsClosed(straight)).toBe(true);
    expect(meshIsClosed(sloped)).toBe(true);
    expect(meshIsClosed(mesh(settingsFor({ mode: "raised", tilt: 20 })))).toBe(true);
    expect(meshIsClosed(mesh(settingsFor({ mode: "sunk", tilt: 20 })))).toBe(true);
    expect(sloped.faces.length).toBeGreaterThan(100);
  });
});
