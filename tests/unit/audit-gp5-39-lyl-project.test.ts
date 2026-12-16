import { describe, expect, it } from "vitest";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { exportLylProject, importLylProject, LYL_SCHEMA_ID } from "@/lib/lylProject";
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

  it("rejects a derived mesh asset whose coordinate count is not a positive multiple of 9 or whose normal count mismatches", async () => {
    const validBytes = await makeValidPackage();

    for (const [posLen, normLen] of [[5, 0], [0, 0], [9, 3]] as const) {
      const meshBytes = new Uint8Array(16 + (posLen + normLen) * 8);
      meshBytes.set(strToU8("LYLMSH1\0"), 0);
      const dv = new DataView(meshBytes.buffer);
      dv.setUint32(8, posLen, true);
      dv.setUint32(12, normLen, true);
      const digestBuf = await crypto.subtle.digest("SHA-256", meshBytes);
      const sha256 = Array.from(new Uint8Array(digestBuf), (b) => b.toString(16).padStart(2, "0")).join("");
      const withBadMesh = repack(validBytes, (doc, files) => {
        const path = "assets/derived/bad.mesh";
        files[path] = meshBytes;
        (doc.assets as unknown[]).push({ id: "mesh-asset-1", kind: "derived-mesh", path, mediaType: "application/octet-stream", byteLength: meshBytes.byteLength, sha256 });
        const states = doc.states as Array<{ nodes: Array<Record<string, unknown>> }>;
        states[1].nodes[1].importedMesh = { meshAssetId: "mesh-asset-1", baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1, sourceFormat: "json" };
      });
      await expect(importLylProject(withBadMesh)).rejects.toThrow(/truncated or malformed/i);
    }
  });

  it("rejects legacy v0 JSON projects with damaged or invalid history entries instead of crashing or opening corrupted shapes", async () => {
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
      let caught: unknown;
      try {
        await importLylProject(strToU8(JSON.stringify(doc)));
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(Error);
      expect(caught).not.toBeInstanceOf(TypeError);
    }
  });
});
