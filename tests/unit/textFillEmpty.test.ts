import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, exportSolidVolume, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { flushLayerSolid } from "@/lib/flushLayers";
import { forgetManifoldRuntime, freeManifold, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { withTagCableChannel } from "@/lib/tagCable";
import { textDisplayGeometry } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({
  width,
  align,
  join: "miter",
  cap: "flat",
});

function makeText(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "text-1",
    name: "Text",
    kind: "text",
    color: "#d97813",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 22,
    height: 4,
    size: 40,
    rotation: 0,
    text: "Ag",
    ...overrides,
  };
}

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 50,
    depth: 30,
    height: 10,
    size: 50,
    rotation: 0,
    ...overrides,
  };
}

describe("empty text fill, flush pocket, and cable channel (Discussion #3097)", () => {
  it("Finding 1: too-large Narrower is empty in display, mesh, booleans, volume, and STL/3MF export", async () => {
    const emptyNarrower = makeText({ textStroke: stroke("shrink", 5) });
    const display = textDisplayGeometry(emptyNarrower);
    expect(display.userData.emptyFill).toBe(true);
    display.dispose();

    const mesh = meshForShape(emptyNarrower);
    expect(mesh.faces).toHaveLength(0);

    // As a hole on a 50x30x10 box: must not punch a 0.001 mm pinhole.
    const box = makeBox();
    const emptyHole = makeText({ id: "hole-1", hole: true, height: 12, elevation: -1, textStroke: stroke("shrink", 5) });
    const loose = await exportBodiesWithLooseHoles([box, emptyHole]);
    expect(loose.meshes).toHaveLength(1);
    expect(loose.meshes[0].faces).toHaveLength(12);
    expect(loose.cut[0]).toBe(false);

    const groupedWithHole = await buildGroupedShapeFromSelection([box, emptyHole], 100_000);
    expect(groupedWithHole.group).not.toBeNull();
    expect(groupedWithHole.consumed).toBe(false);
    expect(meshForShape(groupedWithHole.group!).faces).toHaveLength(12);

    // As a solid: not counted in export volume, not exported in STL/3MF, not grouped as a remnant.
    const volOnly = await exportSolidVolume([emptyNarrower]);
    expect(volOnly.solids).toBe(0);
    expect(volOnly.bodies).toBe(0);
    expect(volOnly.volumeMm3).toBe(0);

    const volWithBox = await exportSolidVolume([box, emptyNarrower]);
    expect(volWithBox.solids).toBe(1);
    expect(volWithBox.bodies).toBe(1);
    expect(volWithBox.volumeMm3).toBeCloseTo(50 * 30 * 10, 1);

    const stl = await meshExportFile([box, emptyNarrower], "stl", "Test");
    expect(stl.bodies).toBe(1);
    expect(stl.triangles).toBe(12);

    const threemf = await meshExportFile([box, emptyNarrower], "3mf", "Test");
    expect(threemf.bodies).toBe(1);
    expect(threemf.triangles).toBe(12);

    await expect(meshExportFile([emptyNarrower], "stl", "Empty")).rejects.toThrow();

    // Empty solid cut by a box hole must not produce a 0.001 mm remnant group.
    const boxHole = makeBox({ id: "box-hole", hole: true });
    const groupedEmpty = await buildGroupedShapeFromSelection([emptyNarrower, boxHole], 100_000);
    expect(groupedEmpty.group).toBeNull();
  });

  it("Finding 2: full-depth flush pocket that consumes the whole Narrower layer is empty, not uncut", () => {
    const flushed = makeText({
      height: 2,
      textStroke: stroke("shrink", 0.5),
      textFlush: { depth: 2, height: 2, pocket: { grow: 0 } },
    });
    const display = textDisplayGeometry(flushed);
    expect(display.userData.emptyFill).toBe(true);
    display.dispose();
    expect(meshForShape(flushed).faces).toHaveLength(0);
  });

  it("Finding 3: cable channel that consumes the whole text is empty on NoError, but stays uncut on kernel error", () => {
    const thin = makeText({
      text: "-",
      width: 20,
      depth: 2,
      height: 3,
      size: 20,
      textStroke: stroke("shrink", 0.2),
      textCable: { diameter: 6, grip: 1.5, play: 0.2 },
    });
    const display = textDisplayGeometry(thin);
    expect(display.userData.emptyFill).toBe(true);
    display.dispose();
    expect(meshForShape(thin).faces).toHaveLength(0);

    // Kernel error (status !== "NoError") must never look like empty.
    const raw = new THREE.BoxGeometry(10, 3, 2);
    const fakeRuntime = {
      Mesh: class {
        merge() {}
      },
      Manifold: class {
        status() {
          return "NoError";
        }
        subtract() {
          return {
            status: () => "NotManifold",
            numTri: () => 0,
            delete() {},
          };
        }
        delete() {}
      },
      CrossSection: class {
        extrude() {
          return {
            rotate: () => ({
              translate: () => ({ delete() {} }),
              delete() {},
            }),
            delete() {},
          };
        }
        delete() {}
      },
    } as unknown as ManifoldToplevel;
    const onError = withTagCableChannel(fakeRuntime, thin, raw);
    expect(onError).toBe(raw);
    expect(onError.userData.emptyFill).toBeUndefined();
    raw.dispose();
  });

  it("keeps normal text and valid Narrower unchanged", async () => {
    const normal = makeText();
    const validNarrower = makeText({ id: "narrow-ok", textStroke: stroke("shrink", 0.2) });

    const normalDisplay = textDisplayGeometry(normal);
    const narrowerDisplay = textDisplayGeometry(validNarrower);
    expect(normalDisplay.userData.emptyFill).toBeUndefined();
    expect(narrowerDisplay.userData.emptyFill).toBeUndefined();
    normalDisplay.dispose();
    narrowerDisplay.dispose();

    const normalMesh = meshForShape(normal);
    const narrowerMesh = meshForShape(validNarrower);
    expect(normalMesh.faces.length).toBeGreaterThan(20);
    expect(narrowerMesh.faces.length).toBeGreaterThan(20);

    const volNormal = await exportSolidVolume([normal]);
    const volNarrower = await exportSolidVolume([validNarrower]);
    expect(volNormal.bodies).toBe(1);
    expect(volNarrower.bodies).toBe(1);
    expect(volNarrower.volumeMm3).toBeGreaterThan(0);
    expect(volNarrower.volumeMm3).toBeLessThan(volNormal.volumeMm3);

    // Valid Narrower as a hole still cuts into a box.
    const box = makeBox();
    const validHole = makeText({ id: "valid-hole", hole: true, height: 12, elevation: -1, textStroke: stroke("shrink", 0.2) });
    const cut = await exportBodiesWithLooseHoles([box, validHole]);
    expect(cut.cut[0]).toBe(true);
    expect(cut.meshes[0].faces.length).toBeGreaterThan(12);
  });

  it("does not report empty fill before the Manifold runtime is loaded", async () => {
    const { textFillIsEmpty } = await import("@/lib/textFill");
    const emptyNarrower = makeText({ id: "unloaded-test", textStroke: stroke("shrink", 5) });
    const validNarrower = makeText({ id: "valid-test", textStroke: stroke("shrink", 0.2) });
    const plain = makeText({ id: "plain-test" });

    expect(textFillIsEmpty(plain)).toBe(false);
    expect(textFillIsEmpty(validNarrower)).toBe(false);
    expect(textFillIsEmpty(emptyNarrower)).toBe(true);

    const unloaded = makeText({ id: "unloaded-check", textStroke: stroke("shrink", 5) });
    forgetManifoldRuntime();
    try {
      expect(textFillIsEmpty(unloaded)).toBeNull();
    } finally {
      rememberManifoldRuntime(runtime);
    }
  });

  it("Round 2 Finding 1: flush pocket with non-NoError status or caught error falls back to uncut layer instead of empty", () => {
    const fakeNonManifold = {
      status: () => "NotManifold",
      isEmpty: () => false,
      numTri: () => 0,
      delete() {},
    };
    const fakeCrossSection = {
      subtract: () => ({
        simplify: () => ({
          isEmpty: () => false,
          area: () => 10,
          extrude: () => fakeNonManifold,
          delete() {},
        }),
        delete() {},
      }),
      extrude: () => ({
        subtract: () => fakeNonManifold,
        translate: () => ({ delete() {} }),
        delete() {},
      }),
      delete() {},
    };
    expect(() =>
      flushLayerSolid(
        runtime,
        fakeCrossSection as unknown as Parameters<typeof flushLayerSolid>[1],
        fakeCrossSection as unknown as Parameters<typeof flushLayerSolid>[2],
        2,
        1,
      ),
    ).toThrow();

    // Via textDisplayGeometry: when the flush solid reports status !== "NoError", the layer must stay uncut (not emptyFill).
    const flushed = makeText({
      id: "flush-error-test",
      height: 2,
      textStroke: stroke("grow", 1),
      textFlush: { depth: 1, height: 2, pocket: { grow: 0 } },
    });
    const RealCrossSection = runtime.CrossSection;
    const origExtrude = RealCrossSection.prototype.extrude;
    RealCrossSection.prototype.extrude = function () {
      return {
        status: () => "NotManifold",
        isEmpty: () => false,
        numTri: () => 0,
        subtract: () => fakeNonManifold,
        translate: () => ({ delete() {} }),
        delete() {},
      } as unknown as ReturnType<typeof origExtrude>;
    };
    try {
      const display = textDisplayGeometry(flushed);
      expect(display.userData.emptyFill).toBeUndefined();
      expect(display.getAttribute("position").count).toBeGreaterThan(0);
      display.dispose();
    } finally {
      RealCrossSection.prototype.extrude = origExtrude;
    }
  });

  it("Round 2 Finding 2: grouping a 20x20x10 box with an empty text hole behaves like a non-touching hole", async () => {
    const box20 = makeBox({ id: "box-20", width: 20, depth: 20, height: 10, size: 20 });
    const emptyHole = makeText({ id: "empty-hole-20", hole: true, height: 12, elevation: -1, textStroke: stroke("shrink", 5) });
    const farHole = makeBox({ id: "far-hole-20", hole: true, x: 100, z: 0, width: 10, depth: 10, height: 12, size: 10, elevation: -1 });

    const withFar = await buildGroupedShapeFromSelection([box20, farHole], 100_000);
    const withEmpty = await buildGroupedShapeFromSelection([box20, emptyHole], 100_000);

    expect(withFar.group).not.toBeNull();
    expect(withEmpty.group).not.toBeNull();
    expect(withEmpty.consumed).toBe(false);
    expect(meshForShape(withEmpty.group!).faces).toHaveLength(12);
    expect(withEmpty.group!.groupedShapes).toHaveLength(2);
  });

  it("Round 2 Finding 3: targetsToManifoldSolid skips empty solids in both direct and needsExpand paths, while rejecting broken meshes", () => {
    const box20 = makeBox({ id: "target-box", width: 20, depth: 20, height: 10, size: 20 });
    const emptySolid = makeText({ id: "target-empty", textStroke: stroke("shrink", 5) });

    // Direct path (!needsExpand): box + empty text solid succeeds with box volume.
    const created1: ReturnType<typeof runtime.Manifold.cube>[] = [];
    try {
      const direct = targetsToManifoldSolid(runtime, [box20, emptySolid], created1);
      expect(direct).not.toBeNull();
      expect(direct!.status()).toBe("NoError");
      expect(direct!.volume()).toBeCloseTo(20 * 20 * 10, 1);
    } finally {
      new Set(created1).forEach(freeManifold);
    }

    // Direct path: only empty solid returns null.
    const created2: ReturnType<typeof runtime.Manifold.cube>[] = [];
    try {
      expect(targetsToManifoldSolid(runtime, [emptySolid], created2)).toBeNull();
    } finally {
      new Set(created2).forEach(freeManifold);
    }

    // needsExpand path: bore-as-hole tube + empty text solid succeeds.
    const tube: WorkplaneShape = {
      id: "target-tube",
      name: "Tube",
      kind: "tube",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 10,
      size: 20,
      rotation: 0,
      wallThickness: 3,
      tubeBoreHole: true,
    };
    const created3: ReturnType<typeof runtime.Manifold.cube>[] = [];
    try {
      const expandedTube = targetsToManifoldSolid(runtime, [tube, emptySolid], created3);
      expect(expandedTube).not.toBeNull();
      expect(expandedTube!.status()).toBe("NoError");
      expect(expandedTube!.numTri()).toBeGreaterThan(0);
    } finally {
      new Set(created3).forEach(freeManifold);
    }

    // needsExpand path: bundle with hole + empty text solid (and empty hole) succeeds.
    const bundleHole = makeBox({ id: "bundle-hole", hole: true, x: 5, width: 4, depth: 4, height: 12, size: 4, elevation: -1 });
    const bundle: WorkplaneShape = {
      id: "target-bundle",
      name: "Bundle",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 10,
      size: 20,
      rotation: 0,
      groupOperation: "bundle",
      groupedShapes: [box20, bundleHole],
    };
    const created4: ReturnType<typeof runtime.Manifold.cube>[] = [];
    try {
      const expandedBundle = targetsToManifoldSolid(runtime, [bundle, emptySolid], created4);
      expect(expandedBundle).not.toBeNull();
      expect(expandedBundle!.status()).toBe("NoError");
      expect(expandedBundle!.numTri()).toBeGreaterThan(0);
    } finally {
      new Set(created4).forEach(freeManifold);
    }

    // Broken (open/non-manifold) mesh must still return null.
    const brokenMesh: WorkplaneShape = {
      id: "target-broken",
      name: "Broken",
      kind: "mesh",
      color: "#ef4444",
      x: 0,
      z: 0,
      elevation: 0,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      rotation: 0,
      importedMesh: {
        positions: [0, 0, 0, 10, 0, 0, 0, 10, 0],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: 1,
        sourceFormat: "stl",
      },
    };
    // Broken (open/non-manifold) mesh must never be skipped: either throws ManifoldError or returns null.
    const created5: ReturnType<typeof runtime.Manifold.cube>[] = [];
    try {
      expect(() => targetsToManifoldSolid(runtime, [box20, brokenMesh], created5)).toThrow();
      expect(() => targetsToManifoldSolid(runtime, [tube, brokenMesh], created5)).toThrow();
    } finally {
      new Set(created5).forEach(freeManifold);
    }
  });
});
