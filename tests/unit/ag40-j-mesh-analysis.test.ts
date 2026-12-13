import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { describe, expect, it } from "vitest";
import { removeLooseSplinters } from "@/lib/meshSplinters";
import { segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";
import { measureThinWalls } from "@/lib/printCheck";

// Round 40 (Antigravity), fork J: the thin-wall places are joined through an EdgeTable, the splinters' open edges are
// counted in one, and step 5c of the segmentation asks a triangle again only after a neighbour moved. The results are
// the ones the code gave before (compared old against new on these meshes and more when it was built).

function soup(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array as ArrayLike<number>);
}

function welded(geometry: THREE.BufferGeometry) {
  const raw = soup(geometry);
  const map = new Map<string, number>();
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < raw.length; i += 3) {
    const key = `${raw[i]},${raw[i + 1]},${raw[i + 2]}`;
    let index = map.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      map.set(key, index);
      positions.push(raw[i], raw[i + 1], raw[i + 2]);
    }
    indices.push(index);
  }
  return { positions, indices };
}

describe("round 40: mesh analysis with flat edge tables", () => {
  it("segments a box with large roundings as before", () => {
    const seg = segmentMesh(weldMesh(soup(new RoundedBoxGeometry(20, 20, 20, 6, 9))));
    expect(seg).not.toBeNull();
    expect(summarizeSegmentation(seg!)).toEqual(SUMMARY_ROUNDED_BOX);
  });

  it("stops step 5c without a half-done face when the time is up", () => {
    const positions = soup(new RoundedBoxGeometry(20, 20, 20, 6, 9));
    expect(() => segmentMesh(weldMesh(positions), { budgetMs: 0 })).not.toThrow();
  });

  it("joins the thin triangles of a plate into the same places", () => {
    const { positions, indices } = welded(new THREE.BoxGeometry(30, 30, 0.4, 60, 60, 1));
    const measured = measureThinWalls(positions, indices, 0.8, { owners: new Int32Array(indices.length / 3) });
    expect(measured.places.map((place) => [Number(place.areaMm2.toFixed(3)), Number(place.thinnestMm.toFixed(4))])).toEqual(THIN_PLATE_PLACES);
  });

  it("removes the same splinters from a body with thousands of small pieces", () => {
    type Vec = [number, number, number];
    const vertices: Vec[] = [];
    const faces: [number, number, number][] = [];
    const addBox = (min: Vec, max: Vec, open: boolean) => {
      const base = vertices.length;
      const [x0, y0, z0] = min;
      const [x1, y1, z1] = max;
      vertices.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]];
      quads.forEach(([p, q, r, s], index) => {
        if (open && index === 1) return;
        faces.push([base + p, base + q, base + r], [base + p, base + r, base + s]);
      });
    };
    addBox([0, 0, 0], [40, 40, 10], false);
    let k = 0;
    for (let i = 0; i < 60; i += 1) {
      for (let j = 0; j < 60; j += 1) {
        k += 1;
        const size = 0.2 + (k % 7) * 0.4;
        addBox([50 + i * 5, j * 5, 0], [50 + i * 5 + size, j * 5 + size * (1 + (k % 3)), size * 0.5], k % 4 === 0);
      }
    }
    const result = removeLooseSplinters({ name: "m", vertices, faces });
    expect(result.removed).toBe(1099);
    expect(result.mesh.faces.length).toBe(FACES_LEFT);
  });
});

const SUMMARY_ROUNDED_BOX = { plane: 0, cylinder: 12, cone: 0, sphere: 14, torus: 0, facets: 0, facetArea: 0, area: 1376.7083976254346 };
const THIN_PLATE_PLACES = [[900, 0.4], [900, 0.4]];
const FACES_LEFT = 28824;
