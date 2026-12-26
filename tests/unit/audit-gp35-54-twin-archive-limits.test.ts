import { unzipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, LYL_LIMITS, LYL_THUMBNAIL_FILE, withLylProjectName, withLylThumbnail } from "@/lib/lylProject";
import { localizedThrownError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Finding 4 (gp35-54): Twin re-packers withLylProjectName and withLylThumbnail must respect LYL_LIMITS.archiveBytes,
 * retry at level 6 when level 1 exceeds archiveBytes, fall back to original bytes (thumbnail) or throw a localized
 * project-too-large error (name/description) when still over the limit.
 */

function structuredPositions(step: number, count = 27_000): number[] {
  const out = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 9);
    const col = i % 9;
    out[i] = Math.round((Math.sin(row * 0.13 + step * 0.37) * 5 + Math.cos((row % 37) * 0.29 + col + step) * 2) * 100) / 100;
  }
  return out;
}

const body = (step: number): WorkplaneShape => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: structuredPositions(step), baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 3_000, sourceFormat: "json" },
}) as WorkplaneShape;

function pack(states: WorkplaneShape[][], compressionLevel: 1 | 6) {
  return exportLylProject({
    projectId: "twin-1", projectName: "Original", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[states.length - 1], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: states.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    compressionLevel,
  });
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

describe("Finding 4: withLylProjectName and withLylThumbnail enforce archiveBytes with level-6 retry", () => {
  const limits = LYL_LIMITS as { expandedBytes: number; archiveBytes: number };
  const originalLimits = { expandedBytes: limits.expandedBytes, archiveBytes: limits.archiveBytes };

  afterEach(() => {
    Object.assign(limits, originalLimits);
    forgetProjectPackingCaches();
  });

  it("retries at level 6 so renamed and thumbnailed level-6 files still open under archiveBytes", async () => {
    const states = Array.from({ length: 4 }, (_, step) => [body(step)]);
    forgetProjectPackingCaches();
    const at6 = await pack(states, 6);
    const at1 = await pack(states, 1);
    expect(at1.byteLength).toBeGreaterThan(at6.byteLength + 5_000);

    limits.archiveBytes = Math.floor((at6.byteLength + at1.byteLength) / 2);

    const renamed = await withLylProjectName(at6, "Renamed", "Updated description");
    expect(renamed.byteLength).toBeLessThanOrEqual(limits.archiveBytes);
    const openedRenamed = await importLylProject(renamed);
    expect(openedRenamed.projectName).toBe("Renamed");
    expect(openedRenamed.description).toBe("Updated description");

    const pictured = await withLylThumbnail(at6, PNG);
    expect(pictured.byteLength).toBeLessThanOrEqual(limits.archiveBytes);
    expect(unzipSync(pictured)[LYL_THUMBNAIL_FILE]).toEqual(PNG);
    const openedPictured = await importLylProject(pictured);
    expect(openedPictured.projectName).toBe("Original");
  });

  it("returns original bytes in withLylThumbnail and throws localized too-large error in withLylProjectName when level 6 still exceeds limits", async () => {
    const states = [[body(0)]];
    const at6 = await pack(states, 6);

    // Tight archiveBytes: original fits, adding an incompressible random payload pushes even level 6 over.
    const incompressible = new Uint8Array(4_096);
    for (let i = 0; i < incompressible.length; i += 1) incompressible[i] = (i * 131 + 17) ^ ((i * 37) >>> 2);
    limits.archiveBytes = at6.byteLength + 100;

    const keptOriginal = await withLylThumbnail(at6, incompressible);
    expect(keptOriginal === at6).toBe(true);
    expect(await importLylProject(keptOriginal)).toBeTruthy();

    // High-entropy description pushes even level 6 over tight archiveBytes -> localized error.projectTooLarge.
    let seed = 0x12345678;
    const denseDescription = Array.from({ length: 1_800 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return String.fromCharCode(33 + (seed % 90));
    }).join("");
    const archiveErr = await withLylProjectName(at6, "Renamed", denseDescription).then(() => null, (e: unknown) => e);
    expect(archiveErr).toBeInstanceOf(Error);
    expect(localizedThrownError(archiveErr)).toMatch(/too big to save/);

    // Tight expandedBytes -> localized error.projectTooLarge (not raw English EXPANDED_LIMIT_MESSAGE).
    limits.archiveBytes = originalLimits.archiveBytes;
    const expandedUnzipped = Object.values(unzipSync(at6)).reduce((sum, f) => sum + f.byteLength, 0);
    limits.expandedBytes = expandedUnzipped + 10;
    const expandedErr = await withLylProjectName(at6, "A much longer project name than before").then(() => null, (e: unknown) => e);
    expect(expandedErr).toBeInstanceOf(Error);
    expect(localizedThrownError(expandedErr)).toMatch(/too big to save/);
  });
});
