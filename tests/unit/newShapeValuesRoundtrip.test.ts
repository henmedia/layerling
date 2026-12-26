import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape, toolbarShapeAssets, type ShapeCustomization } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* A new bearing, pulley and thread hold how they are built in a value of their own: a design saved and opened again keeps it, or they would come back as before. */

const make = (id: string, x: number, custom: ShapeCustomization) =>
  makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!, { x, z: 0 }, custom);

const values = (shape: WorkplaneShape) => ({
  bearingV2: shape.bearingV2, pulleyV2: shape.pulleyV2, threadQuality: shape.threadQuality, threadQualityAuto: shape.threadQualityAuto,
});

async function reopened(shapes: WorkplaneShape[]) {
  const file = await exportLylProject({
    projectId: "p", projectName: "New", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
  return (await importLylProject(file)).shapes;
}

describe("a design with new bearings, pulleys and threads", () => {
  const bodies = () => [
    make("bearing", 0, { bearingOuterDiameter: 200, bearingBore: 150, bearingClearance: 0.1 }),
    make("pulley", 250, { teeth: 60, pulleyBearing: "608" }),
    make("thread", 350, { threadDiameter: 80, threadPitch: 3 }),
    make("thread", 450, { threadDiameter: 80, threadPitch: 3, threadQuality: 48 }),
  ];

  it("opens as it was saved", async () => {
    const before = bodies();
    expect(before.map(values)).toEqual([
      { bearingV2: true }, { pulleyV2: true }, { threadQuality: 96, threadQualityAuto: true }, { threadQuality: 48, threadQualityAuto: false },
    ]);
    const after = await reopened(before);
    expect(after.map(values)).toEqual(before.map(values));
    after.forEach((shape, index) => expect(JSON.stringify(meshForShape(shape))).toBe(JSON.stringify(meshForShape(before[index]))));
  });

  it("keeps them inside a group too", async () => {
    const parts = bodies();
    const group = sceneShape({ name: "Group", kind: "mesh", color: "#888888", x: 225, z: 0, width: 640, depth: 200, height: 20, groupedShapes: parts, groupBaseWidth: 640, groupBaseDepth: 200, groupBaseHeight: 20 });
    const [opened] = await reopened([group]);
    expect(opened.groupedShapes!.map(values)).toEqual(parts.map(values));
  });
});
