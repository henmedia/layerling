import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { unzipBoundedEntries } from "@/lib/boundedUnzip";
import { exportLylProject, importLylProject, inspectLylProjectPackage } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const BASE_BOX: WorkplaneShape = {
  id: "b0",
  name: "Box",
  kind: "box",
  color: "#0098c7",
  x: 0,
  z: 0,
  size: 10,
  width: 10,
  depth: 10,
  height: 10,
  rotation: 0,
  locked: false,
  hidden: false,
};

async function baseDocumentSkeleton() {
  const validZip = await exportLylProject({
    projectName: "GraphTest",
    createdAt: 1700000000000,
    modifiedAt: 1700000000000,
    shapes: [BASE_BOX],
    history: [],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: "1.0 mm",
    placementElevation: 0,
  });
  const files = unzipBoundedEntries(validZip);
  return JSON.parse(new TextDecoder().decode(files["project.json"])) as Record<string, unknown>;
}

describe("audit gp23-08: lylProject DAG expansion limit and iterative traversal", () => {
  it("rejects exponential DAG history graphs before restore expands them", async () => {
    const baseDoc = await baseDocumentSkeleton();
    const depth = 22; // 2^22 = 4,194,304 expanded shapes from 23 nodes
    const nodes: unknown[] = [];
    for (let i = 0; i <= depth; i += 1) {
      const def = { ...BASE_BOX, id: `obj-${i}` };
      if (i === 0) {
        nodes.push({
          nodeId: "n0",
          objectId: "obj-0",
          objectType: "native",
          workplaneId: "base",
          definition: def,
          edgeTreatmentHistory: [{ id: "e0", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, beforeNodeId: "n1" }],
        });
      } else if (i < depth) {
        nodes.push({
          nodeId: `n${i}`,
          objectId: `obj-${i}`,
          objectType: "group",
          workplaneId: "base",
          definition: def,
          groupedShapeNodeIds: [`n${i + 1}`, `n${i + 1}`],
        });
      } else {
        nodes.push({ nodeId: `n${i}`, objectId: `obj-${i}`, objectType: "native", workplaneId: "base", definition: def });
      }
    }
    const dagDoc = { ...baseDoc, features: [], groups: [], sketches: [], exactCad: [], states: [{ id: "state-1", rootNodeIds: ["n0"], nodes }] };
    const dagZip = zipSync({ "project.json": strToU8(JSON.stringify(dagDoc)) });

    await expect(inspectLylProjectPackage(dagZip, { bounded: true })).rejects.toThrow(/too many objects/i);
    await expect(importLylProject(dagZip)).rejects.toThrow(/too many objects/i);
  });

  it("validates deep group chains and deep feature dependency chains without stack overflow", async () => {
    const baseDoc = await baseDocumentSkeleton();
    const chain = 12_000;
    const nodes: unknown[] = [];
    const features: unknown[] = [];
    for (let i = 0; i < chain; i += 1) {
      nodes.push({
        nodeId: `c${i}`,
        objectId: `co${i}`,
        objectType: i + 1 < chain ? "group" : "native",
        workplaneId: "base",
        definition: { ...BASE_BOX, id: `co${i}` },
        ...(i + 1 < chain ? { groupedShapeNodeIds: [`c${i + 1}`] } : {}),
      });
      features.push({
        id: `f${i}`,
        type: "group",
        outputObjectId: `co${i}`,
        inputObjectIds: i + 1 < chain ? [`co${i + 1}`] : [`co${i}`],
        dependsOnFeatureIds: i + 1 < chain ? [`f${i + 1}`] : [],
      });
    }
    const deepDoc = { ...baseDoc, features, groups: [], sketches: [], exactCad: [], states: [{ id: "state-1", rootNodeIds: ["c0"], nodes }] };
    const deepZip = zipSync({ "project.json": strToU8(JSON.stringify(deepDoc)) });

    const summary = await inspectLylProjectPackage(deepZip, { bounded: true });
    expect(summary.projectName).toBe("GraphTest");
  });

  it("still rejects cyclic group/history and feature dependencies with the expected messages", async () => {
    const baseDoc = await baseDocumentSkeleton();
    const cyclicGroupDoc = {
      ...baseDoc,
      features: [],
      groups: [],
      sketches: [],
      exactCad: [],
      states: [{
        id: "state-1",
        rootNodeIds: ["n0"],
        nodes: [
          { nodeId: "n0", objectId: "o0", objectType: "group", workplaneId: "base", definition: { ...BASE_BOX, id: "o0" }, groupedShapeNodeIds: ["n1"] },
          { nodeId: "n1", objectId: "o1", objectType: "group", workplaneId: "base", definition: { ...BASE_BOX, id: "o1" }, groupedShapeNodeIds: ["n0"] },
        ],
      }],
    };
    const cyclicGroupZip = zipSync({ "project.json": strToU8(JSON.stringify(cyclicGroupDoc)) });
    await expect(inspectLylProjectPackage(cyclicGroupZip, { bounded: true })).rejects.toThrow(/Cyclic group or history reference detected at 'n0'/);

    const cyclicFeatureDoc = {
      ...baseDoc,
      features: [
        { id: "f0", type: "group", outputObjectId: "b0", inputObjectIds: ["b0"], dependsOnFeatureIds: ["f1"] },
        { id: "f1", type: "group", outputObjectId: "b0", inputObjectIds: ["b0"], dependsOnFeatureIds: ["f0"] },
      ],
    };
    const cyclicFeatureZip = zipSync({ "project.json": strToU8(JSON.stringify(cyclicFeatureDoc)) });
    await expect(inspectLylProjectPackage(cyclicFeatureZip, { bounded: true })).rejects.toThrow(/Cyclic feature dependency detected at 'f0'/);
  });

  it("round-trips valid nested groups with edgeTreatmentHistory unchanged", async () => {
    const treated: WorkplaneShape = {
      ...BASE_BOX,
      id: "outer",
      groupedShapes: [{ ...BASE_BOX, id: "inner" }],
      edgeTreatmentHistory: [{
        id: "eh-1",
        createdAt: 1700000000000,
        feature: { kind: "fillet", amount: 1, edgeCount: 1 },
        before: { ...BASE_BOX, id: "before-outer", groupedShapes: [{ ...BASE_BOX, id: "before-inner" }] },
      }],
    };
    const zip = await exportLylProject({
      projectName: "ValidNested",
      createdAt: 1700000000000,
      modifiedAt: 1700000000000,
      shapes: [treated],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "1.0 mm",
      placementElevation: 0,
    });
    const restored = await importLylProject(zip);
    expect(restored.shapes).toHaveLength(1);
    expect(restored.shapes[0].groupedShapes?.map((s) => s.id)).toEqual(["inner"]);
    expect(restored.shapes[0].edgeTreatmentHistory?.[0].before.groupedShapes?.map((s) => s.id)).toEqual(["before-inner"]);
  });
});
