import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp38-03: withStraightWalls re-ran bestSegmentation without walls.seg.tolerance and before already-complete
 * walls.seg (left.size === 0). Under a tight budget, bestSegmentation spent its 1/3 share re-testing looser tolerances
 * until cut=true, discarding the completed pass and skipping walls.seg, falling back to spurious spheres.
 */

type Man = Awaited<ReturnType<typeof manifoldModule>>;
let man: Man;
let cad: OcctKernel;

beforeAll(async () => {
  await loadTextFonts();
  man = await manifoldModule();
  man.setup();
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") } as never);
}, 60_000);

const shape = (over: object) => ({ id: "x", name: "x", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, ...over }) as unknown as WorkplaneShape;

function raisedSerifO(shift: [number, number, number]) {
  const plate = man.Manifold.cube([50, 5, 24], true).translate([0, 2.5, 0]);
  const mesh = meshForShape(shape({ kind: "text", text: "O", width: 24, depth: 16, height: 3, size: 24, font: "Serif" })) as MeshData;
  const data = new man.Mesh({ numProp: 3, vertProperties: Float32Array.from(mesh.vertices.flatMap(([x, y, z]) => [x, y + 4.5, z])), triVerts: Uint32Array.from(mesh.faces.flat()) });
  data.merge();
  const solid = plate.add(new man.Manifold(data));
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  const positions = new Float64Array((vertProperties.length / numProp) * 3);
  for (let i = 0, o = 0; i < vertProperties.length; i += numProp, o += 3) {
    positions[o] = vertProperties[i] + shift[0];
    positions[o + 1] = vertProperties[i + 1] + shift[1];
    positions[o + 2] = vertProperties[i + 2] + shift[2];
  }
  const indices = Uint32Array.from(triVerts);
  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    volume += (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) / 6;
  }
  return { positions, indices, volume: Math.abs(volume) };
}

function kindsOf(solid: ShapeHandle) {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) counts[cad.surfaceType(face)] = (counts[cad.surfaceType(face)] ?? 0) + 1;
  return counts;
}

describe("withStraightWalls avoids redundant multi-tolerance re-segmentation", () => {
  it("straightens all letter walls of a shifted serif O with zero spurious spheres and no redundant tolerance sweeps", () => {
    const { positions, indices, volume } = raisedSerifO([300, 250, -200]);
    const tolerances: string[] = [];
    const res = exactSolidFromMesh(cad, positions, indices, {
      freeNumbers: true,
      refuseFreeform: true,
      debug: (line) => {
        if (line.startsWith("tolerance ")) tolerances.push(line);
      },
    });
    expect(res).not.toBeNull();
    const kinds = kindsOf(res!.solid);
    expect(cad.isValid(res!.solid)).toBe(true);
    expect(kinds.sphere ?? 0).toBe(0);
    expect(kinds.torus ?? 0).toBe(0);
    expect(kinds.cylinder ?? 0).toBeGreaterThan(20);
    expect(Math.abs(cad.getVolume(res!.solid) - volume) / volume).toBeLessThan(0.005);
    // Counted without a time limit, so a busy computer changes nothing: six sweeps, nine with the straight walls looked
    // for at every tolerance again.
    expect(tolerances.length).toBeLessThanOrEqual(6);
    cad.releaseAll();
  }, 60_000);
});
