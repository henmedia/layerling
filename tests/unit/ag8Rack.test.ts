import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createGearGeometry, extendedRackMeasures, extrudeOutline, loftOutlineSlabs, rackExtraTeeth, rackHelixTravel, rackLength, rackMeasures, rackOutlinePoints, slantedRackGeometry, slantedRackSlabs } from "@/lib/gearGeometry";
import type { GearProfile } from "@/types/layerling";

/*
 * A rack with slanted teeth (Discussion #1627) is drawn face by face: the back, each piece of a tooth as one flat
 * face over the height (herringbone teeth: over each half), both ends and foot and top. Drawn slab by slab, cut at
 * every height at which a tooth's corner passes an end, a rack of 50 round teeth at 45 degrees came to 660,000
 * triangles. The body must be the one it was: closed, every face looking out, and the same solid as the longer
 * straight rack sheared over the height and cut off square at both ends - built here by manifold as the reference.
 */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

type Rack = { profile: GearProfile; teeth: number; module: number; angle: number; height: number; herringbone?: boolean; backlash?: number; depth?: number };

function options(rack: Rack) {
  return {
    width: rackLength(rack.module, rack.teeth), depth: rack.depth ?? 6, height: rack.height, teeth: rack.teeth, gearType: "rack" as const, gearProfile: rack.profile,
    gearBacklash: rack.backlash ?? 0, ringRackHelixAngle: rack.angle || undefined, ringRackHerringbone: rack.herringbone || undefined,
  };
}

/** The mesh's corners welded where their numbers are the very same, and what a plain count says about it. */
function counted(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const ids = new Map<string, number>();
  const points: number[] = [];
  const corners: number[] = [];
  for (let index = 0; index < position.count; index += 1) {
    const key = `${position.getX(index)},${position.getY(index)},${position.getZ(index)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = points.length / 3;
      ids.set(key, id);
      points.push(position.getX(index), position.getY(index), position.getZ(index));
    }
    corners.push(id);
  }
  const count = points.length / 3;
  const edges = new Map<number, number>();
  let collapsed = 0;
  let volume = 0;
  for (let at = 0; at < corners.length; at += 3) {
    const [a, b, c] = [corners[at], corners[at + 1], corners[at + 2]];
    if (a === b || b === c || a === c) collapsed += 1;
    for (const [from, to] of [[a, b], [b, c], [c, a]]) edges.set(from * count + to, (edges.get(from * count + to) ?? 0) + 1);
    const [pa, pb, pc] = [a, b, c].map((id) => new THREE.Vector3(points[id * 3], points[id * 3 + 1], points[id * 3 + 2]));
    volume += pa.dot(pb.clone().cross(pc)) / 6;
  }
  // Every edge once each way: closed, no edge left open at a corner in the middle of a neighbour's edge, all faces one way round.
  let openEdges = 0;
  for (const [key, times] of edges) {
    const from = Math.floor(key / count);
    if (times !== 1 || edges.get((key - from * count) * count + from) !== 1) openEdges += 1;
  }
  return { points, corners, triangles: corners.length / 3, openEdges, collapsed, volume };
}

/** Triangles lying wholly on an end, the foot, the top or the back that look into the body. */
function lookingIn(geometry: THREE.BufferGeometry, rack: Rack) {
  const { width, depth } = options(rack);
  const position = geometry.getAttribute("position").array as Float32Array;
  const planes: Array<[number, number, number]> = [[0, Math.fround(width / 2), 1], [0, Math.fround(-width / 2), -1], [1, 0, -1], [1, Math.fround(rack.height), 1], [2, Math.fround(-depth / 2), -1]];
  let count = 0;
  for (let at = 0; at < position.length; at += 9) {
    for (const [axis, value, sign] of planes) {
      if (position[at + axis] !== value || position[at + 3 + axis] !== value || position[at + 6 + axis] !== value) continue;
      const u = new THREE.Vector3(position[at + 3] - position[at], position[at + 4] - position[at + 1], position[at + 5] - position[at + 2]);
      const v = new THREE.Vector3(position[at + 6] - position[at], position[at + 7] - position[at + 1], position[at + 8] - position[at + 2]);
      if (!(u.cross(v).getComponent(axis) * sign > 0)) count += 1;
    }
  }
  return count;
}

/** The mesh as a manifold solid as it is, nothing merged; in manifold's axes, the rack's height along z. */
function solidOf(points: number[], corners: number[]) {
  const vertProperties = new Float32Array(points.length);
  for (let at = 0; at < points.length; at += 3) vertProperties.set([points[at], points[at + 2], points[at + 1]], at);
  // Swapping two axes turns every triangle over; its corners the other way round turn it back.
  const triVerts = new Uint32Array(corners.length);
  for (let at = 0; at < corners.length; at += 3) triVerts.set([corners[at], corners[at + 2], corners[at + 1]], at);
  return runtime.Manifold.ofMesh(new runtime.Mesh({ numProp: 3, vertProperties, triVerts }));
}

/** The reference: the longer straight rack drawn out along the height, sheared by the teeth's travel, cut off square at both ends. */
function referenceSolid(rack: Rack): Manifold {
  const { width, depth } = options(rack);
  const measures = rackMeasures(width, depth, { teeth: rack.teeth, gearProfile: rack.profile, gearBacklash: rack.backlash ?? 0 });
  const travel = rackHelixTravel(rack.height, rack.angle);
  const outline = rackOutlinePoints(extendedRackMeasures(measures, rackExtraTeeth(measures, travel))).map((point) => [point.x, point.z] as [number, number]);
  const section = new runtime.CrossSection([outline], "Positive");
  const sheared = (height: number, moved: number) => section.extrude(height).transform([1, 0, 0, 0, 0, 1, 0, 0, moved / height, 0, 1, 0, 0, 0, 0, 1]);
  const drawn = rack.herringbone
    ? sheared(rack.height / 2, travel / 2).add(sheared(rack.height / 2, -travel / 2).translate([travel / 2, 0, rack.height / 2]))
    : sheared(rack.height, travel);
  const bar = runtime.Manifold.cube([width, depth + 2, rack.height]).translate([-width / 2, -depth / 2 - 1, 0]);
  return drawn.intersect(bar);
}

/** Height times the area of the straight rack's outline: the rack is whole teeth long, so a shift keeps every section's area. */
function exactVolume(rack: Rack) {
  const { width, depth } = options(rack);
  const points = rackOutlinePoints(rackMeasures(width, depth, { teeth: rack.teeth, gearProfile: rack.profile, gearBacklash: rack.backlash ?? 0 }));
  let twice = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    twice += point.x * next.z - next.x * point.z;
  });
  return (Math.abs(twice) / 2) * rack.height;
}

const pitch = Math.PI * 1.5;
const RACKS: Array<[string, Rack]> = [
  ["involute, helical", { profile: "involute", teeth: 12, module: 1.5, angle: 20, height: 8 }],
  ["involute, slanted the other way, steeply", { profile: "involute", teeth: 12, module: 1.5, angle: -45, height: 8 }],
  ["involute, herringbone, with backlash", { profile: "involute", teeth: 12, module: 1.5, angle: 30, height: 8, herringbone: true, backlash: 0.2 }],
  ["round, helical", { profile: "round", teeth: 10, module: 1.5, angle: 20, height: 8 }],
  ["round, herringbone, the other way", { profile: "round", teeth: 10, module: 1.5, angle: -35, height: 8, herringbone: true, backlash: 0.2 }],
  ["round, several teeth passing each end", { profile: "round", teeth: 6, module: 1, angle: 45, height: 30 }],
  ["involute, herringbone, several teeth passing each end", { profile: "involute", teeth: 6, module: 1, angle: -45, height: 30, herringbone: true }],
  // The teeth move by exactly one pitch: at the top every corner is where one stood at the foot, one of them on each end.
  ["round, a corner exactly on each end at the top", { profile: "round", teeth: 12, module: 1.5, angle: THREE.MathUtils.radToDeg(Math.atan(pitch / 20)), height: 20 }],
  ["round, herringbone, a corner exactly on each end in the middle", { profile: "round", teeth: 12, module: 1.5, angle: THREE.MathUtils.radToDeg(Math.atan(pitch / 10)), height: 20, herringbone: true }],
  ["involute, barely slanted", { profile: "involute", teeth: 12, module: 1.5, angle: 0.01, height: 8 }],
  ["the fewest teeth, a thin plate", { profile: "round", teeth: 6, module: 2, angle: 45, height: 0.2 }],
];

describe("a rack with slanted teeth, drawn face by face", () => {
  it.each(RACKS)("%s: closed, every face looking out, the sheared straight rack cut off at its ends", (_name, rack) => {
    const { width, depth } = options(rack);
    const measures = rackMeasures(width, depth, { teeth: rack.teeth, gearProfile: rack.profile, gearBacklash: rack.backlash ?? 0 });
    // Not the slabs it falls back to when the faces do not close up.
    expect(slantedRackGeometry(measures, rack.height, rackHelixTravel(rack.height, rack.angle), rack.herringbone === true)).not.toBeNull();
    const geometry = createGearGeometry(options(rack));
    const mesh = counted(geometry);
    expect(mesh.openEdges).toBe(0);
    expect(mesh.collapsed).toBe(0);
    expect(lookingIn(geometry, rack)).toBe(0);
    const exact = exactVolume(rack);
    expect(Math.abs(mesh.volume - exact) / exact).toBeLessThan(1e-6);
    const body = solidOf(mesh.points, mesh.corners);
    expect(body.status()).toBe("NoError");
    const reference = referenceSolid(rack);
    expect(Math.abs(reference.volume() - exact) / exact).toBeLessThan(1e-5);
    expect(body.subtract(reference).volume() + reference.subtract(body).volume()).toBeLessThan(2e-3);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z].map((value, index) => value - [-width / 2, width / 2, 0, rack.height, -depth / 2, depth / 2][index]).every((off) => Math.abs(off) < 1e-5)).toBe(true);
  });

  it("draws 50 round teeth at 45 degrees with a few thousand triangles, not hundreds of thousands", () => {
    const rack: Rack = { profile: "round", teeth: 50, module: 1, angle: 45, height: 20 };
    for (const herringbone of [false, true]) {
      const mesh = counted(createGearGeometry(options({ ...rack, herringbone })));
      expect(mesh.openEdges).toBe(0);
      expect(mesh.triangles).toBeLessThan(herringbone ? 16000 : 12000);
      expect(Math.abs(mesh.volume - exactVolume(rack)) / exactVolume(rack)).toBeLessThan(1e-6);
    }
  });

  it("keeps the slabs it falls back to: the same body, closed, with many more triangles", () => {
    for (const rack of [RACKS[2][1], RACKS[3][1]]) {
      const { width, depth } = options(rack);
      const measures = rackMeasures(width, depth, { teeth: rack.teeth, gearProfile: rack.profile, gearBacklash: rack.backlash ?? 0 });
      const slabs = counted(loftOutlineSlabs(slantedRackSlabs(measures, rack.height, rackHelixTravel(rack.height, rack.angle), rack.herringbone === true)));
      const faces = counted(createGearGeometry(options(rack)));
      expect(slabs.openEdges).toBe(0);
      expect(Math.abs(slabs.volume - faces.volume) / faces.volume).toBeLessThan(1e-6);
      expect(slabs.triangles).toBeGreaterThan(faces.triangles);
    }
  });

  it("leaves the straight rack as it was: its outline drawn straight up", () => {
    for (const profile of ["involute", "round"] as const) {
      const rack: Rack = { profile, teeth: 12, module: 1.5, angle: 0, height: 8, herringbone: true };
      const { width, depth } = options(rack);
      const straight = extrudeOutline(rackOutlinePoints(rackMeasures(width, depth, { teeth: 12, gearProfile: profile, gearBacklash: 0 })), [], 8);
      const drawn = createGearGeometry(options(rack));
      expect(Array.from(drawn.getAttribute("position").array)).toEqual(Array.from(straight.getAttribute("position").array));
      expect(Array.from(drawn.getAttribute("normal").array)).toEqual(Array.from(straight.getAttribute("normal").array));
    }
  });
});
