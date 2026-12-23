import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { checkClearance, separateParts } from "@/lib/clearanceCheck";
import { disposeManifold, splitShapeByPlane } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { unionSplitManifoldComponents, type ManifoldSolid } from "@/lib/manifoldSplit";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let M: ManifoldToplevel;

beforeAll(async () => {
  M = await manifoldModule();
  M.setup();
  rememberManifoldRuntime(M);
  kernel.runtime = Promise.resolve(M);
});

function pileOf(runtime: ManifoldToplevel, solids: readonly ManifoldSolid[]): ManifoldSolid {
  const vertProperties: number[] = [];
  const triVerts: number[] = [];
  for (const solid of solids) {
    const mesh = solid.getMesh();
    const offset = vertProperties.length / 3;
    for (let v = 0; v < mesh.numVert; v += 1) {
      const base = v * mesh.numProp;
      vertProperties.push(mesh.vertProperties[base], mesh.vertProperties[base + 1], mesh.vertProperties[base + 2]);
    }
    for (const idx of mesh.triVerts) triVerts.push(offset + idx);
    disposeManifold(mesh);
  }
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vertProperties),
    triVerts: new Uint32Array(triVerts),
  });
  try {
    return runtime.Manifold.ofMesh(mesh);
  } finally {
    disposeManifold(mesh);
  }
}

function invertSolid(runtime: ManifoldToplevel, solid: ManifoldSolid): ManifoldSolid {
  const mesh = solid.getMesh();
  const triVerts = Uint32Array.from(mesh.triVerts);
  for (let i = 0; i < triVerts.length; i += 3) {
    const tmp = triVerts[i + 1];
    triVerts[i + 1] = triVerts[i + 2];
    triVerts[i + 2] = tmp;
  }
  const inverted = new runtime.Mesh({ numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts });
  try {
    return runtime.Manifold.ofMesh(inverted);
  } finally {
    disposeManifold(mesh);
    disposeManifold(inverted);
  }
}

function solidToMeshShape(id: string, solid: ManifoldSolid): WorkplaneShape {
  const mesh = solid.getMesh();
  try {
    const positions: number[] = [];
    for (const idx of mesh.triVerts) {
      const base = idx * mesh.numProp;
      positions.push(mesh.vertProperties[base], mesh.vertProperties[base + 1], mesh.vertProperties[base + 2]);
    }
    const box = solid.boundingBox();
    const width = box.max[0] - box.min[0];
    const height = box.max[1] - box.min[1];
    const depth = box.max[2] - box.min[2];
    const cx = (box.min[0] + box.max[0]) / 2;
    const cy = box.min[1];
    const cz = (box.min[2] + box.max[2]) / 2;
    const local = new Array<number>(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      local[i] = positions[i] - cx;
      local[i + 1] = positions[i + 1] - cy;
      local[i + 2] = positions[i + 2] - cz;
    }
    return {
      id,
      name: id,
      kind: "mesh",
      color: "#0098c7",
      x: cx,
      z: cz,
      elevation: cy,
      rotation: 0,
      width,
      depth,
      height,
      size: Math.max(width, depth),
      locked: false,
      hidden: false,
      importedMesh: {
        positions: local,
        baseWidth: width,
        baseDepth: depth,
        baseHeight: height,
        triangleCount: local.length / 9,
        sourceFormat: "stl",
      },
    } as WorkplaneShape;
  } finally {
    disposeManifold(mesh);
  }
}

function disposeAll(items: readonly unknown[]) {
  new Set(items).forEach((item) => disposeManifold(item));
}

describe("Audit gp33-17: unionSplitManifoldComponents with cavities", () => {
  it("keeps a loose body inside a closed cavity (524 instead of 416 mm³) and exposes both parts to clearance check and split", async () => {
    const created: ManifoldSolid[] = [];
    try {
      // Hollow shell: 10x8x10 (800) minus 8x6x8 cavity (-384) = 416 mm³; loose block 6x3x6 (+108) inside -> 524 mm³.
      const outer = M.Manifold.cube([10, 8, 10], true);
      const cavPos = M.Manifold.cube([8, 6, 8], true);
      const cav = invertSolid(M, cavPos);
      const inner = M.Manifold.cube([6, 3, 6], true);
      const combined = pileOf(M, [outer, cav, inner]);
      created.push(outer, cavPos, cav, inner, combined);

      expect(combined.volume()).toBeCloseTo(524, 5);
      const normalized = unionSplitManifoldComponents(M, combined);
      created.push(...normalized.created);
      expect(normalized.solid).not.toBeNull();
      expect(normalized.solid!.volume()).toBeCloseTo(524, 5);

      const parts = separateParts(M, normalized.solid!, created);
      expect(parts).toHaveLength(2);
      const partVolumes = parts.map((p) => p.volume()).sort((a, b) => a - b);
      expect(partVolumes[0]).toBeCloseTo(108, 4);
      expect(partVolumes[1]).toBeCloseTo(416, 4);

      // End-to-end through checkClearance: sees 2 parts and measures the 1 mm side gap (1.5 mm vertical).
      const shape = solidToMeshShape("captive", combined);
      const clearance = await checkClearance([shape], { splitParts: true, threshold: 0.3 });
      expect(clearance.tooFew).toBe(false);
      expect(clearance.parts).toHaveLength(2);
      expect(clearance.fine).toHaveLength(1);
      expect(clearance.fine[0].gapMm).toBeCloseTo(1, 2);

      // End-to-end through splitShapeByPlane: cutting at x = 0 keeps half of both the outer shell and the loose inner body.
      const split = await splitShapeByPlane(shape, { axis: "x", normal: [1, 0, 0], position: 0 });
      expect(split.error).toBeUndefined();
      expect(split.parts).toHaveLength(2);
      for (const half of split.parts!) {
        const pos = half.importedMesh!.positions;
        let signedVol = 0;
        for (let i = 0; i < pos.length; i += 9) {
          const [ax, ay, az, bx, by, bz, cx, cy, cz] = [
            pos[i], pos[i + 1], pos[i + 2], pos[i + 3], pos[i + 4], pos[i + 5], pos[i + 6], pos[i + 7], pos[i + 8],
          ];
          signedVol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
        }
        expect(Math.abs(signedVol)).toBeCloseTo(262, 2);
      }
    } finally {
      disposeAll(created);
    }
  });

  it("handles cavities inside cavities (Matryoshka nesting, nested double cavities, and multiple cavities)", () => {
    const created: ManifoldSolid[] = [];
    try {
      // 3 nested bodies with 2 nested cavities: (20³ - 16³) + (12³ - 8³) + 4³ = 3904 + 1216 + 64 = 5184.
      const outer1 = M.Manifold.cube([20, 20, 20], true);
      const cav1Pos = M.Manifold.cube([16, 16, 16], true);
      const cav1 = invertSolid(M, cav1Pos);
      const outer2 = M.Manifold.cube([12, 12, 12], true);
      const cav2Pos = M.Manifold.cube([8, 8, 8], true);
      const cav2 = invertSolid(M, cav2Pos);
      const core = M.Manifold.cube([4, 4, 4], true);
      const matryoshka = pileOf(M, [outer1, cav1, outer2, cav2, core]);
      created.push(outer1, cav1Pos, cav1, outer2, cav2Pos, cav2, core, matryoshka);

      const res = unionSplitManifoldComponents(M, matryoshka);
      created.push(...res.created);
      expect(res.solid).not.toBeNull();
      expect(res.solid!.volume()).toBeCloseTo(5184, 4);
      const parts = separateParts(M, res.solid!, created);
      expect(parts).toHaveLength(3);
      expect(parts.map((p) => p.volume()).sort((a, b) => a - b)).toEqual([
        expect.closeTo(64, 4),
        expect.closeTo(1216, 4),
        expect.closeTo(3904, 4),
      ]);

      // Direct cavity inside cavity (no positive body between them) + a second external body.
      const side = M.Manifold.cube([10, 10, 10], true).translate([30, 0, 0]);
      const doubleCav = pileOf(M, [outer1, cav1, cav2, side]);
      created.push(side, doubleCav);
      const resDouble = unionSplitManifoldComponents(M, doubleCav);
      created.push(...resDouble.created);
      expect(resDouble.solid).not.toBeNull();
      expect(resDouble.solid!.volume()).toBeCloseTo(3904 + 1000, 4);

      // Two separate cavities inside one body, each with a loose ball inside.
      const big = M.Manifold.cube([40, 20, 20], true);
      const cA = invertSolid(M, M.Manifold.cube([12, 12, 12], true).translate([-10, 0, 0]));
      const cB = invertSolid(M, M.Manifold.cube([12, 12, 12], true).translate([10, 0, 0]));
      const bA = M.Manifold.cube([6, 6, 6], true).translate([-10, 0, 0]);
      const bB = M.Manifold.cube([6, 6, 6], true).translate([10, 0, 0]);
      const twin = pileOf(M, [big, cA, cB, bA, bB]);
      created.push(big, cA, cB, bA, bB, twin);
      const resTwin = unionSplitManifoldComponents(M, twin);
      created.push(...resTwin.created);
      expect(resTwin.solid!.volume()).toBeCloseTo(16000 - 2 * 1728 + 2 * 216, 4);
      expect(separateParts(M, resTwin.solid!, created)).toHaveLength(3);
    } finally {
      disposeAll(created);
    }
  });

  it("handles touching bodies (inner touching cavity wall, two touching inner bodies, and post poking into cavity)", () => {
    const created: ManifoldSolid[] = [];
    try {
      const outer = M.Manifold.cube([20, 20, 20], true);
      const cav = invertSolid(M, M.Manifold.cube([16, 16, 16], true));
      // Inner cube resting directly on cavity floor y = -8 (from y=-8 to y=-4).
      const seated = M.Manifold.cube([4, 4, 4], true).translate([0, -6, 0]);
      const meshSeated = pileOf(M, [outer, cav, seated]);
      created.push(outer, cav, seated, meshSeated);
      const resSeated = unionSplitManifoldComponents(M, meshSeated);
      created.push(...resSeated.created);
      expect(resSeated.solid!.volume()).toBeCloseTo(3904 + 64, 4);
      expect(separateParts(M, resSeated.solid!, created)).toHaveLength(1);

      // Two touching cubes inside cavity (sharing face x = 0).
      const left = M.Manifold.cube([4, 4, 4], true).translate([-2, 0, 0]);
      const right = M.Manifold.cube([4, 4, 4], true).translate([2, 0, 0]);
      const meshTouchInner = pileOf(M, [outer, cav, left, right]);
      created.push(left, right, meshTouchInner);
      const resTouchInner = unionSplitManifoldComponents(M, meshTouchInner);
      created.push(...resTouchInner.created);
      expect(resTouchInner.solid!.volume()).toBeCloseTo(3904 + 128, 4);
      expect(separateParts(M, resTouchInner.solid!, created)).toHaveLength(2);

      // External post poking through the outer wall and 4 mm into the cavity.
      const post = M.Manifold.cube([4, 4, 10], true).translate([0, 0, 9]); // z in [4..14]: 4..8 inside cavity, 8..10 in wall, 10..14 outside
      const meshPost = pileOf(M, [outer, cav, post]);
      created.push(post, meshPost);
      const resPost = unionSplitManifoldComponents(M, meshPost);
      created.push(...resPost.created);
      expect(resPost.solid!.volume()).toBeCloseTo(3904 + 4 * 4 * 8, 4);

      // Spanning cavity across two overlapping positive bodies (not fully inside either one alone).
      const boxL = M.Manifold.cube([20, 20, 20], true).translate([-5, 0, 0]);
      const boxR = M.Manifold.cube([20, 20, 20], true).translate([5, 0, 0]);
      const spanCav = invertSolid(M, M.Manifold.cube([20, 8, 8], true)); // x in [-10..10], spans both boxes
      const meshSpan = pileOf(M, [boxL, boxR, spanCav]);
      created.push(boxL, boxR, spanCav, meshSpan);
      const resSpan = unionSplitManifoldComponents(M, meshSpan);
      created.push(...resSpan.created);
      expect(resSpan.solid!.volume()).toBeCloseTo(12000 - 1280, 4);

      // Single hollow body with two disjoint cavities keeps original solid reference untouched (no retriangulation).
      const host = M.Manifold.cube([40, 20, 20], true);
      const holeL = invertSolid(M, M.Manifold.cube([6, 6, 6], true).translate([-10, 0, 0]));
      const holeR = invertSolid(M, M.Manifold.cube([6, 6, 6], true).translate([10, 0, 0]));
      const singleTwoCavs = pileOf(M, [host, holeL, holeR]);
      created.push(host, holeL, holeR, singleTwoCavs);
      const resSingle2 = unionSplitManifoldComponents(M, singleTwoCavs);
      created.push(...resSingle2.created);
      expect(resSingle2.solid).toBe(singleTwoCavs);
    } finally {
      disposeAll(created);
    }
  });

  it("handles meshes turned inside out and mixed positive/inverted loose shells", () => {
    const created: ManifoldSolid[] = [];
    try {
      // 1. Inverted hollow box with 2 cavities: previously returned null!
      const invOuter = invertSolid(M, M.Manifold.cube([20, 20, 20], true));
      const posCav1 = M.Manifold.cube([4, 4, 4], true).translate([-4, 0, 0]);
      const posCav2 = M.Manifold.cube([4, 4, 4], true).translate([4, 0, 0]);
      const invTwoCavs = pileOf(M, [invOuter, posCav1, posCav2]);
      created.push(invOuter, posCav1, posCav2, invTwoCavs);
      const resInv2 = unionSplitManifoldComponents(M, invTwoCavs);
      created.push(...resInv2.created);
      expect(resInv2.solid).not.toBeNull();
      expect(resInv2.solid!.volume()).toBeCloseTo(-8000 + 128, 4);

      // 2. Inverted Matryoshka: previously returned null!
      const outer1 = M.Manifold.cube([20, 20, 20], true);
      const cav1 = invertSolid(M, M.Manifold.cube([16, 16, 16], true));
      const outer2 = M.Manifold.cube([12, 12, 12], true);
      const cav2 = invertSolid(M, M.Manifold.cube([8, 8, 8], true));
      const core = M.Manifold.cube([4, 4, 4], true);
      const invMatryoshka = invertSolid(M, pileOf(M, [outer1, cav1, outer2, cav2, core]));
      created.push(outer1, cav1, outer2, cav2, core, invMatryoshka);
      const resInvMat = unionSplitManifoldComponents(M, invMatryoshka);
      created.push(...resInvMat.created);
      expect(resInvMat.solid).not.toBeNull();
      expect(resInvMat.solid!.volume()).toBeCloseTo(-5184, 4);
      expect(resInvMat.solid!.decompose()).toHaveLength(5);

      // 3. Two overlapping inverted cubes merge cleanly instead of returning unmerged overlapping shells.
      const invA = invertSolid(M, M.Manifold.cube([20, 20, 20], true).translate([-5, 0, 0]));
      const invB = invertSolid(M, M.Manifold.cube([20, 20, 20], true).translate([5, 0, 0]));
      const invOverlap = pileOf(M, [invA, invB]);
      created.push(invA, invB, invOverlap);
      const resInvOverlap = unionSplitManifoldComponents(M, invOverlap);
      created.push(...resInvOverlap.created);
      expect(resInvOverlap.solid).not.toBeNull();
      expect(resInvOverlap.solid!.volume()).toBeCloseTo(-12000, 4);

      // 4. Two overlapping positive cubes + one loose inverted cube beside them (#1781): merges positive, keeps inverted.
      const posA = M.Manifold.cube([10, 10, 10], true).translate([-15, 0, 0]);
      const posB = M.Manifold.cube([10, 10, 10], true).translate([-10, 0, 0]);
      const looseInv = invertSolid(M, M.Manifold.cube([10, 10, 10], true).translate([20, 0, 0]));
      const mixed = pileOf(M, [posA, posB, looseInv]);
      created.push(posA, posB, looseInv, mixed);
      const resMixed = unionSplitManifoldComponents(M, mixed);
      created.push(...resMixed.created);
      expect(resMixed.solid).not.toBeNull();
      expect(resMixed.solid!.volume()).toBeCloseTo(1500 - 1000, 4);
      const mixedComps = resMixed.solid!.decompose();
      created.push(...mixedComps);
      expect(mixedComps).toHaveLength(2);
    } finally {
      disposeAll(created);
    }
  });

  it("gives bit-identical bodies in the same order for meshes without cavities (including <=10 tris and mirrored)", () => {
    const created: ManifoldSolid[] = [];
    try {
      const tetra = M.Manifold.tetrahedron().scale([10, 10, 10]); // 4 triangles (<= 10 tris)
      const tetra2 = M.Manifold.tetrahedron().scale([10, 10, 10]).translate([25, 0, 0]);
      const tetraOverlap = M.Manifold.tetrahedron().scale([10, 10, 10]).translate([3, 0, 0]);
      const box1 = M.Manifold.cube([10, 10, 10], true);
      const box2 = M.Manifold.cube([10, 10, 10], true).translate([20, 0, 0]);
      const box3 = M.Manifold.cube([6, 8, 12], true).translate([5, 2, 0]);
      const mirrored = M.Manifold.cube([10, 10, 10], true).mirror([1, 0, 0]).translate([-20, 0, 0]);
      const cases = [
        tetra,
        pileOf(M, [tetra, tetra2]),
        pileOf(M, [tetra, tetraOverlap]),
        pileOf(M, [box1, box2]),
        pileOf(M, [box1, box2, box3]),
        pileOf(M, [box1, box3, mirrored]),
        pileOf(M, [box2, box1, tetra, mirrored]),
      ];
      created.push(tetra, tetra2, tetraOverlap, box1, box2, box3, mirrored, ...cases);

      let diffs = 0;
      for (const sample of cases) {
        const res = unionSplitManifoldComponents(M, sample);
        created.push(...res.created);
        // Reference: exact main logic for cavity-free meshes.
        const comps = sample.decompose();
        created.push(...comps);
        const bodies = comps.filter((c) => Math.abs(c.volume()) * 2 > c.surfaceArea() * 1e-3 && c.volume() > 0);
        const expected = bodies.length <= 1 ? sample : M.Manifold.union(bodies);
        if (expected !== sample) created.push(expected);

        const actualMesh = res.solid!.getMesh();
        const expectedMesh = expected.getMesh();
        try {
          if (
            actualMesh.vertProperties.length !== expectedMesh.vertProperties.length ||
            actualMesh.triVerts.length !== expectedMesh.triVerts.length
          ) {
            diffs += 1;
          } else {
            for (let i = 0; i < actualMesh.vertProperties.length; i += 1) {
              if (!Object.is(actualMesh.vertProperties[i], expectedMesh.vertProperties[i])) { diffs += 1; break; }
            }
            for (let i = 0; i < actualMesh.triVerts.length; i += 1) {
              if (actualMesh.triVerts[i] !== expectedMesh.triVerts[i]) { diffs += 1; break; }
            }
          }
        } finally {
          disposeManifold(actualMesh);
          disposeManifold(expectedMesh);
        }
      }
      expect(diffs).toBe(0);
    } finally {
      disposeAll(created);
    }
  });
});
