import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, exportSolidVolume } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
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
    if (groupedWithHole.group) {
      expect(meshForShape(groupedWithHole.group).faces).toHaveLength(12);
    }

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
});
