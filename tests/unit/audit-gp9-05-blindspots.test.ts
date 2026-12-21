// @vitest-environment jsdom
import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { parseLengthInput, parseMeasurementInput } from "@/lib/measurementUnits";
import { weldExportBody } from "@/lib/objExport";
import { importedShapesFromObj } from "@/lib/objImport";
import { exportMeshesToStl, exportTriangleSoupsToStl } from "@/lib/stlExport";
import { importedShapeFromStl, importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { importedShapeFrom3mf } from "@/lib/threemfImport";
import { cloneWorkplaneShapesWithFreshIds, shapeExtrudeDeformPatch } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const BASE_BOX: WorkplaneShape = {
  id: "box-1",
  name: "Box",
  kind: "box",
  x: 0,
  y: 0,
  z: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 10,
  rotation: 0,
  color: "#d84a3a",
};

async function exportSingleShape(shape: WorkplaneShape) {
  return exportLylProject({
    projectId: "p-audit",
    projectName: "Audit",
    createdAt: Date.UTC(2026, 11, 1),
    modifiedAt: Date.UTC(2026, 11, 1),
    shapes: [shape],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

describe("audit gp9-05: mutation blind-spot regression tests", () => {
  it("1. lylProject:1740 reads uncompressed (STORE method=0) ZIP entries in .lyl packages", async () => {
    const packed = await exportSingleShape(BASE_BOX);
    const entries = unzipSync(packed);
    // Re-zip every entry with level 0 (ZIP method === 0 / STORE)
    const storedZip = zipSync(entries, { level: 0 });
    const restored = await importLylProject(storedZip);
    expect(restored.shapes).toHaveLength(1);
    expect(restored.shapes[0].name).toBe("Box");
  });

  it("2. lylProject:1322 writes objectId into exactCad entries in project.json", async () => {
    const packed = await exportSingleShape({ ...BASE_BOX, id: "cad-box-1", cadBrep: "DBRep_DrawableShape\n" });
    const entries = unzipSync(packed);
    const doc = JSON.parse(new TextDecoder().decode(entries["project.json"])) as {
      exactCad: Array<{ nodeId: string; objectId?: string; brepAssetId?: string }>;
    };
    expect(doc.exactCad).toHaveLength(1);
    expect(doc.exactCad[0].objectId).toBe("cad-box-1");
  });

  it("3. lylProject:2210 accepts a spring with minimum springTurns=1 on import", async () => {
    const spring: WorkplaneShape = {
      ...BASE_BOX,
      id: "spring-1",
      kind: "spring",
      springTurns: 1,
    };
    const packed = await exportSingleShape(spring);
    const restored = await importLylProject(packed);
    expect(restored.shapes[0].springTurns).toBe(1);
  });

  it("4. lylProject:2530 accepts gridfinityCompartmentSplits with 576 entries", async () => {
    const gf: WorkplaneShape = {
      ...BASE_BOX,
      id: "gf-1",
      kind: "gridfinity",
      gridfinityCompartmentSplits: Array.from({ length: 576 }, (_, i) => ({ column: i, row: 0 })),
    };
    const packed = await exportSingleShape(gf);
    const restored = await importLylProject(packed);
    expect(restored.shapes[0].gridfinityCompartmentSplits).toHaveLength(576);
  });

  it("5. lylProject:2634 rejects torusAngle > 360 (e.g. 370) on import", async () => {
    const torus: WorkplaneShape = { ...BASE_BOX, id: "torus-1", kind: "torus", torusAngle: 180 };
    const packed = await exportSingleShape(torus);
    const entries = unzipSync(packed);
    const projectText = new TextDecoder().decode(entries["project.json"]).replace('"torusAngle":180', '"torusAngle":370');
    entries["project.json"] = strToU8(projectText);
    await expect(importLylProject(zipSync(entries, { level: 1 }))).rejects.toThrow(/torusAngle/);
  });

  it("6. lylProject:2689 accepts vesaCorner=0 (sharp corners) on import", async () => {
    const vesa: WorkplaneShape = { ...BASE_BOX, id: "vesa-1", kind: "vesaPlate", vesaCorner: 0 };
    const packed = await exportSingleShape(vesa);
    const restored = await importLylProject(packed);
    expect(restored.shapes[0].vesaCorner).toBe(0);
  });

  it("7. lylProject:3374 preserves reference.baseHeight when restoring derived importedMesh", async () => {
    const meshShape: WorkplaneShape = {
      ...BASE_BOX,
      id: "mesh-1",
      kind: "mesh",
      importedMesh: {
        positions: [0, 0, 0, 10, 0, 0, 0, 5, 10],
        normals: [0, 1, 0, 0, 1, 0, 0, 1, 0],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 12.5,
        triangleCount: 1,
      },
    };
    const packed = await exportSingleShape(meshShape);
    const entries = unzipSync(packed);
    const doc = JSON.parse(new TextDecoder().decode(entries["project.json"]));
    doc.states[0].nodes[0].importedMesh.baseHeight = 12.5;
    entries["project.json"] = strToU8(JSON.stringify(doc));
    const restored = await importLylProject(zipSync(entries, { level: 1 }));
    expect(restored.shapes[0].importedMesh?.baseHeight).toBe(12.5);
  });

  it("8. workplaneShapes:204 keeps cloned mold halves on the same remapped moldOf.group", () => {
    const master: WorkplaneShape = { ...BASE_BOX, id: "master-1" };
    const moldA: WorkplaneShape = { ...BASE_BOX, id: "mold-a", moldOf: { master: "master-1", group: "mg-1", part: "bottom" } };
    const moldB: WorkplaneShape = { ...BASE_BOX, id: "mold-b", moldOf: { master: "master-1", group: "mg-1", part: "top" } };
    const clones = cloneWorkplaneShapesWithFreshIds([master, moldA, moldB], "copy");
    expect(clones[1].moldOf?.group).toBeTruthy();
    expect(clones[1].moldOf?.group).not.toBe("mg-1");
    expect(clones[2].moldOf?.group).toBe(clones[1].moldOf?.group);
  });

  it("9. workplaneShapes:423 clamps extrudeTopOffsetX to EXTRUDE_OFFSET_MAX=80", () => {
    const patch = shapeExtrudeDeformPatch(BASE_BOX, { offsetX: 120 });
    expect(patch.extrudeTopOffsetX).toBe(80);
  });

  it("10. edgeTreatmentHistory:183 scales width by frame.width / next.before.width across later features", () => {
    const e1 = {
      id: "et-1",
      feature: { kind: "fillet" as const, size: 1 },
      before: { ...BASE_BOX, width: 20, depth: 20, height: 10, x: 0, z: 0 },
      appliedFrame: { width: 20, depth: 20, height: 10, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    const e2 = {
      id: "et-2",
      feature: { kind: "chamfer" as const, size: 1 },
      before: { ...BASE_BOX, width: 20, depth: 20, height: 10, x: 0, z: 0 },
      appliedFrame: { width: 40, depth: 20, height: 10, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    const shape: WorkplaneShape = { ...BASE_BOX, width: 40, depth: 20, height: 10, x: 0, z: 0, edgeTreatmentHistory: [e1, e2] };
    const restored = restoreShapeBeforeEdgeTreatment(shape, e1);
    // Later feature doubled width (20 -> 40), so carrying appliedFrame forward gives 40; current is 40 -> scale = 1 -> restored width = 20.
    // With swapped ratio (before/after = 0.5), carried frame would be 10 -> scale = 4 -> restored width = 80.
    expect(restored.width).toBeCloseTo(20, 4);
  });

  it("11. edgeTreatmentHistory:184 scales depth by frame.depth / next.before.depth across later features", () => {
    const e1 = {
      id: "et-1",
      feature: { kind: "fillet" as const, size: 1 },
      before: { ...BASE_BOX, width: 20, depth: 20, height: 10, x: 0, z: 0 },
      appliedFrame: { width: 20, depth: 20, height: 10, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    const e2 = {
      id: "et-2",
      feature: { kind: "chamfer" as const, size: 1 },
      before: { ...BASE_BOX, width: 20, depth: 20, height: 10, x: 0, z: 0 },
      appliedFrame: { width: 20, depth: 40, height: 10, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    const shape: WorkplaneShape = { ...BASE_BOX, width: 20, depth: 40, height: 10, x: 0, z: 0, edgeTreatmentHistory: [e1, e2] };
    const restored = restoreShapeBeforeEdgeTreatment(shape, e1);
    expect(restored.depth).toBeCloseTo(20, 4);
  });

  it("12. edgeTreatmentHistory:186 carries x offset delta from later unturned features", () => {
    const e1 = {
      id: "et-1",
      feature: { kind: "fillet" as const, size: 1 },
      before: { ...BASE_BOX, x: 0, z: 0 },
      appliedFrame: { width: 20, depth: 20, height: 10, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    const e2 = {
      id: "et-2",
      feature: { kind: "chamfer" as const, size: 1 },
      before: { ...BASE_BOX, x: 0, z: 0 },
      appliedFrame: { width: 20, depth: 20, height: 10, x: 5, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
    };
    // Current x=5 matches e2's shift of +5, so user didn't move it: restoring e1 returns to x=0.
    const shape: WorkplaneShape = { ...BASE_BOX, x: 5, z: 0, edgeTreatmentHistory: [e1, e2] };
    const restored = restoreShapeBeforeEdgeTreatment(shape, e1);
    expect(restored.x).toBeCloseTo(0, 4);
  });

  it("13. stlExport:15,22 writes the exact outward unit normal in binary STL", () => {
    // Non-origin Y/Z triangle so sign bugs in uy = b[1]-a[1] and nz = ux*vy - uy*vx both change the normal.
    const buf = exportMeshesToStl([{
      vertices: [
        [1, 2, 3],
        [4, 2, 5],
        [2, 6, 4],
      ],
      faces: [[0, 1, 2]],
    }]);
    const view = new DataView(buf);
    const nx = view.getFloat32(84, true);
    const ny = view.getFloat32(88, true);
    const nz = view.getFloat32(92, true);
    // layerlingToZUp([x,y,z]) = [x, -z, y]: a=[1,-3,2], b=[4,-5,2], c=[2,-4,6]
    // u = [3,-2,0], v = [1,-1,4] -> u x v = [-8, -12, -1], len = sqrt(64+144+1) = sqrt(209)
    const len = Math.hypot(-8, -12, -1);
    expect(nx).toBeCloseTo(-8 / len, 5);
    expect(ny).toBeCloseTo(-12 / len, 5);
    expect(nz).toBeCloseTo(-1 / len, 5);
  });

  it("14. stlExport:81,84,116 exportTriangleSoupsToStl matches exportMeshesToStl byte-for-byte", () => {
    const verts: [number, number, number][] = [[1, 2, 3], [4, 5, 6], [2, 8, 1]];
    const meshBuf = new Uint8Array(exportMeshesToStl([{ vertices: verts, faces: [[0, 1, 2]] }]));
    const soupBuf = new Uint8Array(exportTriangleSoupsToStl([{ positions: new Float32Array(verts.flat()) }]));
    expect(soupBuf.byteLength).toBe(84 + 50);
    expect(new TextDecoder().decode(soupBuf.subarray(0, 10))).toBe("Binary STL");
    expect(Array.from(soupBuf)).toEqual(Array.from(meshBuf));
  });

  it("15. stlImport:103,114 importedShapeFromTriangleSoup sets id and rotation=0", () => {
    const shape = importedShapeFromTriangleSoup("part.stl", new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 10]), { yUp: true });
    expect(shape.id).toMatch(/^uploaded-mesh/);
    expect(shape.rotation).toBe(0);
  });

  it("16. stlImport:193 parses uppercase ASCII STL keywords (FACET / VERTEX)", () => {
    const ascii = [
      "SOLID cube",
      "  FACET NORMAL 0 0 1",
      "    OUTER LOOP",
      "      VERTEX 0 0 0",
      "      VERTEX 10 0 0",
      "      VERTEX 0 10 10",
      "    ENDLOOP",
      "  ENDFACET",
      "ENDSOLID cube",
    ].join("\n");
    const bytes = strToU8(ascii);
    const shape = importedShapeFromStl("upper.stl", bytes.buffer as ArrayBuffer);
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBeCloseTo(10, 3);
  });

  it("17. objExport:200 weldExportBody welds triangle soup corners and faces", () => {
    // Two triangles sharing 2 vertices (4 unique corners out of 6 soup corners)
    const soup = new Float32Array([
      0, 0, 0,  10, 0, 0,  0, 0, 10,
      10, 0, 0, 10, 0, 10, 0, 0, 10,
    ]);
    const welded = weldExportBody({ positions: soup });
    expect(welded.vertexCount).toBe(4);
    expect(welded.faces.length).toBe(2 * 3);
  });

  it("18. objImport:425 preserves per-vertex RGB colors (v x y z r g b)", () => {
    const obj = [
      "v 0 0 0 1 0 0",
      "v 10 0 0 1 0 0",
      "v 0 10 10 1 0 0",
      "f 1 2 3",
    ].join("\n");
    const { shapes } = importedShapesFromObj("colored.obj", obj);
    expect(shapes).toHaveLength(1);
    expect(shapes[0].color.toLowerCase()).toBe("#ff0000");
  });

  it("19. threemfImport:818 reads v3 correctly when XML comments force the DOM fallback", () => {
    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <object id="1" type="model">
      <mesh>
        <vertices>
          <vertex x="0" y="0" z="0"/>
          <vertex x="10" y="0" z="0"/>
          <vertex x="0" y="10" z="5"/>
        </vertices>
        <triangles><!-- force DOM fallback --><triangle v1="0" v2="1" v3="2"/></triangles>
      </mesh>
    </object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;
    const buf = zipSync({ "3D/3dmodel.model": strToU8(modelXml) }, { level: 0 });
    const shape = importedShapeFrom3mf("fallback.3mf", buf.buffer as ArrayBuffer);
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.height).toBeCloseTo(5, 3);
  });

  it("20. measurementUnits:90,117,365 parses Arabic-Indic digits, leading comma, and compound units", () => {
    expect(parseMeasurementInput("٢٥٫٥")).toBeCloseTo(25.5, 6);
    expect(parseMeasurementInput(",5")).toBeCloseTo(0.5, 6);
    expect(parseLengthInput("1 m 20 cm", { units: "mm", scale: "1:1" })).toBeCloseTo(1200, 6);
  });
});
