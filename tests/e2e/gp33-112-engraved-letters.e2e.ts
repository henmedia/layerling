import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { exportMeshesToStl } from "@/lib/stlExport";
import { importedShapeFromStl } from "@/lib/stlImport";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A plate with one letter cut into it, read from an STL. A ring too narrow for its bend, found in the small rounding of
 * the letter, gave faces that cannot be right: an edge whose points all lie on one, or half the ring for a strip of it.
 * The kernel's sewing did not come back from those, and the edge tool stopped after a minute with "timed out", each time
 * it was opened. They are found before the sewing now.
 *
 * No test here can hang: the kernel's sewing is watched, and one that would get such a face throws instead of beginning.
 */

type Man = Awaited<ReturnType<typeof manifoldModule>>;
let cad: OcctKernel;
let man: Man;

beforeAll(async () => {
  await loadTextFonts();
  man = await manifoldModule();
  man.setup();
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") } as never);
}, 60_000);

afterEach(() => vi.restoreAllMocks());

function solidOf(mesh: MeshData, lift = 0) {
  const made = new man.Mesh({ numProp: 3, vertProperties: Float32Array.from(mesh.vertices.flatMap(([x, y, z]) => [x, y + lift, z])), triVerts: Uint32Array.from(mesh.faces.flat()) });
  made.merge();
  return new man.Manifold(made);
}

/** A plate 32 x 5 x 24 mm with the letter 3 mm deep in its top, as a slicer's STL brings it. */
function engraved(text: string, font: "Sans" | "Serif") {
  const letter = meshForShape({ id: "t", name: "t", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, kind: "text", text, width: 12, depth: 12, height: 3, size: 12, font } as unknown as WorkplaneShape);
  const cut = man.Manifold.cube([32, 5, 24], true).translate([0, 2.5, 0]).subtract(solidOf(letter, 3)).getMesh();
  const vertices: MeshData["vertices"] = [];
  const faces: MeshData["faces"] = [];
  for (let i = 0; i < cut.vertProperties.length; i += cut.numProp) vertices.push([cut.vertProperties[i], cut.vertProperties[i + 1], cut.vertProperties[i + 2]]);
  for (let i = 0; i < cut.triVerts.length; i += 3) faces.push([cut.triVerts[i], cut.triVerts[i + 1], cut.triVerts[i + 2]]);
  const read = meshForShape(importedShapeFromStl("plate.stl", exportMeshesToStl([{ vertices, faces } as never]) as ArrayBuffer));
  return { positions: Float32Array.from(read.vertices.flat()), indices: Uint32Array.from(read.faces.flat()) };
}

/** Whether the kernel can say what curve each edge of the face is. */
function edgesKnown(face: ShapeHandle) {
  try {
    cad.getSubShapes(face, "edge").forEach((edge) => cad.curveType(edge));
    return true;
  } catch {
    return false;
  }
}

/** Watches the sewing: what it was given, and none begun that is not allowed. */
function watchSewing(allowed: (faces: ShapeHandle[]) => boolean) {
  const seen: boolean[] = [];
  const sew = cad.sewAndSolidify.bind(cad);
  vi.spyOn(cad, "sewAndSolidify").mockImplementation((faces, tolerance) => {
    const sound = allowed(faces as ShapeHandle[]);
    seen.push(sound);
    if (!sound) throw new Error("the sewing would not come back from these faces");
    return sew(faces, tolerance);
  });
  return seen;
}

describe("a letter cut into a plate, from an STL", () => {
  // No time limit is given: on a slow machine it would end the attempt before the sewing, and show nothing.
  it.each([
    ["8", "Sans", "edges without length"],
    ["L", "Serif", "edges without length"],
    ["j", "Sans", "half a ring for a strip of it"],
  ] as const)("the edge tool's rebuild gives the %s (%s) up before the sewing: %s", (text, font) => {
    const { positions, indices } = engraved(text, font);
    const seen = watchSewing(() => false);
    expect(exactSolidFromMesh(cad, positions, indices, { requireCurved: true })).toBeNull();
    expect(seen).toEqual([]);
  }, 120_000);

  it("a letter whose faces are sound is sewn and comes out with its round faces", () => {
    const { positions, indices } = engraved("O", "Sans");
    const seen = watchSewing((faces) => faces.every(edgesKnown));
    const made = exactSolidFromMesh(cad, positions, indices, { requireCurved: true });
    // Twice: as it was found, and once more with its straight walls (meshSurfaceSegments.straightenWalls).
    expect(seen).toEqual([true, true]);
    expect(made && cad.isValid(made.solid)).toBe(true);
    expect(made!.report.cylinder).toBeGreaterThan(0);
    expect(made!.report.facets).toBe(0);
  }, 120_000);

  it("Make exact and the STEP export give up only the narrow ring, and the E comes out with its other round faces", () => {
    const { positions, indices } = engraved("E", "Serif");
    const seen = watchSewing((faces) => faces.every(edgesKnown));
    const made = exactSolidFromMesh(cad, positions, indices, { freeNumbers: true, refuseFreeform: true });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain(false);
    expect(made && cad.isValid(made.solid)).toBe(true);
    expect(made!.report.cylinder + made!.report.sphere + made!.report.torus).toBeGreaterThan(5);
    expect(made!.report.facets).toBeLessThan(60);
  }, 120_000);
});
