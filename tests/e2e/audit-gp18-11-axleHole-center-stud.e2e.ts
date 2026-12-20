import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { brickBodyHeight, brickMeasures, brickSettings, type BrickFields, type BrickScale } from "@/lib/brick";
import { brickManifold } from "@/lib/brickGeometry";
import { brickSolid } from "@/lib/brickSolid";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let cad: OcctKernel;
let rt: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  rt = await manifoldModule();
  rt.setup();
  rememberManifoldRuntime(rt);
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

describe("audit gp18-11: brickV2 axleHole cuts through centre stud", () => {
  for (const scale of ["normal", "large", "mini"] as BrickScale[]) {
    it(`cuts the central cross hole through the centre stud at ${scale} scale in mesh and exact`, () => {
      const fields: BrickFields = {
        brickType: "axleHole",
        brickLength: 2,
        brickWidth: 2,
        brickPlates: 1,
        brickStuds: "center",
        brickScale: scale,
        brickPlay: 0,
        brickHollow: true,
        brickV2: true,
      };
      const settings = brickSettings(fields);
      const m = brickMeasures(settings);
      const height = brickBodyHeight(settings);

      // Mesh: 1 solid, open at (0, 0) through stud height.
      const mesh = brickManifold(rt, fields);
      const meshShells = mesh.decompose();
      expect(meshShells.length, `${scale} mesh shells`).toBe(1);
      meshShells.forEach((s) => s.delete());

      const probeMesh = rt.Manifold.cylinder(m.studHeight * 0.6, m.crossArm * 0.3, m.crossArm * 0.3, 16)
        .translate([0, 0, height + m.studHeight * 0.2]);
      const overlapMesh = mesh.intersect(probeMesh);
      const overlapMeshVol = overlapMesh.volume();
      overlapMesh.delete();
      probeMesh.delete();
      expect(overlapMeshVol, `${scale} mesh centre stud should be cut open`).toBeLessThan(1e-4);

      const meshVol = mesh.volume();
      const meshBox = mesh.boundingBox();
      mesh.delete();

      // Exact: 1 solid, open at (0, 0) through stud height, agrees with mesh in volume & bbox.
      const mark = cad.checkpoint();
      try {
        const solid = brickSolid(cad, fields);
        const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
        expect(solids.length, `${scale} exact solids`).toBe(1);

        // brickSolid is y-up (bottom at y=0), so stud spans y in [height, height + m.studHeight].
        const probeExact = cad.translate(
          cad.transform(cad.makeCylinder(m.crossArm * 0.3, m.studHeight * 0.6), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]),
          0,
          height + m.studHeight * 0.2,
          0,
        );
        const overlapExact = cad.common(solid, probeExact);
        const overlapExactVol = cad.getVolume(overlapExact);
        expect(overlapExactVol, `${scale} exact centre stud should be cut open`).toBeLessThan(1e-4);

        const exactVol = cad.getVolume(solid);
        const exactBox = cad.getBoundingBox(solid, { precise: true });
        expect(Math.abs(exactVol - meshVol) / meshVol, `${scale} vol exact=${exactVol} mesh=${meshVol}`).toBeLessThan(0.015);
        expect(Math.abs((exactBox.xmax - exactBox.xmin) - (meshBox.max[0] - meshBox.min[0]))).toBeLessThan(0.05);
        expect(Math.abs((exactBox.ymax - exactBox.ymin) - (meshBox.max[2] - meshBox.min[2]))).toBeLessThan(0.05);
        expect(Math.abs((exactBox.zmax - exactBox.zmin) - (meshBox.max[1] - meshBox.min[1]))).toBeLessThan(0.05);
      } finally {
        cad.releaseSince(mark);
      }
    });
  }

  it("keeps mini play=0.41 (2a500297d) as one solid and leaves legacy axleHole without brickV2 unchanged", () => {
    const miniEdge: BrickFields = {
      brickType: "axleHole",
      brickLength: 2,
      brickWidth: 2,
      brickPlates: 1,
      brickStuds: "center",
      brickHollow: false,
      brickScale: "mini",
      brickPlay: 0.41,
      brickV2: true,
    };
    const mesh = brickManifold(rt, miniEdge);
    const shells = mesh.decompose();
    expect(shells.length).toBe(1);
    shells.forEach((s) => s.delete());
    mesh.delete();

    const mark = cad.checkpoint();
    try {
      const solid = brickSolid(cad, miniEdge);
      const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
      expect(solids.length).toBe(1);
    } finally {
      cad.releaseSince(mark);
    }

    // Legacy without brickV2 keeps the plugged centre stud.
    const legacyFields: BrickFields = {
      brickType: "axleHole",
      brickLength: 2,
      brickWidth: 2,
      brickPlates: 1,
      brickStuds: "center",
      brickScale: "normal",
    };
    const m = brickMeasures(brickSettings(legacyFields));
    const height = brickBodyHeight(brickSettings(legacyFields));
    const legacyMesh = brickManifold(rt, legacyFields);
    const probe = rt.Manifold.cylinder(m.studHeight * 0.6, m.crossArm * 0.3, m.crossArm * 0.3, 16)
      .translate([0, 0, height + m.studHeight * 0.2]);
    const overlap = legacyMesh.intersect(probe);
    expect(overlap.volume()).toBeGreaterThan(0.5);
    overlap.delete();
    probe.delete();
    legacyMesh.delete();
  });
});
