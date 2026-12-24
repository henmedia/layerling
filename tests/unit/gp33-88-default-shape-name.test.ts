import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { nameForNewGroup } from "@/lib/groupName";
import { describeHistoryStep } from "@/lib/historyStepDescription";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { historyStepText } from "@/lib/historyStepText";
import { LANGUAGES, setLanguage } from "@/lib/i18n";
import { withCopyName, copyNamePatterns } from "@/lib/shapeCopyName";
import {
  displayShapeName, hasOwnShapeName, keepDefaultName, keepDefaultNames, libraryShapeAssets, makeShapeFromAsset, renamedShapeName,
  shapeAssetLabel, toolbarShapeAssets, typedNamePatch, washerAsset,
} from "@/lib/shapeCatalog";
import { surfaceTexturedShape } from "@/lib/surfaceTextureShape";
import { SURFACE_TEXTURE_DEFAULTS } from "@/lib/surfaceTexture";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const box = toolbarShapeAssets.find((asset) => asset.kind === "box")!;
const TRIANGLES = [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 0, 10, 0, 10, 0];
/** A body as a tool leaves it that lists its fields one by one: a mesh under the same id and name. */
const asMesh = (shape: WorkplaneShape): WorkplaneShape => ({
  id: shape.id, name: shape.name, kind: "mesh", color: shape.color, x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
  importedMesh: { positions: TRIANGLES, baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 4, sourceFormat: "json" },
}) as WorkplaneShape;
const committed = (shape: WorkplaneShape, made = asMesh(shape)) => keepDefaultNames([shape], [made])[0];

describe("a default name through the tools (GP33-88)", () => {
  afterEach(async () => { await setLanguage("en", false); });

  it("stays the translated default name for every shape of the library in every language", async () => {
    const assets = [...toolbarShapeAssets, ...libraryShapeAssets].filter((asset) => asset.kind !== "ruler");
    const shapes = assets.map((asset) => makeShapeFromAsset(asset));
    const meshes = shapes.map((shape) => committed(shape));
    expect(shapes.length).toBeGreaterThan(60);
    for (const language of LANGUAGES) {
      await setLanguage(language, false);
      meshes.forEach((mesh, index) => {
        expect(displayShapeName(mesh), `${language} ${assets[index].id}`).toBe(displayShapeName(shapes[index]));
        expect(hasOwnShapeName(mesh), `${language} ${assets[index].id}`).toBe(hasOwnShapeName(shapes[index]));
      });
    }
    // Loads all the languages one after the other; on a busy machine more than the usual five seconds.
  }, 60_000);

  it("keeps the box's name with the surface texture, and in the parts of a group", async () => {
    await setLanguage("de", false);
    const shape = makeShapeFromAsset(box);
    expect(displayShapeName(surfaceTexturedShape(shape, TRIANGLES, SURFACE_TEXTURE_DEFAULTS)!)).toBe("Quader");
    const group = { ...asMesh(shape), id: "g", name: "Group", groupedShapes: [shape] } as WorkplaneShape;
    const stretched = { ...group, width: 20, groupedShapes: [asMesh(shape)] };
    expect(displayShapeName(keepDefaultNames([group], [stretched])[0].groupedShapes![0])).toBe("Quader");
    // Rounded at the plate, a box becomes a rounded box and is still the box that was named.
    expect(displayShapeName(committed(shape, { ...shape, kind: "roundedBox", cornerFillet: 2 }))).toBe("Quader");
  });

  it("keeps it for emptied names, washers and building parts, and through a second tool", async () => {
    await setLanguage("de", false);
    const emptied = { ...makeShapeFromAsset(box), name: "" };
    expect(displayShapeName(committed(emptied))).toBe("Quader");
    const washer = { ...makeShapeFromAsset(washerAsset), name: "", washer: true };
    expect(displayShapeName(committed(washer))).toBe(shapeAssetLabel(washerAsset));
    const once = committed(makeShapeFromAsset(box));
    expect(displayShapeName(committed(once))).toBe("Quader");
    const part = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "archPart")!), name: "Building part", archPartModel: "roof" };
    expect(displayShapeName(committed(part))).toBe(displayShapeName(part));
  });

  it("does not take it for a name somebody gave", async () => {
    await setLanguage("de", false);
    for (const name of ["Box", "Quader"]) {
      const mesh = committed({ ...makeShapeFromAsset(box), name });
      expect(hasOwnShapeName(mesh)).toBe(false);
      expect(nameForNewGroup([mesh], "Group").name).toBe("Group");
      expect(withCopyName(mesh, [name], copyNamePatterns()).name).toBe(name);
    }
  });

  it("keeps a typed name as typed in every language, English words too", async () => {
    await setLanguage("de", false);
    const shape = makeShapeFromAsset(box);
    expect(renamedShapeName(shape, "Box")).toBe("Box");
    const typed: WorkplaneShape = { ...shape, ...typedNamePatch(shape, " Box ") };
    // Only the mark tells the two apart: the rename must still count as a change.
    expect(workplaneShapesEqual(shape, typed)).toBe(false);
    const group = { ...asMesh(shape), name: "Group" };
    const typedGroup: WorkplaneShape = { ...group, ...typedNamePatch(group, "Group") };
    for (const language of LANGUAGES) {
      await setLanguage(language, false);
      expect(displayShapeName(typed)).toBe("Box");
      expect(displayShapeName(committed(typed))).toBe("Box");
      expect(displayShapeName(typedGroup)).toBe("Group");
      expect(hasOwnShapeName(committed(typed))).toBe(true);
    }
    await setLanguage("de", false);
    const step = describeHistoryStep(editorHistoryEntry([shape], [], []), editorHistoryEntry([typed], [], []));
    expect(historyStepText(step, 2)).toBe("Quader in Box umbenannt");
    // Another name needs no mark, and emptied the default name is back.
    expect(typedNamePatch(typed, "Deckel")).toEqual({ name: "Deckel" });
    expect(displayShapeName({ ...typed, ...typedNamePatch(typed, "") })).toBe("Quader");
    const marked = committed(shape);
    expect(displayShapeName({ ...marked, ...typedNamePatch(marked, "Box") })).toBe("Box");
    expect(displayShapeName({ ...marked, ...typedNamePatch(marked, "Lid"), ...typedNamePatch(marked, "") })).toBe("Quader");
  });

  it("leaves alone what carries no mark: saved designs, imports, names of another shape", async () => {
    await setLanguage("de", false);
    const mesh = asMesh(makeShapeFromAsset(box));
    expect(displayShapeName(mesh)).toBe("Box");
    expect(keepDefaultNames([mesh], [{ ...mesh, x: 5 }])[0]).toEqual({ ...mesh, x: 5 });
    const cylinder = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "cylinder")!), name: "Box" };
    expect(committed(cylinder)).toEqual(asMesh(cylinder));
    const lid = { ...makeShapeFromAsset(box), name: "Deckel" };
    expect(committed(lid)).toEqual(asMesh(lid));
    const same = [mesh, cylinder];
    expect(keepDefaultNames(same, same)).toBe(same);
    // A mark no program wrote refuses nothing.
    for (const mark of ["box", null, 7, {}, { kind: "constructor" }]) expect(displayShapeName({ ...mesh, defaultNameOf: mark } as unknown as WorkplaneShape)).toBe("Box");
    expect(keepDefaultName(lid, { ...asMesh(lid), name: "Box" })).toEqual({ ...asMesh(lid), name: "Box" });
  });

  it("is saved in the file and read again", async () => {
    await setLanguage("de", false);
    const shape = makeShapeFromAsset(box);
    const shapes = [{ ...committed(shape), id: "a" }, { ...shape, ...typedNamePatch(shape, "Box"), id: "b" }];
    const bytes = await exportLylProject({
      projectId: "p", projectName: "Names", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const read = await importLylProject(bytes);
    expect(read.shapes.map(displayShapeName)).toEqual(["Quader", "Box"]);
  });

  it("is kept by every step the editor writes, and set by both name fields", () => {
    const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const inspector = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    expect(editor).toContain("keepDefaultNames(shapesRef.current, keepListFolders(");
    expect(editor).toContain("const named = keepDefaultName(shape, result);");
    expect(editor).toContain("updateShape(id, shape ? typedNamePatch(shape, name) : { name });");
    expect(inspector).toContain("onUpdate(typedNamePatch(shape, name))");
  });
});
