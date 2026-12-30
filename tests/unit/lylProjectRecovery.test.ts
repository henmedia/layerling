import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  exportLylProject,
  importLylProject,
  recoverReadableLylProject,
  type LylProjectDocumentV1,
  type LylProjectExportInput,
} from "@/lib/lylProject";
import { recoveredLylProjectNotice } from "@/lib/lylRecoveryNotice";
import { sha256Hex } from "@/lib/projectAssets";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { CadDisplayEdge, ShapeKind, WorkplaneShape } from "@/types/layerling";

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function makeShape(kind: ShapeKind, id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind,
    color: "#12a4cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function makeMeshShape(id: string, name: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return makeShape("mesh", id, {
    name,
    importedMesh: {
      positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10, 10, 0, 0, 0, 10, 0],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 2,
      sourceFormat: "json",
    },
    ...overrides,
  });
}

function makeDisplayEdges(): CadDisplayEdge[] {
  return [{ points: [0, 0, 0, 10, 0, 0, 10, 10, 0] }];
}

function exportInput(shapes: WorkplaneShape[], overrides: Partial<LylProjectExportInput> = {}): LylProjectExportInput {
  const history = overrides.history ?? [editorHistoryEntry(shapes, [])];
  return {
    projectId: "project-original",
    projectName: "Damaged test",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history,
    historyIndex: overrides.historyIndex ?? history.length - 1,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    ...overrides,
  };
}

async function repack(
  packed: Uint8Array,
  mutate: (files: Record<string, Uint8Array>, doc: LylProjectDocumentV1) => Promise<void> | void,
): Promise<Uint8Array> {
  const files = unzipSync(packed);
  const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  await mutate(files, doc);
  files["project.json"] = strToU8(JSON.stringify(doc));
  return zipSync(files);
}

describe("recoverReadableLylProject (partial recovery of damaged .lyl files)", () => {
  it("recovers readable bodies when one body has a corrupt derived mesh asset", async () => {
    const good = makeShape("box", "box-good", { name: "Good box" });
    const bad = makeMeshShape("mesh-bad", "Broken mesh");
    const packed = await exportLylProject(exportInput([good, bad]));

    const damaged = await repack(packed, async (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      const garbage = strToU8("NOT-A-VALID-LYLMESH-HEADER");
      files[meshAsset!.path] = garbage;
      meshAsset!.byteLength = garbage.byteLength;
      meshAsset!.sha256 = await sha256Hex(garbage);
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/derived mesh/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.sourceProjectId).toBeUndefined();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "mesh-bad", name: "Broken mesh" }]);
    expect(recovered!.droppedHistorySteps).toBe(0);
  });

  it("recovers readable bodies when one exact body has a corrupt B-Rep or display-edge asset", async () => {
    const good = makeShape("cylinder", "cyl-good", { name: "Good cylinder" });
    const exact = makeMeshShape("exact-bad", "Broken exact body", {
      cadBrep: "DBRep_DrawableShape\nCASCADE Topology V1\nTShapes 1\n*\n",
      cadDisplayEdges: makeDisplayEdges(),
    });
    const packed = await exportLylProject(exportInput([good, exact]));

    const damagedBrep = await repack(packed, (files, doc) => {
      const brepAsset = doc.assets.find((asset) => asset.kind === "brep");
      expect(brepAsset).toBeDefined();
      files[brepAsset!.path] = strToU8("corrupted brep bytes");
    });
    await expect(importLylProject(damagedBrep)).rejects.toThrow(/invalid size|integrity/i);

    const recoveredBrep = await recoverReadableLylProject(damagedBrep);
    expect(recoveredBrep).not.toBeNull();
    expect(recoveredBrep!.project.shapes.map((s) => s.id)).toEqual(["cyl-good"]);
    expect(recoveredBrep!.missingBodies).toEqual([{ objectId: "exact-bad", name: "Broken exact body" }]);

    const damagedEdges = await repack(packed, async (files, doc) => {
      const edgeAsset = doc.assets.find((asset) => asset.kind === "display-edges");
      expect(edgeAsset).toBeDefined();
      const garbage = strToU8("BAD-EDGE-DATA");
      files[edgeAsset!.path] = garbage;
      edgeAsset!.byteLength = garbage.byteLength;
      edgeAsset!.sha256 = await sha256Hex(garbage);
    });
    await expect(importLylProject(damagedEdges)).rejects.toThrow(/display edge/i);

    const recoveredEdges = await recoverReadableLylProject(damagedEdges);
    expect(recoveredEdges).not.toBeNull();
    expect(recoveredEdges!.project.shapes.map((s) => s.id)).toEqual(["cyl-good"]);
    expect(recoveredEdges!.missingBodies).toEqual([{ objectId: "exact-bad", name: "Broken exact body" }]);
  });

  it("recovers readable bodies when a reference picture asset is missing", async () => {
    const good = makeShape("box", "box-good", { name: "Good box" });
    const picture = makeShape("box", "pic-bad", {
      name: "Missing photo",
      imagePlate: {
        dataUrl: TINY_PNG_DATA_URL,
        opacity: 1,
        aspectRatio: 1,
      },
    });
    const packed = await exportLylProject(exportInput([good, picture]));

    const damaged = await repack(packed, (files, doc) => {
      const imgAsset = doc.assets.find((asset) => asset.kind === "image");
      expect(imgAsset).toBeDefined();
      delete files[imgAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "pic-bad", name: "Missing photo" }]);
  });

  it("recovers readable bodies when an asset file is missing in the zip", async () => {
    const good = makeShape("sphere", "sphere-good", { name: "Good sphere" });
    const mesh = makeMeshShape("mesh-missing-zip", "Missing file mesh");
    const packed = await exportLylProject(exportInput([good, mesh]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      delete files[meshAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["sphere-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "mesh-missing-zip", name: "Missing file mesh" }]);
  });

  it("drops a broken history step cleanly while keeping intact history steps and current bodies", async () => {
    const step0Box = makeShape("box", "box-1", { name: "Base" });
    const step1Mesh = makeMeshShape("mesh-history-bad", "Temporary bad mesh");
    const step2Cyl = makeShape("cylinder", "cyl-2", { name: "Top" });
    const history = [
      editorHistoryEntry([step0Box], []),
      editorHistoryEntry([step0Box, step1Mesh], ["mesh-history-bad"]),
      editorHistoryEntry([step0Box, step2Cyl], ["cyl-2"]),
    ];
    const packed = await exportLylProject(exportInput([step0Box, step2Cyl], { history, historyIndex: 2 }));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      delete files[meshAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.missingBodies).toEqual([]);
    expect(recovered!.droppedHistorySteps).toBe(1);
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-1", "cyl-2"]);
    expect(recovered!.project.history).toHaveLength(2);
    expect(recovered!.project.historyIndex).toBe(1);
    expect(recovered!.project.history[0].shapes.map((s) => s.id)).toEqual(["box-1"]);
    expect(recovered!.project.history[1].shapes.map((s) => s.id)).toEqual(["box-1", "cyl-2"]);
  });

  it("recovers the one readable body when two of three bodies are broken", async () => {
    const keep = makeShape("box", "keep-1", { name: "Survivor" });
    const badOne = makeMeshShape("bad-1", "Broken gear");
    const badTwo = makeShape("box", "bad-2", { name: "Broken lid" });
    const packed = await exportLylProject(exportInput([keep, badOne, badTwo]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      delete files[meshAsset!.path];
      const badTwoNode = doc.states[0].nodes.find((node) => node.objectId === "bad-2");
      expect(badTwoNode).toBeDefined();
      (badTwoNode!.definition as Record<string, unknown>).width = -5;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["keep-1"]);
    expect(recovered!.missingBodies).toEqual([
      { objectId: "bad-1", name: "Broken gear" },
      { objectId: "bad-2", name: "Broken lid" },
    ]);
  });

  it("drops a whole group when one of its members is broken rather than showing half a group", async () => {
    const survivor = makeShape("box", "solo-good", { name: "Solo" });
    const memberGood = makeShape("cylinder", "grp-good", { name: "Good part" });
    const memberBad = makeMeshShape("grp-bad", "Bad part");
    const group = makeMeshShape("group-1", "Bracket group", {
      groupedShapes: [memberGood, memberBad],
      groupOperation: "union",
    });
    const packed = await exportLylProject(exportInput([survivor, group]));

    const damaged = await repack(packed, (files, doc) => {
      const badMemberNode = doc.states[0].nodes.find((node) => node.objectId === "grp-bad");
      expect(badMemberNode).toBeDefined();
      (badMemberNode!.definition as Record<string, unknown>).height = -10;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["solo-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "group-1", name: "Bracket group" }]);
  });

  it("returns null (no recovery button) when all bodies are broken", async () => {
    const badOne = makeMeshShape("only-1", "Broken 1");
    const badTwo = makeShape("box", "only-2", { name: "Broken 2" });
    const packed = await exportLylProject(exportInput([badOne, badTwo]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      delete files[meshAsset!.path];
      const node = doc.states[0].nodes.find((entry) => entry.objectId === "only-2");
      (node!.definition as Record<string, unknown>).width = Number.NaN;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();
    expect(await recoverReadableLylProject(damaged)).toBeNull();
  });

  it("keeps refusal guards strictly in force for non-.lyl files, corrupt zips, unsafe paths, and unsupported versions", async () => {
    // Plain text / non-zip
    expect(await recoverReadableLylProject(strToU8("hello world"))).toBeNull();
    // Non-layerling JSON
    expect(await recoverReadableLylProject(strToU8(JSON.stringify({ schema: "other.app", shapes: [] })))).toBeNull();
    // Zip without project.json
    expect(await recoverReadableLylProject(zipSync({ "readme.txt": strToU8("nope") }))).toBeNull();
    // Truncated zip
    const valid = await exportLylProject(exportInput([makeShape("box", "b1")]));
    expect(await recoverReadableLylProject(valid.subarray(0, Math.floor(valid.byteLength / 2)))).toBeNull();
    // Unsafe asset path traversal
    const unsafePath = await repack(valid, (_files, doc) => {
      doc.assets.push({
        id: "evil",
        kind: "image",
        path: "../evil.png",
        mediaType: "image/png",
        byteLength: 4,
        sha256: "0".repeat(64),
      });
    });
    expect(await recoverReadableLylProject(unsafePath)).toBeNull();
    // Future formatVersion
    const futureVersion = await repack(valid, (_files, doc) => {
      (doc as unknown as { formatVersion: number }).formatVersion = 999;
    });
    expect(await recoverReadableLylProject(futureVersion)).toBeNull();
  });

  it("formats missing-body count, names, and dropped history steps in the recovery notice", () => {
    const named = recoveredLylProjectNotice({
      missingBodies: [{ objectId: "a", name: "Broken gear" }, { objectId: "b", name: "Broken lid" }],
      droppedHistorySteps: 2,
      droppedAttachments: 0,
    });
    expect(named).toContain("2");
    expect(named).toContain('"Broken gear"');
    expect(named).toContain('"Broken lid"');
    expect(named).toContain("2 unreadable history steps");

    const unnamed = recoveredLylProjectNotice({
      missingBodies: [{ objectId: "a" }],
      droppedHistorySteps: 0,
      droppedAttachments: 1,
    });
    expect(unnamed).toContain("1 unreadable body");
    expect(unnamed).toContain("1 unreadable attachment");
  });
});
