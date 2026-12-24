import { afterEach, describe, expect, it } from "vitest";
import { newUChannelLid } from "@/lib/bentTubeLid";
import { cylinderToEllipsePatch } from "@/lib/cylinderToEllipse";
import { groupedShape } from "@/lib/editorBooleans";
import { changedPortOfScrewHoleGroup, portWithScrewHolesGroup } from "@/lib/editorPortScrewHoles";
import { layeredTextShape } from "@/lib/editorTextTags";
import { nameForNewGroup } from "@/lib/groupName";
import { placeRecutGroup } from "@/lib/groupThreadRecut";
import { honeycombReplacementParts } from "@/lib/honeycombMigration";
import { setLanguage } from "@/lib/i18n";
import { NAME_TAG_LAYERS } from "@/lib/nameTag";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets, typedNamePatch, withNameOf, withNewName } from "@/lib/shapeCatalog";
import { withCopyName, copyNamePatterns } from "@/lib/shapeCopyName";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/* A name handed from one body to another takes along what says where it comes from (GP33-88, cross-read). */
const made = (kind: string, more: object = {}): WorkplaneShape => ({
  ...makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((asset) => asset.kind === kind)!, { x: 0, z: 0 }), ...more,
});
const typed = (shape: WorkplaneShape, name: string): WorkplaneShape => ({ ...shape, ...typedNamePatch(shape, name) });
/** A box that a tool made a mesh of, still called "Box" in the language. */
const hollowed = (): WorkplaneShape => ({ ...made("box"), kind: "mesh", defaultNameOf: { kind: "box" } });

describe("a name handed over by hand", () => {
  afterEach(async () => { await setLanguage("en", false); });

  it("withNameOf takes name and marks of the source, and none of what the new body had", async () => {
    await setLanguage("de", false);
    const mesh = { ...made("sphere"), kind: "mesh" as const, name: "Group" };
    expect(displayShapeName(withNameOf(made("box"), mesh))).toBe("Quader");
    expect(displayShapeName(withNameOf(hollowed(), mesh))).toBe("Quader");
    expect(typedNamePatch(groupedShape([made("box"), made("port")])!, "D-Sub 9").nameTyped).toBeUndefined();
    expect(displayShapeName(withNameOf(typed(made("box"), "Box"), mesh))).toBe("Box");
    const stale = { ...mesh, name: "Sphere", nameTyped: true as const, defaultNameOf: { kind: "sphere" as const } };
    expect(displayShapeName(withNameOf(made("box"), stale))).toBe("Quader");
    expect(withNameOf({ ...made("box"), name: "Lid" }, stale)).toMatchObject({ name: "Lid" });
    expect(withNameOf({ ...made("box"), name: "Lid" }, stale).nameTyped).toBeUndefined();
    expect(withNewName(stale, "Lid").nameTyped ?? withNewName(stale, "Lid").defaultNameOf).toBeUndefined();
  });

  it("2: Make ellipse leaves a typed Cylinder alone", () => {
    expect(cylinderToEllipsePatch(typed(made("cylinder"), "Cylinder"))).toEqual({ kind: "ellipse" });
    expect(cylinderToEllipsePatch(made("cylinder"))).toEqual({ kind: "ellipse", name: "Ellipse" });
  });

  it("3: a new group shows the name its one named part was given, as it was typed", async () => {
    await setLanguage("de", false);
    const parts = [typed(made("box"), "Group"), made("cylinder")];
    const group = { ...groupedShape(parts)!, ...nameForNewGroup(parts, "Bundle") };
    expect(displayShapeName(group)).toBe("Group");
    expect(displayShapeName({ ...groupedShape(parts)!, ...nameForNewGroup([made("box"), made("cylinder")], "Group") })).toBe("Gruppe");
  });

  it("4: the copy of a typed name has a name of its own, without the marks", async () => {
    const copy = withCopyName(typed(made("box"), "Box"), ["Box"], copyNamePatterns());
    expect(copy.name).toBe("Box (copy)");
    expect(copy.nameTyped).toBeUndefined();
    const mesh = withCopyName({ ...hollowed(), name: "Holder" }, ["Holder"], copyNamePatterns());
    expect(mesh.defaultNameOf).toBeUndefined();
    expect(withCopyName(typed(made("box"), "Box"), [], copyNamePatterns(), true).nameTyped).toBe(true);
  });

  it("5: the lid of a U channel is called like the channel", async () => {
    await setLanguage("de", false);
    const tube = made("bentTube");
    const channel = { ...tube, bentTubeProfile: "uChannel" } as WorkplaneShape;
    expect(displayShapeName(newUChannelLid(channel, 0.2))).toBe(displayShapeName(channel));
    const named = typed(channel, channel.name);
    expect(named.nameTyped).toBe(true);
    expect(displayShapeName(newUChannelLid(named, 0.2))).toBe(channel.name);
  });

  it("a group cut again and an old honeycomb body too", async () => {
    await setLanguage("de", false);
    const recut = { ...groupedShape([made("box"), made("cylinder")])! };
    expect(displayShapeName(placeRecutGroup(recut, { ...recut, name: "Group", nameTyped: true }))).toBe("Group");
    const comb = honeycombReplacementParts({ ...made("box"), kind: "honeycomb", name: "Box", nameTyped: true, width: 60, depth: 60, height: 4 } as unknown as WorkplaneShape);
    expect(displayShapeName(comb!.body)).toBe("Box");
  });

  it("the opening of a socket grouped with its screw holes", async () => {
    await setLanguage("de", false);
    const port = typed(made("port", { width: 19.74, height: 11.18, cornerFillet: 0.5, portProfile: "dsub9", portClearance: 0 }), "Group");
    expect(displayShapeName(portWithScrewHolesGroup(port)!)).toBe("Group");
  });

  it("a socket switched to one without screw holes leaves the opening the name typed on it", async () => {
    await setLanguage("de", false);
    const size = { width: 19.74, height: 11.18, cornerFillet: 0.5, portProfile: "dsub9" as const, portClearance: 0 };
    const group = portWithScrewHolesGroup(made("port", size))!;
    const [opening, ...holes] = group.groupedShapes!;
    const renamed = { ...group, groupedShapes: [typed(opening, opening.name), ...holes] };
    expect(renamed.groupedShapes[0].nameTyped).toBe(true);
    const alone = changedPortOfScrewHoleGroup(renamed, { width: 30 })!;
    expect(alone.groupedShapes).toBeUndefined();
    expect(alone).toMatchObject({ name: opening.name, nameTyped: true });
    // A name typed on the group itself goes along with it.
    expect(changedPortOfScrewHoleGroup({ ...group, name: "Group", nameTyped: true }, { width: 30 })).toMatchObject({ name: "Group", nameTyped: true });
  });

  it("a name tag keeps a typed Text", async () => {
    await loadTextFonts();
    const text = typed(made("text"), "Text");
    expect(text.nameTyped).toBe(true);
    const tag = layeredTextShape({ ...text, text: "Anna" }, NAME_TAG_LAYERS, [], text.id, text);
    expect(tag).toMatchObject({ name: "Text", nameTyped: true });
    const plain = made("text");
    expect(layeredTextShape({ ...plain, text: "Anna" }, NAME_TAG_LAYERS, [], plain.id, plain).name).toBe("Anna");
    // Renamed, and back to one layer: what said that "Text" was typed is gone with that name, so the name goes with the words.
    const inner = tag.groupedShapes!.at(-1)!;
    expect(tag.groupedShapes!.some((layer) => layer.nameTyped)).toBe(false);
    const single = layeredTextShape({ ...inner, text: "Anna", nameTyped: true }, NAME_TAG_LAYERS.slice(0, 1), [], tag.id, { ...tag, name: "Anna", nameTyped: undefined });
    expect([single.name, single.nameTyped]).toEqual(["Anna", undefined]);
    expect(layeredTextShape({ ...single, text: "Bob" }, NAME_TAG_LAYERS.slice(0, 1), [], single.id, single, "Anna").name).toBe("Bob");
  });
});
