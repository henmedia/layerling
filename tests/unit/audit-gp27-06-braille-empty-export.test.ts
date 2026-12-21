import { strFromU8, unzipSync } from "fflate";
import manifoldModule from "manifold-3d";
import { describe, expect, it, vi } from "vitest";
import { brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleTriangles, createBrailleGeometry } from "@/lib/brailleGeometry";
import { exportBodiesWithLooseHoles, exportSolidVolume } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { stepSourceForShape } from "@/lib/stepExport";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry } from "@/lib/textGeometry";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp27-06: Plateless Braille (braillePlate: false) with 0 dots ("", "   ", "\n\n", "äöü€")
 * fell back in directBrailleTriangles to a solid 12-triangle placeholder box that exported to STL/3MF/OBJ,
 * contributed phantom volume, and cut a rectangular cavity when used as a hole.
 * Empty straight text produces an empty 0-vertex geometry and is refused on lone export (STL/3MF/OBJ/STEP)
 * while contributing 0 triangles alongside other bodies; plateless 0-dot Braille now matches empty text.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

function makeEmptyText(): WorkplaneShape {
  return sceneShape({
    id: "empty-text",
    name: "EmptyText",
    kind: "text",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 10,
    height: 5,
    text: "",
    font: "Sans",
  });
}

function makeHostBox(): WorkplaneShape {
  return sceneShape({
    id: "host-box",
    name: "Box",
    kind: "box",
    color: "#ef4444",
    x: 30,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 10,
  });
}

async function assertMatchesEmptyText(brailleText: string) {
  await loadTextFonts();
  const emptyText = makeEmptyText();
  const emptyBraille = makeBraille({ brailleText, braillePlate: false }, { id: "empty-braille", name: "EmptyBraille" });
  const box = makeHostBox();

  // Direct geometry: 0 vertices and non-NaN empty bounding box, matching empty text.
  const textGeom = createTextGeometry(emptyText);
  const brailleGeom = createBrailleGeometry(emptyBraille);
  try {
    expect(brailleTriangles(emptyBraille).length).toBe(0);
    expect(brailleGeom.getAttribute("position").count).toBe(textGeom.getAttribute("position").count);
    expect(brailleGeom.getAttribute("position").count).toBe(0);
    brailleGeom.computeBoundingBox();
    expect(brailleGeom.boundingBox?.isEmpty()).toBe(true);
    expect(Number.isNaN(brailleGeom.boundingBox?.min.x ?? 0)).toBe(false);
  } finally {
    textGeom.dispose();
    brailleGeom.dispose();
  }

  // Viewport object builds cleanly without NaN or throwing.
  const obj = createShapeObject(emptyBraille, true);
  expect(obj.children.length).toBeGreaterThan(0);

  // meshForShape and STEP source match empty text.
  const brailleMesh = meshForShape(emptyBraille);
  const textMesh = meshForShape(emptyText);
  expect(brailleMesh.vertices).toEqual(textMesh.vertices);
  expect(brailleMesh.faces).toEqual(textMesh.faces);
  expect(stepSourceForShape(emptyBraille)).toBe(stepSourceForShape(emptyText));
  expect(stepSourceForShape(emptyBraille)).toBe("unsupported");

  // Lone STL / 3MF / OBJ exports are refused with the exact same error as empty text.
  await expect(meshExportFile([emptyBraille], "stl", "t")).rejects.toThrow(/STL export needs at least one body with triangles/);
  await expect(meshExportFile([emptyBraille], "3mf", "t")).rejects.toThrow(/3MF export needs at least one body with triangles/);
  await expect(meshExportFile([emptyBraille], "obj", "t")).rejects.toThrow(/OBJ export needs at least one body with triangles/);
  await expect(meshExportFile([emptyText], "stl", "t")).rejects.toThrow(/STL export needs at least one body with triangles/);

  // Alongside a real solid, zero placeholder triangles are written in STL, 3MF and OBJ.
  const stl = await meshExportFile([box, emptyBraille], "stl", "t");
  expect(stl.triangles).toBe(12);
  expect(stl.bytes.length).toBe(84 + 12 * 50);

  const mf = await meshExportFile([box, emptyBraille], "3mf", "t");
  expect(mf.triangles).toBe(12);
  const modelXml = strFromU8(unzipSync(mf.bytes)["3D/3dmodel.model"]);
  expect(modelXml.match(/<object /g)?.length).toBe(1);

  const objExport = await meshExportFile([box, emptyBraille], "obj", "t");
  expect(objExport.triangles).toBe(12);

  // Volume estimate reports 0 mm³ (not a 13 mm³ or 52 mm³ placeholder box).
  const vol = await exportSolidVolume([emptyBraille]);
  expect(vol.volumeMm3).toBe(0);
}

describe("Audit gp27-06: plateless zero-dot Braille exports nothing (matching empty text)", () => {
  it.each(["", "   ", "\n\n", "äöü€"])(
    "matches empty text without Manifold for plateless %j",
    async (brailleText) => {
      await assertMatchesEmptyText(brailleText);
    },
  );

  it("matches empty text with Manifold loaded and does not cut host solids when set as a hole", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    kernel.runtime = Promise.resolve(runtime);

    for (const brailleText of ["", "   ", "äöü€"]) {
      await assertMatchesEmptyText(brailleText);
    }

    // As a loose hole overlapping a box, empty plateless Braille must cut nothing (box keeps 1000 mm³).
    const box = sceneShape({ id: "b1", name: "Box", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const emptyHole = makeBraille({ brailleText: "", braillePlate: false }, { id: "h1", hole: true, x: 0, z: 0, elevation: 0 });
    const cut = await exportBodiesWithLooseHoles([box, emptyHole]);
    expect(cut.meshes).toHaveLength(1);
    expect(cut.cut).toEqual([false]);
    expect((await exportSolidVolume([box, emptyHole])).volumeMm3).toBeCloseTo(1000, 2);
  });

  it("keeps plated empty Braille and non-empty Braille (with and without plate) intact", async () => {
    // Plated empty Braille still builds its 2.0 mm backing plate (12 triangles, 250 mm³).
    const emptyPlate = makeBraille({ brailleText: "", braillePlate: true, braillePlateThickness: 2.0 });
    const plateStl = await meshExportFile([emptyPlate], "stl", "t");
    expect(plateStl.triangles).toBe(12);
    expect((await exportSolidVolume([emptyPlate])).volumeMm3).toBeCloseTo(emptyPlate.width * emptyPlate.depth * 2.0, 2);

    // Non-empty plateless Braille ("a") still builds its spherical-cap dome.
    const dotA = makeBraille({ brailleText: "a", braillePlate: false });
    const dotStl = await meshExportFile([dotA], "stl", "t");
    expect(dotStl.triangles).toBeGreaterThan(0);
    expect((await exportSolidVolume([dotA])).volumeMm3).toBeGreaterThan(0.4);
  });
});
