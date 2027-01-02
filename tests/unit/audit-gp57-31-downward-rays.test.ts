import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { describe, expect, it } from "vitest";
import { downwardRays } from "@/lib/downwardRays";

/*
 * Audit gp57-31: the drawing's own walk for rays straight down has to answer as three-mesh-bvh does, to the last digit
 * and with the same triangle where two lie equally near. It reads the library's buffer, so this also speaks up when a
 * new version lays it out differently.
 */
function random(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function scene(seed: number, onGrid: boolean) {
  const next = random(seed);
  const value = (most: number) => (onGrid ? Math.floor(next() * most / 2) * 2 : next() * most);
  const points: number[] = [], index: number[] = [];
  const corner = new THREE.Vector3();
  for (let body = 0; body < (seed % 4 === 0 ? 1 : 30); body += 1) {
    const made = body % 3 === 2 ? new THREE.CylinderGeometry(2 + value(6), 2 + value(6), 2 + value(10), 12) : new THREE.BoxGeometry(2 + value(12), 2 + value(12), 2 + value(12));
    const turn = onGrid ? new THREE.Euler() : new THREE.Euler(next() * 3, next() * 3, next() * 3);
    const matrix = new THREE.Matrix4().makeRotationFromEuler(turn).setPosition(value(60), value(60), value(30));
    const from = points.length / 3, position = made.getAttribute("position");
    for (let i = 0; i < position.count; i += 1) points.push(...corner.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(matrix).toArray());
    for (const i of made.index!.array) index.push(from + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return { geometry, points, next };
}

describe("audit gp57-31: rays straight down", () => {
  it("meet what the library's ray meets, on turned bodies and on bodies sharing planes and edges", () => {
    const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
    let met = 0;
    const wrong: string[] = [];
    for (let seed = 1; seed <= 24; seed += 1) {
      const { geometry, points, next } = scene(seed, seed % 2 === 0);
      const bvh = new MeshBVH(geometry, { targetLeafSize: 8 });
      const lookDown = downwardRays(bvh, geometry);
      for (let shot = 0; shot < 500; shot += 1) {
        // Anywhere, or right over a corner: on the edges of triangles and boxes.
        const over = Math.floor(next() * points.length / 3) * 3;
        const x = shot % 2 ? next() * 70 - 5 : points[over]!, y = shot % 2 ? next() * 70 - 5 : points[over + 1]!;
        let near = 0;
        for (let step = 0; step < 3; step += 1) {
          ray.origin.set(x, y, 90);
          const theirs = bvh.raycastFirst(ray, THREE.DoubleSide, near), ours = lookDown(x, y, 90, near);
          const say = (hit: { distance: number } | null, face?: { a: number; b: number; c: number } | null) => (hit ? `${hit.distance} ${face!.a} ${face!.b} ${face!.c}` : "none");
          if (say(theirs, theirs?.face) !== say(ours, ours)) wrong.push(`${seed}/${shot}/${step}: ${say(theirs, theirs?.face)} against ${say(ours, ours)}`);
          if (!theirs) break;
          met += 1;
          near = theirs.distance + 1e-6;
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(met).toBeGreaterThan(5000);
  });
});
