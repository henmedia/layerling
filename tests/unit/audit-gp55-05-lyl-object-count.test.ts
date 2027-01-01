import { expect, it } from "vitest";
import { exportLylProject, LYL_LIMITS } from "@/lib/lylProject";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* A design with more bodies than a package may hold was written without a word and then refused on opening. */
it("a design with more bodies than can be opened again is refused on saving", { timeout: 60_000 }, async () => {
  const shapes = Array.from({ length: LYL_LIMITS.objectsPerState + 1 }, (_, index) => ({
    id: `b${index}`, name: "Box", kind: "box" as const, color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
  }));
  const error = await exportLylProject({
    projectId: "p", projectName: "Many", createdAt: 1, modifiedAt: 2, shapes, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  }).then(() => null, (reason: Error) => reason);
  expect(error?.message).toMatch(/project file limit/);
  setLanguage("en");
  expect(localizedError(error!.message)).not.toMatch(/Technical detail/);
});
