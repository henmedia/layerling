import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { describe, expect, it } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { pickFaceCentre, worldTrianglePositions } from "@/components/workplane/viewportPicking";
import { inFlatFaceKept, pickProtractorFace } from "@/components/workplane/viewportProtractor";
import { facetOfCurvedSurface } from "@/lib/protractor";
import { planarFaceCentroid, planarFaceTriangles } from "@/lib/rotationPivot";

type Mesh = THREE.Mesh<THREE.BufferGeometry>;

/** The triangles of a mesh in the world, read plainly. */
function plainWorldTriangles(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute("position");
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : position.count;
  const out: number[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const corner = new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(offset) : offset).applyMatrix4(mesh.matrixWorld);
    out.push(corner.x, corner.y, corner.z);
  }
  return out;
}

/** facetOfCurvedSurface as it reads: corners that round to the same text are one. */
function plainFacet(positions: ArrayLike<number>, region: readonly number[]) {
  const triangleCount = Math.floor(positions.length / 9);
  if (region.length === 0) return false;
  let extent = 1;
  for (let axis = 0; axis < 3; axis += 1) {
    let min = Infinity;
    let max = -Infinity;
    for (let offset = axis; offset < triangleCount * 9; offset += 3) {
      min = Math.min(min, positions[offset]);
      max = Math.max(max, positions[offset]);
    }
    extent = Math.max(extent, max - min);
  }
  const weld = extent * 1e-6;
  const key = (triangle: number, corner: number) => {
    const o = triangle * 9 + corner * 3;
    return `${Math.round(positions[o] / weld)},${Math.round(positions[o + 1] / weld)},${Math.round(positions[o + 2] / weld)}`;
  };
  const normal = (triangle: number) => {
    const o = triangle * 9;
    const u = new THREE.Vector3(positions[o + 3] - positions[o], positions[o + 4] - positions[o + 1], positions[o + 5] - positions[o + 2]);
    const v = new THREE.Vector3(positions[o + 6] - positions[o], positions[o + 7] - positions[o + 1], positions[o + 8] - positions[o + 2]);
    return u.cross(v);
  };
  const patch = new Set(region);
  const patchCorners = new Set(region.flatMap((triangle) => [0, 1, 2].map((corner) => key(triangle, corner))));
  const faceNormal = normal(region[0]);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    if (patch.has(triangle)) continue;
    if ([0, 1, 2].filter((corner) => patchCorners.has(key(triangle, corner))).length < 2) continue;
    const other = normal(triangle);
    if (faceNormal.length() < 1e-6 || other.length() < 1e-6) continue;
    const turn = (Math.atan2(new THREE.Vector3().crossVectors(faceNormal, other).length(), faceNormal.dot(other)) * 180) / Math.PI;
    if (Math.min(turn, 180 - turn) < 20) return true;
  }
  return false;
}

const bodies: Array<[string, () => THREE.BufferGeometry]> = [
  ["box", () => new THREE.BoxGeometry(40, 30, 20, 3, 2, 4)],
  ["cylinder", () => new THREE.CylinderGeometry(10, 10, 30, 24, 3)],
  ["prism", () => new THREE.CylinderGeometry(10, 10, 30, 6, 2)],
  ["sphere", () => new THREE.SphereGeometry(15, 16, 8)],
  ["torus", () => new THREE.TorusGeometry(20, 6, 8, 16)],
  ["tetra", () => new THREE.TetrahedronGeometry(12, 0)],
];

function stateWith(meshes: THREE.Mesh[]): ThreeState {
  const camera = new THREE.PerspectiveCamera(40, 800 / 600, 0.1, 2000);
  camera.position.set(70, 60, 90);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const shapeLayer = new THREE.Group();
  meshes.forEach((mesh, at) => {
    mesh.userData.shapeId = `shape-${at}`;
    mesh.layers.enable(1);
    shapeLayer.add(mesh);
  });
  shapeLayer.updateMatrixWorld(true);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    shapeLayer,
    sectionPlane: null,
  } as unknown as ThreeState;
}

/** The triangle under a spot of the screen, found by a plain ray. */
function hitAt(state: ThreeState, x: number, y: number) {
  state.pointer.set((x / 800) * 2 - 1, -(y / 600) * 2 + 1);
  state.raycaster.setFromCamera(state.pointer, state.camera);
  state.raycaster.layers.set(1);
  return state.raycaster.intersectObjects(state.shapeLayer.children, true)[0];
}

describe("facetOfCurvedSurface without a text per corner", () => {
  it("answers as the text keys did, for bodies with shared corners and with corners per triangle, straight and turned", () => {
    let curved = 0;
    let flat = 0;
    for (const [name, make] of bodies) {
      for (const shared of [true, false]) {
        for (const turned of [false, true]) {
          const mesh = new THREE.Mesh(shared ? make() : make().toNonIndexed()) as Mesh;
          if (turned) {
            mesh.position.set(123.4, -56.7, 8.9);
            mesh.rotation.set(0.3, 1.1, -0.7);
            mesh.scale.set(1.5, 0.75, 2);
          }
          const positions = plainWorldTriangles(mesh);
          for (let triangle = 0; triangle < positions.length / 9; triangle += 1) {
            const face = planarFaceTriangles(positions, triangle);
            const regions = [[triangle], [triangle, (triangle * 7 + 3) % (positions.length / 9)], ...(face ? [face.triangles] : [])];
            for (const region of regions) {
              const expected = plainFacet(positions, region);
              expect(facetOfCurvedSurface(positions, region), `${name} ${triangle}`).toBe(expected);
              if (expected) curved += 1;
              else flat += 1;
            }
          }
        }
      }
    }
    expect(curved).toBeGreaterThan(500);
    expect(flat).toBeGreaterThan(500);
  });

  it("keeps the odd cases: no patch, corners that are no number, a patch beyond the mesh, -0, coordinates far out", () => {
    const strip = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0.1, 0, 1, 0, 5, 5, 5, 6, 5, 5, 5, 6, 5];
    expect(facetOfCurvedSurface(strip, [])).toBe(false);
    expect(facetOfCurvedSurface(strip, [0])).toBe(true);
    expect(facetOfCurvedSurface(strip, [2])).toBe(false);
    expect(facetOfCurvedSurface(strip, [0, 9])).toBe(plainFacet(strip, [0, 9]));
    expect(facetOfCurvedSurface(strip, [-1, 1])).toBe(plainFacet(strip, [-1, 1]));
    const minusZero = strip.map((value) => (value === 0 ? -0 : value));
    expect(facetOfCurvedSurface(minusZero, [0])).toBe(true);
    for (const odd of [NaN, Infinity, -Infinity]) {
      for (let at = 0; at < strip.length; at += 1) {
        const broken = strip.slice();
        broken[at] = odd;
        for (const region of [[0], [1], [2], [0, 1]]) expect(facetOfCurvedSurface(broken, region), `${odd} at ${at}`).toBe(plainFacet(broken, region));
      }
    }
    const far = strip.map((value) => value + 1e13);
    for (const region of [[0], [1], [2]]) expect(facetOfCurvedSurface(far, region)).toBe(plainFacet(far, region));
  });
});

describe("worldTrianglePositions kept for the body under the pointer", () => {
  const cube = () => new THREE.Mesh(new THREE.BoxGeometry(10, 20, 30, 2, 2, 2)) as Mesh;

  it("hands out the same list while nothing changed, and a list read anew after every change", () => {
    const mesh = cube();
    const parent = new THREE.Group();
    parent.add(mesh);
    const first = worldTrianglePositions(mesh);
    expect(Array.from(first)).toEqual(plainWorldTriangles(mesh));
    expect(worldTrianglePositions(mesh)).toBe(first);

    const changes: Array<[string, () => void]> = [
      ["moved", () => { mesh.position.x += 1; }],
      ["turned", () => { mesh.rotation.y += 0.1; }],
      ["parent moved", () => { parent.position.z -= 4; parent.updateMatrixWorld(true); }],
      ["corners changed and marked", () => {
        const position = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
        position.setX(0, position.getX(0) + 1);
        position.needsUpdate = true;
      }],
      ["a corner changed without a mark, where a probe reads", () => {
        const position = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
        position.setY(mesh.geometry.getIndex()!.getX(0), 99);
      }],
      ["position attribute swapped", () => { mesh.geometry.setAttribute("position", (mesh.geometry.getAttribute("position") as THREE.BufferAttribute).clone()); }],
      ["index swapped", () => { mesh.geometry.setIndex(Array.from(mesh.geometry.getIndex()!.array).reverse()); }],
      ["index changed and marked", () => {
        const index = mesh.geometry.getIndex()!;
        index.setX(0, index.getX(5));
        index.needsUpdate = true;
      }],
      ["picking tree built, which sorts the index in place", () => { computeBoundsTree.call(mesh.geometry, { targetLeafSize: 1 }); }],
      ["geometry swapped", () => { mesh.geometry = new THREE.SphereGeometry(5, 8, 4); }],
      ["no index any more", () => { mesh.geometry = mesh.geometry.toNonIndexed(); }],
    ];
    let before = worldTrianglePositions(mesh);
    for (const [label, change] of changes) {
      const copy = Array.from(before);
      change();
      const after = worldTrianglePositions(mesh);
      expect(after, label).not.toBe(before);
      expect(Array.from(after), label).toEqual(plainWorldTriangles(mesh));
      // The list handed out earlier is left as it was.
      expect(Array.from(before), label).toEqual(copy);
      expect(worldTrianglePositions(mesh), label).toBe(after);
      before = after;
    }
  });

  it("keeps one body at a time, and tells two bodies of one geometry apart", () => {
    const a = cube();
    const b = cube();
    const listA = worldTrianglePositions(a);
    const listB = worldTrianglePositions(b);
    expect(worldTrianglePositions(b)).toBe(listB);
    const againA = worldTrianglePositions(a);
    expect(againA).not.toBe(listA);
    expect(Array.from(againA)).toEqual(Array.from(listA));

    const twin = new THREE.Mesh(a.geometry) as Mesh;
    twin.position.set(5, 0, 0);
    expect(Array.from(worldTrianglePositions(twin))).toEqual(plainWorldTriangles(twin));
    expect(Array.from(worldTrianglePositions(a))).toEqual(plainWorldTriangles(a));
  });
});

describe("the protractor's flat face under the pointer", () => {
  it("searches once per triangle of a list, and anew for another list", () => {
    const positions = Float64Array.from(plainWorldTriangles(new THREE.Mesh(new THREE.BoxGeometry(10, 20, 30)) as Mesh));
    const asked: number[] = [];
    const search = (_positions: ArrayLike<number>, triangle: number) => {
      asked.push(triangle);
      return triangle % 2 === 0;
    };
    expect(inFlatFaceKept(positions, 4, search)).toBe(true);
    expect(inFlatFaceKept(positions, 4, search)).toBe(true);
    expect(inFlatFaceKept(positions, 5, search)).toBe(false);
    expect(inFlatFaceKept(positions, 5, search)).toBe(false);
    expect(inFlatFaceKept(positions, 4, search)).toBe(true);
    expect(asked).toEqual([4, 5]);
    // The same numbers in another list (a body that moved and came back, a changed geometry): searched again.
    expect(inFlatFaceKept(positions.slice(), 4, search)).toBe(true);
    expect(asked).toEqual([4, 5, 4]);
    // A triangle the list does not have is never kept.
    inFlatFaceKept(positions, 12, search);
    inFlatFaceKept(positions, 12, search);
    inFlatFaceKept(positions, -1, search);
    expect(asked).toEqual([4, 5, 4, 12, 12, -1]);
  });

  it("finds flat faces and facets of round ones as a search from scratch does, move after move and after the bodies changed", () => {
    for (const tree of [false, true]) {
      const meshes = bodies.map(([, make], at) => {
        const mesh = new THREE.Mesh(make(), new THREE.MeshBasicMaterial());
        mesh.position.set((at % 3) * 45 - 45, 0, Math.floor(at / 3) * 45 - 20);
        mesh.rotation.set(at * 0.2, at * 0.5, 0);
        if (tree) {
          computeBoundsTree.call(mesh.geometry, { targetLeafSize: 4 });
          mesh.raycast = acceleratedRaycast;
        }
        return mesh;
      });
      const state = stateWith(meshes);
      let flat = 0;
      let curved = 0;
      const sweep = (label: string) => {
        for (let move = 0; move < 150; move += 1) {
          const x = 400 + Math.sin(move * 0.11) * 330 + (move % 3);
          const y = 300 + Math.cos(move * 0.07) * 200 + (move % 2);
          const hit = hitAt(state, x, y);
          const pick = pickProtractorFace(state, x, y);
          const centre = pickFaceCentre(state, x, y);
          if (!hit) {
            expect(pick, label).toBeNull();
            expect(centre, label).toBeNull();
            continue;
          }
          const positions = plainWorldTriangles(hit.object as Mesh);
          const face = planarFaceTriangles(positions, hit.faceIndex!);
          const isFlat = Boolean(face) && !plainFacet(positions, face!.triangles);
          if (!isFlat) {
            expect(pick, label).toBe("curved");
            curved += 1;
          } else {
            expect(pick, label).not.toBe("curved");
            const found = pick as Exclude<typeof pick, "curved" | null>;
            expect(found.shapeId, label).toBe(hit.object.userData.shapeId);
            expect(found.point.toArray(), label).toEqual(hit.point.toArray());
            flat += 1;
          }
          const lone = face && face.triangles.length < 2 && plainFacet(positions, face.triangles);
          expect(centre, label).toEqual(!face || lone ? null : planarFaceCentroid(positions, hit.faceIndex!));
        }
      };
      sweep("start");
      meshes[0].position.x += 6;
      meshes[1].rotation.z += 0.5;
      meshes[4].scale.set(1, 0.4, 1.3);
      state.shapeLayer.updateMatrixWorld(true);
      sweep("moved");
      if (!tree) {
        meshes[2].geometry = new THREE.SphereGeometry(14, 12, 6);
        const position = meshes[0].geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let at = 0; at < position.count; at += 1) position.setY(at, position.getY(at) * 0.5);
        position.needsUpdate = true;
        meshes[0].geometry.computeBoundingBox();
        meshes[0].geometry.computeBoundingSphere();
        sweep("changed");
      }
      expect(flat).toBeGreaterThan(20);
      expect(curved).toBeGreaterThan(20);
    }
  });
});
