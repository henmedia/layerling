// The tests of lylNodePool.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 5, 6]);
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, inspectLylProjectPackage, lylPackageFitsItsDirectory, packagedDesignParts, recoverReadableLylProject, withLylProjectName, withLylThumbnail } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Format version 7 (Discussion #3224): the states of a long history share one list of nodes, so a body that a step did
 * not change is written once. What comes back must be what a plain package gives.
 */

// Long names make the states long enough for the pool without thousands of bodies.
const box = (index: number, x = index): WorkplaneShape => ({
  id: `box-${index}`, name: `${index} ${"n".repeat(1500)}`, kind: "box", color: "#12a4cc", x, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
});

const group = (): WorkplaneShape => ({ ...box(900), id: "group-1", kind: "box", groupedShapes: [box(901), box(902)] });

function design(steps: number, bodies = 100) {
  const base = [...Array.from({ length: bodies }, (_, index) => box(index)), group()];
  // Every step moves one body; the rest stays as it was.
  const history = Array.from({ length: steps }, (_, step) => editorHistoryEntry(base.map((shape, index) => (index === step % bodies ? { ...shape, x: 500 + step } : shape)), [], [], undefined, 1_700_000_000_000 + step));
  return { shapes: history[steps - 1].shapes, history, historyIndex: steps - 1 };
}

const exported = (input: ReturnType<typeof design>) => exportLylProject({
  projectId: "pool",
  projectName: "Pool",
  createdAt: 1_700_000_000_000,
  modifiedAt: 1_700_000_100_000,
  ...input,
  assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
});

const projectJson = (bytes: Uint8Array) => JSON.parse(strFromU8(unzipSync(bytes)["project.json"]));

function expectSameDesign(restored: { shapes: WorkplaneShape[]; history: Array<{ shapes: WorkplaneShape[] }> }, input: ReturnType<typeof design>, steps = input.history.length) {
  expect(restored.history).toHaveLength(steps);
  restored.history.forEach((entry, index) => {
    const before = input.history[input.history.length - steps + index].shapes;
    expect(entry.shapes.map((shape) => [shape.id, shape.x, shape.groupedShapes?.map((part) => part.id)])).toEqual(before.map((shape) => [shape.id, shape.x, shape.groupedShapes?.map((part) => part.id)]));
  });
}

describe("a long history shares one list of nodes (format version 7)", () => {
  it("writes each different node once and reads every state back", { timeout: 60_000 }, async () => {
    forgetProjectPackingCaches();
    const input = design(60);
    const bytes = await exported(input);
    const document = projectJson(bytes);
    expect(document.formatVersion).toBe(7);
    expect(document.minimumReaderVersion).toBe(7);
    // 103 nodes at the start and one new one per step.
    expect(document.nodePool.length).toBeLessThan(200);
    expect(document.states).toHaveLength(60);
    expect(typeof document.states[0].nodes[0]).toBe("number");
    expectSameDesign(await importLylProject(bytes), input);
    const current = await importLylProject(bytes, { currentStateOnly: true });
    expect(current.shapes.map((shape) => shape.x)).toEqual(input.shapes.map((shape) => shape.x));
    // The second save takes every state from what was kept of the first, and writes the same.
    expect(projectJson(await exported(input))).toEqual(document);
  });

  it("leaves a short history and a single state as they were written before", async () => {
    forgetProjectPackingCaches();
    const short = projectJson(await exported(design(3, 5)));
    expect(short.formatVersion).toBe(2);
    expect(short.nodePool).toBeUndefined();
    expect(typeof short.states[0].nodes[0]).toBe("object");
    const single = projectJson(await exported(design(1, 3000)));
    expect(single.formatVersion).toBe(2);
    expect(single.nodePool).toBeUndefined();
  });

  it("refuses a state that points past the list, and the salvage keeps the rest", { timeout: 60_000 }, async () => {
    forgetProjectPackingCaches();
    const input = design(60);
    const files = unzipSync(await exported(input));
    const document = JSON.parse(strFromU8(files["project.json"]));
    // In the current state, the first body of its list.
    const current = document.states.find((state: { id: string }) => state.id === document.sceneStateId);
    current.nodes[current.nodes.indexOf(Math.min(...current.nodes))] = 1_000_000;
    const damaged = zipSync({ ...files, "project.json": strToU8(JSON.stringify(document)) });
    await expect(importLylProject(damaged)).rejects.toThrow(/missing node/);
    expect((await recoverReadableLylProject(damaged))!.project.shapes).toHaveLength(input.shapes.length - 1);
  });

  it("salvages around a node with a broken list, refuses overlarge nodes, and names a newer format", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    const input = design(60);
    const files = unzipSync(await exported(input));
    const changed = (change: (document: any) => void) => {
      const document = JSON.parse(strFromU8(files["project.json"]));
      change(document);
      return zipSync({ ...files, "project.json": strToU8(JSON.stringify(document)) });
    };
    const broken = changed((document) => {
      const current = document.states.find((state: { id: string }) => state.id === document.sceneStateId);
      document.nodePool[current.nodes.find((index: number) => document.nodePool[index].definition.id === "box-7")].groupedShapeNodeIds = "broken";
    });
    expect((await recoverReadableLylProject(broken))!.project.shapes).toHaveLength(input.shapes.length - 1);
    const huge = changed((document) => {
      for (const node of document.nodePool) for (let key = 0; key < 2000; key += 1) node.definition[`k${key}`] = 0;
    });
    await expect(importLylProject(huge)).rejects.toThrow(/too many stored objects/);
    // Settings that are no object are not taken apart: a text would be copied letter by letter for each state that lists it.
    const text = changed((document) => {
      document.nodePool.find((node: { definition: { id: string } }) => node.definition.id === "box-7").definition = "x".repeat(20_000);
    });
    await expect(importLylProject(text)).rejects.toThrow(/definition must be an object/);
    expect((await recoverReadableLylProject(text))!.project.shapes).toHaveLength(input.shapes.length - 1);
    const newer = changed((document) => {
      document.formatVersion = document.minimumReaderVersion = 8;
      document.nodePool = {};
    });
    await expect(importLylProject(newer, { currentStateOnly: true })).rejects.toThrow(/requires a newer layerling/);
  });

  it("says a history of more stored objects than a reader restores is too large, so it is saved with fewer steps", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    await expect(exported(design(300, 700))).rejects.toThrow(/64 MB project file limit/);
  });
});

/** A picture of one's own and much paint: both are kept in files, which the pooled nodes point to. */
const picture = { width: 64, height: 64, data: Buffer.from(Uint8Array.from({ length: 4096 }, (_, index) => (index * 31) & 255)).toString("base64") };
const texture = { pattern: "image", image: "own", imageOwn: picture, depth: 0.6 };
const paint = Array.from({ length: 2 }, (_, stroke) => ({ mode: "faces", color: "#ff0000", size: [20, 10, 20], faces: Array.from({ length: 20_000 }, (_, index) => [index * 4 + stroke, 1]).flat(), faceCount: 80_000 }));

it("gives every state of a pooled package as that state saved by itself would", { timeout: 120_000 }, async () => {
  forgetProjectPackingCaches();
  const rich = {
    ...box(700),
    paint,
    surfaceTexture: texture,
    surfaceTextureLayers: [texture],
    edgeTreatmentHistory: [{ id: "step-1", createdAt: 1, feature: { kind: "surfaceTexture", amount: 0.6, edgeCount: 0, surfaceTexture: texture }, before: box(700) }],
  } as unknown as WorkplaneShape;
  const nested: WorkplaneShape = { ...box(800), id: "outer", groupedShapes: [{ ...box(801), id: "inner", groupedShapes: [box(802), rich] }, box(803)] };
  const filler = Array.from({ length: 100 }, (_, index) => box(index));
  const history = Array.from({ length: 60 }, (_, step) => editorHistoryEntry(
    [...filler.map((shape, index) => (index === step ? { ...shape, x: 500 + step } : shape)), nested],
    [], [{ id: `note-${step % 3}`, x: 1, y: 2, z: 3, text: `note ${step % 3}` } as never], undefined, 1_700_000_000_000 + step));
  const input = { shapes: history[59].shapes, history, historyIndex: 59, notes: history[59].notes };
  const bytes = await exported(input);
  expect(projectJson(bytes).formatVersion).toBe(7);
  const restored = await importLylProject(bytes);
  for (const index of [0, 1, 30, 58, 59]) {
    const alone = await exported({ shapes: history[index].shapes, history: [history[index]], historyIndex: 0, notes: history[index].notes });
    expect(projectJson(alone).nodePool).toBeUndefined();
    const single = await importLylProject(alone);
    expect(JSON.stringify(restored.history[index].shapes)).toBe(JSON.stringify(single.history[0].shapes));
    expect(restored.history[index].notes).toEqual(single.history[0].notes);
  }
  // The other readers of a package.
  expect(await lylPackageFitsItsDirectory(bytes)).toBe(true);
  await inspectLylProjectPackage(bytes);
  expect((await packagedDesignParts(bytes))!.notes).toHaveLength(1);
  const renamed = await withLylProjectName(bytes, "Renamed");
  expect(projectJson(renamed).nodePool).toEqual(projectJson(bytes).nodePool);
  const pictured = await withLylThumbnail(renamed, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  expect((await importLylProject(pictured)).history).toHaveLength(60);
});
