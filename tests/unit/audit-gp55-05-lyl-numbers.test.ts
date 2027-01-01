import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { beforeEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* Numbers of a damaged design file that every body has: how finely it is divided, and its height above the plate. */
const shapeOf = (kind: string) => makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!);

/** The body of a saved design whose setting `field` stands in the file as the text `written`. */
async function reopenedWith(kind: string, field: string, written: string) {
  const files = unzipSync(await exportLylProject({
    projectId: "p", projectName: "Numbers", createdAt: 1, modifiedAt: 2, shapes: [shapeOf(kind)], assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  }));
  const document = JSON.parse(strFromU8(files["project.json"]));
  document.states[0].nodes[0].definition[field] = "@@value@@";
  const text = JSON.stringify(document).replace("\"@@value@@\"", written);
  return (await importLylProject(zipSync({ ...files, "project.json": strToU8(text) }))).shapes[0];
}

describe("numbers of a damaged design file", () => {
  beforeEach(() => setLanguage("en"));

  it.each([["polygon", "sides", 2048], ["pyramid", "sides", 2048], ["cylinder", "segments", 128], ["sphere", "steps", 512]] as const)("a %s with endless %s is divided as finely as can be built", async (kind, field, most) => {
    for (const written of ["1e9", "1000000", "1e999"]) expect((await reopenedWith(kind, field, written))[field]).toBe(most);
    // What a design can have is kept as it is.
    for (const value of [3, 24, most / 2, most]) expect((await reopenedWith(kind, field, String(value)))[field]).toBe(value);
  });

  it.each([["polygon", "sides"], ["pyramid", "sides"], ["cylinder", "segments"], ["sphere", "steps"]] as const)("a %s with %s that is no number is divided as if none was set", async (kind, field) => {
    for (const written of ["\"1000000000\"", "[1000000000]", "{}", "true"]) expect((await reopenedWith(kind, field, written))[field]).toBeUndefined();
  });

  it("a height above the plate that is no number is read like a missing one, and the design opens", async () => {
    const missing = (await reopenedWith("box", "elevation", "null")).elevation;
    for (const written of ["\"x\"", "[]", "1e999", "{}"]) expect((await reopenedWith("box", "elevation", written)).elevation).toBe(missing);
    expect((await reopenedWith("box", "elevation", "-3.5")).elevation).toBe(-3.5);
  });

  it("says that a file is damaged where the shared list of its bodies is", () => {
    for (const message of ["State 'state-3' references a missing node", "Project has too many stored objects for the project format", "Duplicate state ID 'state-3'", "Duplicate asset ID 'a'", "Duplicate feature ID 'feature/b'", "Duplicate attachment ID 'c'"]) expect(localizedError(message)).toBe("The file is damaged or incomplete.");
  });

  it("names the asset whose path is no text", async () => {
    const files = unzipSync(await exportLylProject({
      projectId: "p", projectName: "Path", createdAt: 1, modifiedAt: 2, shapes: [shapeOf("box")], assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }));
    const document = JSON.parse(strFromU8(files["project.json"]));
    document.assets = [{ id: "a", kind: "source", path: 7, byteLength: 1, sha256: "0" }];
    await expect(importLylProject(zipSync({ ...files, "project.json": strToU8(JSON.stringify(document)) }))).rejects.toThrow("Asset 'a' has an unsafe or duplicate path");
  });
});
