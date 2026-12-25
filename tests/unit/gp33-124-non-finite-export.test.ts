import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { meshExportFile } from "@/lib/meshExportFile";
import { exportMeshesToObjBytes } from "@/lib/objExport";
import { exportMeshesToStl, exportTriangleSoupsToStl } from "@/lib/stlExport";
import { localizedErrorDetail } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

type Point = [number, number, number];
const body = (bad?: number) => ({ name: "body", vertices: [[0, 0, 0], [bad ?? 10, 0, 0], [0, 10, 0], [0, 0, 10]] as Point[], faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]] as Point[] });
const soup = (bad?: number) => {
  const { vertices, faces } = body(bad);
  return faces.flatMap((face) => face.flatMap((corner) => vertices[corner]));
};
const messageOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  return null;
};

describe("a body with a corner that is no place (gp33-124, B4)", () => {
  it.each([["NaN", Number.NaN], ["Infinity", Number.POSITIVE_INFINITY], ["-Infinity", Number.NEGATIVE_INFINITY]])("is refused by OBJ and STL as by 3MF, in words the user can read: %s", (_, bad) => {
    for (const run of [() => exportMeshesToObjBytes([body(bad)]), () => exportMeshesToObjBytes([{ name: "soup", positions: soup(bad) }]), () => exportMeshesToStl([body(bad)]), () => exportTriangleSoupsToStl([{ positions: soup() }, { positions: soup(bad), reversed: true }])]) {
      const message = messageOf(run);
      expect(message).toMatch(/non-finite vertex/);
      expect(localizedErrorDetail(message!)).toBe(t("error.meshBroken"));
    }
  });

  it("is found at the first such corner, not after comparing each with all before", () => {
    let reads = 0;
    const positions = new Proxy(new Float64Array(9 * 1000).fill(Number.NaN), { get: (target, key) => { if (key !== "length") reads += 1; return Reflect.get(target, key, target); } });
    expect(() => exportMeshesToObjBytes([{ name: "soup", positions }])).toThrow(/non-finite vertex/);
    expect(reads).toBeLessThan(10);
  });

  it("does not keep an STL back for a corner no triangle uses, nor any of the three for a sound body", async () => {
    expect(new Uint8Array(exportMeshesToStl([{ ...body(), vertices: [...body().vertices, [Number.NaN, 0, 0]] }]))).toEqual(new Uint8Array(exportMeshesToStl([body()])));
    const shape = { id: "m", name: "m", kind: "mesh", color: "#336699", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, locked: false, hidden: false, importedMesh: { positions: soup(), baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 4, sourceFormat: "json" } } as unknown as WorkplaneShape;
    for (const format of ["stl", "obj", "3mf"] as const) expect((await meshExportFile([shape], format, "t")).triangles).toBe(4);
  });
});
