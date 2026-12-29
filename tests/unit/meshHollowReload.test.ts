import type { ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { meshForShape, type Vec3 } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { hollowedAsMesh, meshHollowPositions, meshHollowRoute } from "@/lib/meshHollow";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { shellNeedingRebuild, shellRebuildReference } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { asMesh, catalog, grooved, hollowed, initMeshHollowRuntime, meshBody, pebble, volumeOf, wallRange } from "./helpers/meshHollowFixtures";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await initMeshHollowRuntime();
});

describe("a textured body hollowed again after resize and reload", { timeout: 60_000 }, () => {
  it("is hollowed again at another size, also after saving and reloading", async () => {
    const body = grooved();
    const made = splitShapeFromWorldPositions(body, await hollowed(runtime, body, 2, ["top"]), body.id, body.name)!;
    const feature = { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const };
    const hollow: WorkplaneShape = { ...made, edgeResizeMode: "preserve", edgeTreatments: [feature], edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before: body, appliedFrame: edgeTreatmentAppliedFrame(made) }] };
    expect(hollowedAsMesh(hollow)).toBe(true);
    const loaded = (await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Grooves", createdAt: 1, modifiedAt: 2, shapes: [hollow], history: [editorHistoryEntry([hollow], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    for (const kept of [hollow, loaded]) {
      const stale = { ...kept, width: 30, depth: 30, size: 30, height: 28 };
      const entry = shellNeedingRebuild(stale)!;
      expect(entry.feature).toMatchObject({ kind: "shell", amount: 2, openings: "top" });
      const before = restoreShapeBeforeEdgeTreatment(stale, shellRebuildReference(stale, entry));
      expect(before.surfaceTexture?.pattern).toBe("grooves");
      expect(meshHollowRoute(before)).toBe("mesh");
      const outside = meshForShape(before);
      const top = Math.max(...outside.vertices.map((v) => v[1]));
      expect(top).toBeCloseTo(28, 3);
      const { min, max } = wallRange(outside, await hollowed(runtime, before, entry.feature.amount, ["top"]), (p) => p.y > top - 2.2);
      expect(min).toBeGreaterThan(2 * 0.995);
      expect(max).toBeLessThan(2 * 1.25);
    }
  });

  it("does not leave a side shut that was asked for open", async () => {
    // A bottle whose neck is thinner than two walls: hollowing its belly alone would look like nothing went wrong.
    const profile = [[0, 0], [20, 0], [20, 20], [6, 34], [6, 44], [0, 44]];
    const at = (n: number, step: number): Vec3 => [profile[n][0] * Math.cos((step * Math.PI) / 16), profile[n][1], profile[n][0] * Math.sin((step * Math.PI) / 16)];
    const positions: number[] = [];
    for (let n = 0; n < profile.length - 1; n++) for (let step = 0; step < 32; step++) {
      const [a, b, c, d] = [at(n, step), at(n + 1, step), at(n + 1, step + 1), at(n, step + 1)];
      if (n > 0) positions.push(...a, ...c, ...d);
      if (n < profile.length - 2) positions.push(...a, ...b, ...c);
    }
    const bottle = meshBody(positions);
    expect(volumeOf(runtime, meshForShape(bottle))).toBeGreaterThan(0);
    expect(await meshHollowPositions(bottle, 7, ["top"], {}, runtime)).toEqual({ tooThick: true });
    expect(await meshHollowPositions(bottle, 7, [], {}, runtime)).toHaveProperty("positions");
    expect(await meshHollowPositions(bottle, 2, ["top"], {}, runtime)).toHaveProperty("positions");
  });
});

describe("level by level before the grid", { timeout: 60_000 }, () => {
  it("takes the grid only where a body is not one outline from end to end", async () => {
    expect(await meshHollowPositions(asMesh(catalog("box")), 2, ["top"], { levels: true }, runtime)).toMatchObject({ onGrid: false });
    expect(await meshHollowPositions(pebble(), 2, [], { levels: true }, runtime)).toMatchObject({ onGrid: true });
    expect(await meshHollowPositions(grooved(), 2, ["top"], { levels: true }, runtime)).toMatchObject({ onGrid: true });
  });
});
