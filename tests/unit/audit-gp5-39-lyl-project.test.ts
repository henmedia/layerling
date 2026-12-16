import { describe, expect, it } from "vitest";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { exportLylProject, importLylProject, LYL_SCHEMA_ID } from "@/lib/lylProject";
import { importedShapeFromStl } from "@/lib/stlImport";
import type { WorkplaneShape, EditorHistoryEntry } from "@/types/layerling";

function makeBox(id: string, x = 0): WorkplaneShape {
  return {
    id,
    name: `Box ${id}`,
    kind: "box",
    color: "#0098c7",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 15,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
  };
}

async function makeValidPackage() {
  const box1 = makeBox("box-1", 0);
  const box2 = makeBox("box-2", 30);
  const group: WorkplaneShape = {
    id: "grp-1",
    name: "Group 1",
    kind: "box",
    groupOperation: "bundle",
    color: "#0098c7",
    x: 15,
    z: 0,
    elevation: 0,
    size: 50,
    width: 50,
    depth: 20,
    height: 15,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    groupedShapes: [box1, box2],
  };
  const history: EditorHistoryEntry[] = [
    { shapes: [box1], selectedObjectIds: ["box-1"], notes: [] },
    { shapes: [group], selectedObjectIds: ["grp-1"], notes: [] },
  ];
  return exportLylProject({
    projectId: "proj-1",
    projectName: "Test",
    createdAt: 1700000000000,
    modifiedAt: 1700000001000,
    shapes: [group],
    history,
    historyIndex: 1,
    assets: [],
    workspace: { units: "mm", plateWidth: 200, plateDepth: 200, plateHeight: 200 },
    snapGrid: 1,
    placementElevation: 0,
  });
}

function repack(validBytes: Uint8Array, mutate: (doc: Record<string, unknown>, files: Record<string, Uint8Array>) => void): Uint8Array {
  const files = unzipSync(validBytes);
  const doc = JSON.parse(strFromU8(files["project.json"])) as Record<string, unknown>;
  mutate(doc, files);
  files["project.json"] = strToU8(JSON.stringify(doc));
  return zipSync(files, { level: 1 });
}

describe("Audit gp5-39: damaged .lyl projects are rejected cleanly without opening half or crashing with TypeError", () => {
  it("rejects duplicate rootNodeIds and shared child nodeIds across groups", async () => {
    const validBytes = await makeValidPackage();

    const dupRoot = repack(validBytes, (doc) => {
      const states = doc.states as Array<{ rootNodeIds: string[] }>;
      states[1].rootNodeIds = [states[1].rootNodeIds[0], states[1].rootNodeIds[0]];
    });
    await expect(importLylProject(dupRoot)).rejects.toThrow(/duplicate object ID/i);

    const dupChild = repack(validBytes, (doc) => {
      const states = doc.states as Array<{
        rootNodeIds: string[];
        nodes: Array<{ nodeId: string; objectId: string; definition: Record<string, unknown>; groupedShapeNodeIds?: string[] }>;
      }>;
      const st = states[1];
      const grpNode = st.nodes.find((n) => n.groupedShapeNodeIds?.length)!;
      const grp2 = structuredClone(grpNode);
      grp2.nodeId = "grp-2-node";
      grp2.objectId = "grp-2";
      grp2.definition.id = "grp-2";
      grp2.groupedShapeNodeIds = [grpNode.groupedShapeNodeIds![0]];
      st.nodes.push(grp2);
      st.rootNodeIds.push("grp-2-node");
    });
    await expect(importLylProject(dupChild)).rejects.toThrow(/duplicate object ID/i);
  });

  it("rejects non-array groupedShapeNodeIds, malformed edgeTreatmentHistory, and null history entries with validation errors (not TypeError)", async () => {
    const validBytes = await makeValidPackage();

    const cases = [
      repack(validBytes, (doc) => {
        (doc.states as Array<{ nodes: Array<Record<string, unknown>> }>)[1].nodes[0].groupedShapeNodeIds = "bad";
      }),
      repack(validBytes, (doc) => {
        (doc.states as Array<{ nodes: Array<Record<string, unknown>> }>)[1].nodes[0].edgeTreatmentHistory = "bad";
      }),
      repack(validBytes, (doc) => {
        (doc.states as Array<{ nodes: Array<Record<string, unknown>> }>)[1].nodes[0].edgeTreatmentHistory = [null];
      }),
      repack(validBytes, (doc) => {
        (doc.history as { entries: unknown[] }).entries[0] = null;
      }),
    ];

    for (const mutated of cases) {
      let caught: unknown;
      try {
        await importLylProject(mutated);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(Error);
      expect(caught).not.toBeInstanceOf(TypeError);
    }
  });

  it("opens a legacy v0 project with a damaged history as it stands, without that history", async () => {
    const box1 = makeBox("box-1", 0);
    const badV0Cases = [
      {
        schema: LYL_SCHEMA_ID,
        formatVersion: 0,
        project: { id: "p0", name: "Legacy" },
        shapes: [box1],
        history: [null],
        historyIndex: 0,
      },
      {
        schema: LYL_SCHEMA_ID,
        formatVersion: 0,
        project: { id: "p0", name: "Legacy" },
        shapes: [box1],
        history: [{ shapes: "not-an-array" }],
        historyIndex: 0,
      },
      {
        schema: LYL_SCHEMA_ID,
        formatVersion: 0,
        project: { id: "p0", name: "Legacy" },
        shapes: [box1],
        history: [{ shapes: [{ id: "bad", name: "Bad", kind: "spaceship", color: "#0098c7", x: 0, z: 0, size: 10, width: -5, depth: 10, height: 10, rotation: 0 }] }],
        historyIndex: 0,
      },
    ];

    for (const doc of badV0Cases) {
      const restored = await importLylProject(strToU8(JSON.stringify(doc)));
      expect(restored.shapes.map((shape) => shape.id)).toEqual(["box-1"]);
      expect(restored.history).toHaveLength(1);
      expect(restored.history?.[0].shapes.map((shape) => shape.kind)).toEqual(["box"]);
    }
  });

  it("opens a design whose kept STL has a facet that an import refuses today", async () => {
    const facet = (third: string) => `facet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\n${third}endloop\nendfacet\n`;
    const text = `solid part\n${facet("vertex 10 10 5\n")}${facet("vertex 0 10 5\nvertex 1 1 1\nvertex 2 2 2\nvertex 3 1 2\n")}endsolid part\n`;
    const bytes = strToU8(text);
    expect(() => importedShapeFromStl("part.stl", bytes.slice().buffer as ArrayBuffer)).not.toThrow();
    const damaged = strToU8(text.replace("vertex 3 1 2\n", "vertex nan 1 2\nvertex 4 4 4\nvertex 5 4 4\nvertex 5 5 4\nvertex 6 1 1\n"));
    const buffer = damaged.slice().buffer as ArrayBuffer;
    expect(() => importedShapeFromStl("part.stl", buffer)).toThrow(/truncated or corrupt/i);
    const shape = importedShapeFromStl("part.stl", buffer, { saved: true });
    const asset = { id: "asset-stl", name: "part.stl", sourceFormat: "stl" as const, mimeType: "model/stl", byteLength: damaged.byteLength, bytes: damaged, createdAt: 1700000000000 };
    const kept: WorkplaneShape = { ...shape, importedMesh: { ...shape.importedMesh!, assetId: asset.id } };
    const file = await exportLylProject({
      projectId: "proj-2", projectName: "Kept", createdAt: 1700000000000, modifiedAt: 1700000001000,
      shapes: [kept], history: [{ shapes: [kept], selectedIds: [] }], historyIndex: 0, assets: [asset],
      workspace: { units: "mm", plateWidth: 200, plateDepth: 200, plateHeight: 200 }, snapGrid: 1, placementElevation: 0,
    } as unknown as Parameters<typeof exportLylProject>[0]);
    const restored = await importLylProject(file);
    expect(restored.shapes[0].importedMesh?.positions).toEqual(shape.importedMesh?.positions);
  });
});
