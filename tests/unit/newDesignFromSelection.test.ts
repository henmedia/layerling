import { describe, expect, it } from "vitest";
import { withTheirLids } from "@/lib/bentTubeLid";
import { plateCenterX, plateCenterZ } from "@/lib/buildPlates";
import {
  buildDesignFromSelection,
  collectReferencedAssetIds,
  defaultSelectionDesignName,
  isPlusSelectionModifier,
  NEW_DESIGN_NAME_LIMIT,
  newDesignFromSelectionBodyKeys,
  planSelectionRemovalAfterCopy,
  selectProjectAssetsForShapes,
} from "@/lib/newDesignFromSelection";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

function makeAsset(id: string, name = `${id}.stl`): ProjectAsset {
  return {
    id,
    name,
    sourceFormat: "stl",
    mediaType: "model/stl",
    bytes: new Uint8Array([1, 2, 3]),
  };
}

function makeShape(overrides: Partial<WorkplaneShape> & { id: string }): WorkplaneShape {
  return {
    kind: "box",
    name: overrides.id,
    x: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 20,
    elevation: 0,
    rotation: 0,
    color: "#e06d53",
    ...overrides,
  };
}

describe("newDesignFromSelection", () => {
  it("returns null when nothing is selected or no ids match", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE };
    const shapes = [makeShape({ id: "a" })];

    expect(buildDesignFromSelection({ shapes, selectedIds: [], assets: [], workspace, snapGrid: 1 })).toBeNull();
    expect(buildDesignFromSelection({ shapes, selectedIds: ["missing"], assets: [], workspace, snapGrid: 1 })).toBeNull();
    expect(buildDesignFromSelection({ shapes: [], selectedIds: ["a"], assets: [], workspace, snapGrid: 1 })).toBeNull();
  });

  it("drops a label's slot together with its link when the bin is left out", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE };
    const label = makeShape({ id: "label", gridfinityLabelOf: "bin", gridfinityLabelShelf: "back", gridfinityLabelOwnText: "Washers" });
    const alone = buildDesignFromSelection({ shapes: [makeShape({ id: "bin" }), label], selectedIds: ["label"], assets: [], workspace, snapGrid: 1 });
    expect(alone!.shapes[0].gridfinityLabelOf).toBeUndefined();
    expect(alone!.shapes[0].gridfinityLabelShelf).toBeUndefined();
    expect(alone!.shapes[0].gridfinityLabelOwnText).toBeUndefined();
    const both = buildDesignFromSelection({ shapes: [makeShape({ id: "bin" }), label], selectedIds: ["bin", "label"], assets: [], workspace, snapGrid: 1 });
    expect(both!.shapes[1]).toMatchObject({ gridfinityLabelOf: "bin", gridfinityLabelShelf: "back", gridfinityLabelOwnText: "Washers" });
  });

  it("keeps only the selected bodies as they are, preserving positions, rotations, groups, bundles, holes, folders, hidden/locked flags, texts and edge treatments", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["", "Lid", "Base"],
      platesPerRow: 2,
    };
    const childMesh = makeShape({
      id: "child-mesh",
      x: 5,
      z: -3,
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: 1,
        sourceFormat: "stl",
        assetId: "asset-in-group",
      },
    });
    const groupShape = makeShape({
      id: "grp-1",
      x: 42,
      z: -18,
      elevation: 4,
      rotation: 35,
      rotationX: 10,
      color: "#3b82f6",
      listFolder: "Enclosure",
      groupedShapes: [childMesh, makeShape({ id: "child-hole", hole: true })],
    });
    const bundleShape = makeShape({
      id: "bnd-1",
      x: 240,
      z: 15,
      groupOperation: "bundle",
      hidden: true,
      locked: true,
      shapeLocked: true,
      listFolder: "Hardware",
      groupedShapes: [makeShape({ id: "bnd-part" })],
    });
    const textShape = makeShape({
      id: "txt-1",
      kind: "text",
      textValue: "Hello",
      textOutlines: { fontName: "Custom", version: 1, glyphs: {} } as unknown as WorkplaneShape["textOutlines"],
      edgeTreatments: [{ id: "et-1", kind: "fillet", amount: 1.5, edgeIds: ["e1"] }],
      edgeTreatmentHistory: [
        {
          feature: { id: "et-1", kind: "fillet", amount: 1.5, edgeIds: ["e1"] },
          before: makeShape({
            id: "txt-before",
            importedMesh: {
              positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
              baseWidth: 10,
              baseDepth: 10,
              baseHeight: 10,
              triangleCount: 1,
              sourceFormat: "step",
              assetId: "asset-in-edge-history",
            },
          }),
        },
      ],
    });
    const unselectedShape = makeShape({
      id: "unused-1",
      listFolder: "UnselectedFolder",
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: 1,
        sourceFormat: "stl",
        assetId: "asset-unused",
      },
    });

    const assets = [
      makeAsset("asset-in-group"),
      makeAsset("asset-unused"),
      makeAsset("asset-in-edge-history"),
    ];

    const result = buildDesignFromSelection({
      shapes: [groupShape, unselectedShape, bundleShape, textShape],
      selectedIds: ["grp-1", "bnd-1", "txt-1"],
      assets,
      workspace,
      snapGrid: 0.5,
    });

    expect(result).not.toBeNull();
    expect(result!.shapes.map((s) => s.id)).toEqual(["grp-1", "bnd-1", "txt-1"]);

    // Positions, rotations, flags, folders, groups, bundles, texts, edge treatments preserved
    expect(result!.shapes[0]).toMatchObject({
      x: 42,
      z: -18,
      elevation: 4,
      rotation: 35,
      rotationX: 10,
      color: "#3b82f6",
      listFolder: "Enclosure",
    });
    expect(result!.shapes[0].groupedShapes?.map((c) => c.id)).toEqual(["child-mesh", "child-hole"]);
    expect(result!.shapes[0].groupedShapes?.[1].hole).toBe(true);

    expect(result!.shapes[1]).toMatchObject({
      x: 240,
      z: 15,
      groupOperation: "bundle",
      hidden: true,
      locked: true,
      shapeLocked: true,
      listFolder: "Hardware",
    });

    expect(result!.shapes[2].textValue).toBe("Hello");
    expect(result!.shapes[2].textOutlines).toEqual(textShape.textOutlines);
    expect(result!.shapes[2].edgeTreatments).toHaveLength(1);
    expect(result!.shapes[2].edgeTreatmentHistory).toHaveLength(1);

    // Only assets referenced by the selected shapes (direct, nested group, edge treatment history)
    expect(result!.assets.map((a) => a.id)).toEqual(["asset-in-group", "asset-in-edge-history"]);

    // Workspace (only occupied build plates) and snap grid preserved, placement workplane reset to floor
    expect(result!.workspace.plates).toEqual(["", "Lid"]);
    expect(result!.workspace.platesPerRow).toBe(2);
    expect(result!.snapGrid).toBe(0.5);
    expect(result!.placementElevation).toBe(0);
    expect(result!.placementWorkplane.origin).toEqual({ x: 0, y: 0, z: 0 });

    // Source design objects and workspace are not shared mutably
    result!.shapes[0].x = 999;
    result!.workspace.plates![0] = "Mutated";
    expect(groupShape.x).toBe(42);
    expect(workspace.plates[0]).toBe("");
  });

  it("collectReferencedAssetIds and selectProjectAssetsForShapes prune unused assets", () => {
    const kept = makeShape({
      id: "kept",
      importedMesh: {
        positions: [],
        baseWidth: 1,
        baseDepth: 1,
        baseHeight: 1,
        triangleCount: 0,
        sourceFormat: "stl",
        assetId: "a1",
      },
    });
    const assets = [makeAsset("a1"), makeAsset("a2")];

    expect([...collectReferencedAssetIds([kept])]).toEqual(["a1"]);
    expect(selectProjectAssetsForShapes(assets, [kept]).map((a) => a.id)).toEqual(["a1"]);
    expect(selectProjectAssetsForShapes(assets, [makeShape({ id: "plain" })])).toEqual([]);
  });

  it("formats defaultSelectionDesignName and enforces the length limit", () => {
    expect(defaultSelectionDesignName("Gearbox", (n) => `${n} selection`, "Selection")).toBe("Gearbox selection");
    expect(defaultSelectionDesignName("   ", (n) => `${n} selection`, "Selection")).toBe("Selection");
    const longName = "A".repeat(100);
    const formatted = defaultSelectionDesignName(longName, (n) => `${n} selection`, "Selection");
    expect(formatted.length).toBe(NEW_DESIGN_NAME_LIMIT);
  });

  it("compacts a selection from plate 3 only onto plate 1 with no leftover plates or platesPerRow", () => {
    const unnamedWorkspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["First", "Second", ""],
      platesPerRow: 2,
    };
    const p3x = plateCenterX(unnamedWorkspace, 2);
    const p3z = plateCenterZ(unnamedWorkspace, 2);
    const bodyOn3 = makeShape({ id: "p3", x: p3x + 17, z: p3z - 9 });
    const bodyOn1 = makeShape({ id: "p1", x: 5, z: 5 });

    const unnamedResult = buildDesignFromSelection({
      shapes: [bodyOn1, bodyOn3],
      selectedIds: ["p3"],
      assets: [],
      workspace: unnamedWorkspace,
      snapGrid: 1,
    });

    expect(unnamedResult).not.toBeNull();
    expect(unnamedResult!.workspace.plates).toBeUndefined();
    expect(unnamedResult!.workspace.platesPerRow).toBeUndefined();
    expect(unnamedResult!.shapes).toHaveLength(1);
    expect(unnamedResult!.shapes[0].x).toBeCloseTo(17, 6);
    expect(unnamedResult!.shapes[0].z).toBeCloseTo(-9, 6);

    // A single occupied named plate keeps its name (matching normalizePlateNames) and drops platesPerRow
    const namedWorkspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["First", "Second", "Base"],
      platesPerRow: 2,
    };
    const namedResult = buildDesignFromSelection({
      shapes: [bodyOn1, bodyOn3],
      selectedIds: ["p3"],
      assets: [],
      workspace: namedWorkspace,
      snapGrid: 1,
    });

    expect(namedResult).not.toBeNull();
    expect(namedResult!.workspace.plates).toEqual(["Base"]);
    expect(namedResult!.workspace.platesPerRow).toBeUndefined();
    expect(namedResult!.shapes[0].x).toBeCloseTo(17, 6);
    expect(namedResult!.shapes[0].z).toBeCloseTo(-9, 6);
  });

  it("drops empty middle plates when selecting from plates 1 and 3, keeping plate names and relative spots", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["Main", "EmptyMiddle", "Spare"],
    };
    const p3x = plateCenterX(workspace, 2);
    const p3z = plateCenterZ(workspace, 2);
    const onPlate1 = makeShape({ id: "on-1", x: -12, z: 8 });
    const onPlate2 = makeShape({ id: "on-2", x: plateCenterX(workspace, 1) + 4, z: 0 });
    const onPlate3 = makeShape({ id: "on-3", x: p3x + 25, z: p3z - 14 });

    const result = buildDesignFromSelection({
      shapes: [onPlate1, onPlate2, onPlate3],
      selectedIds: ["on-1", "on-3"],
      assets: [],
      workspace,
      snapGrid: 1,
    });

    expect(result).not.toBeNull();
    expect(result!.workspace.plates).toEqual(["Main", "Spare"]);
    expect(result!.shapes[0].x).toBeCloseTo(-12, 6);
    expect(result!.shapes[0].z).toBeCloseTo(8, 6);
    const newPlate2X = plateCenterX(result!.workspace, 1);
    const newPlate2Z = plateCenterZ(result!.workspace, 1);
    expect(result!.shapes[1].x).toBeCloseTo(newPlate2X + 25, 6);
    expect(result!.shapes[1].z).toBeCloseTo(newPlate2Z - 14, 6);
  });

  it("compacts plates across rows when platesPerRow is set, keeping each body at its own spot", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["Row1A", "Row1B", "Row2A", "Row2B"],
      platesPerRow: 2,
    };
    const onPlate2 = makeShape({
      id: "on-2",
      x: plateCenterX(workspace, 1) + 11,
      z: plateCenterZ(workspace, 1) - 6,
    });
    const onPlate4 = makeShape({
      id: "on-4",
      x: plateCenterX(workspace, 3) - 19,
      z: plateCenterZ(workspace, 3) + 23,
    });

    const result = buildDesignFromSelection({
      shapes: [onPlate2, onPlate4],
      selectedIds: ["on-2", "on-4"],
      assets: [],
      workspace,
      snapGrid: 1,
    });

    expect(result).not.toBeNull();
    expect(result!.workspace.plates).toEqual(["Row1B", "Row2B"]);
    expect(result!.workspace.platesPerRow).toBe(2);

    // Plate 2 ("Row1B") becomes plate 1 (origin)
    expect(result!.shapes[0].x).toBeCloseTo(11, 6);
    expect(result!.shapes[0].z).toBeCloseTo(-6, 6);

    // Plate 4 ("Row2B", previously row 2 col 2) becomes plate 2 (row 1 col 2)
    expect(result!.shapes[1].x).toBeCloseTo(plateCenterX(result!.workspace, 1) - 19, 6);
    expect(result!.shapes[1].z).toBeCloseTo(plateCenterZ(result!.workspace, 1) + 23, 6);
  });

  it("keeps bentTubeLid.of linked when a U channel and its lid are taken together via withTheirLids (#3191)", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE };
    const channel = makeShape({ id: "u-chan", kind: "bentTube", bentTubeProfile: "uChannel" });
    const lid = makeShape({ id: "u-lid", kind: "bentTube", bentTubeProfile: "uChannel", bentTubeLid: { of: "u-chan", play: 0.2 } });
    const lockedChannel = makeShape({ id: "u-chan-2", kind: "bentTube", bentTubeProfile: "uChannel" });
    const lockedLid = makeShape({ id: "u-lid-2", kind: "bentTube", bentTubeProfile: "uChannel", locked: true, bentTubeLid: { of: "u-chan-2", play: 0.2 } });
    const shapes = [channel, lid, lockedChannel, lockedLid];

    // With Remove on: unlocked lid goes along with its channel and stays linked in the new design.
    const taken = withTheirLids(shapes, new Set(["u-chan", "u-chan-2"]));
    expect(taken.map((s) => s.id)).toEqual(["u-chan", "u-lid", "u-chan-2"]);
    const built = buildDesignFromSelection({
      shapes,
      selectedIds: taken.map((s) => s.id),
      assets: [],
      workspace,
      snapGrid: 1,
    })!;
    expect(built.shapes.map((s) => s.id)).toEqual(["u-chan", "u-lid", "u-chan-2"]);
    expect(built.shapes[1].bentTubeLid).toEqual({ of: "u-chan", play: 0.2 });

    // With Remove off: only the selected channel is copied; its lid is not pulled in.
    const copyOnly = buildDesignFromSelection({
      shapes,
      selectedIds: ["u-chan"],
      assets: [],
      workspace,
      snapGrid: 1,
    })!;
    expect(copyOnly.shapes.map((s) => s.id)).toEqual(["u-chan"]);
  });

  it("planSelectionRemovalAfterCopy removes copied channels with their lids, keeps lids of changed channels, and keeps changed/locked/new bodies (#3191)", () => {
    const channel = makeShape({ id: "u-chan", kind: "bentTube", bentTubeProfile: "uChannel" });
    const lid = makeShape({ id: "u-lid", kind: "bentTube", bentTubeProfile: "uChannel", bentTubeLid: { of: "u-chan", play: 0.2 } });
    const changedChannel = makeShape({ id: "u-chan-2", kind: "bentTube", bentTubeProfile: "uChannel", x: 50 });
    const lidOfChanged = makeShape({ id: "u-lid-2", kind: "bentTube", bentTubeProfile: "uChannel", bentTubeLid: { of: "u-chan-2", play: 0.2 } });
    const channelWithLockedLid = makeShape({ id: "u-chan-3", kind: "bentTube", bentTubeProfile: "uChannel", x: 100 });
    const newlyLockedLid = makeShape({ id: "u-lid-3", kind: "bentTube", bentTubeProfile: "uChannel", bentTubeLid: { of: "u-chan-3", play: 0.2 } });
    const alreadyLockedLid = makeShape({ id: "u-lid-locked", kind: "bentTube", bentTubeProfile: "uChannel", locked: true, bentTubeLid: { of: "u-chan", play: 0.2 } });
    const box = makeShape({ id: "box-1", x: 10 });
    const grp = makeShape({ id: "grp-1", groupedShapes: [makeShape({ id: "c1" }), makeShape({ id: "c2" })] });
    const bnd = makeShape({ id: "bnd-1", groupOperation: "bundle", groupedShapes: [makeShape({ id: "b1" })] });
    const gone = makeShape({ id: "gone-1" });

    const fp = (shape: WorkplaneShape) => JSON.stringify(shape);
    const copied = new Map<string, string>([
      [channel.id, fp(channel)],
      [lid.id, fp(lid)],
      [changedChannel.id, fp(changedChannel)],
      [lidOfChanged.id, fp(lidOfChanged)],
      [channelWithLockedLid.id, fp(channelWithLockedLid)],
      [newlyLockedLid.id, fp(newlyLockedLid)],
      [box.id, fp(box)],
      [grp.id, fp(grp)],
      [bnd.id, fp(bnd)],
      [gone.id, fp(gone)],
    ]);

    // While saving:
    // - changedChannel changed color (its lid lidOfChanged was untouched -> must stay with its channel!)
    // - newlyLockedLid became locked (its channel channelWithLockedLid was untouched -> channel removed, locked lid stays)
    // - box moved, bnd was locked, gone was already deleted, newShape was added, alreadyLockedLid was never copied.
    const movedBox = { ...box, x: 55 };
    const lockedBnd = { ...bnd, locked: true };
    const recoloredChannel = { ...changedChannel, color: "#00ff00" };
    const lockedLidNow = { ...newlyLockedLid, locked: true };
    const newShape = makeShape({ id: "added-later" });
    // Put lidOfChanged before recoloredChannel to prove order does not matter.
    const liveScene = [
      channel,
      lid,
      alreadyLockedLid,
      lidOfChanged,
      recoloredChannel,
      channelWithLockedLid,
      lockedLidNow,
      movedBox,
      grp,
      lockedBnd,
      newShape,
    ];

    const plan = planSelectionRemovalAfterCopy(
      liveScene,
      copied,
      fp,
      (shape) => Boolean(shape.locked || shape.shapeLocked),
    );

    expect(plan.removedIds).toEqual(["u-chan", "u-lid", "u-chan-3", "grp-1"]);
    expect(plan.keptChangedIds).toEqual(["u-lid-2", "u-chan-2", "u-lid-3", "box-1", "bnd-1"]);
    expect(plan.alreadyGoneIds).toEqual(["gone-1"]);
    expect(plan.remaining.map((s) => s.id)).toEqual([
      "u-lid-locked",
      "u-lid-2",
      "u-chan-2",
      "u-lid-3",
      "box-1",
      "bnd-1",
      "added-later",
    ]);
  });

  it("newDesignFromSelectionBodyKeys selects distinct truthful keys for every tick combination (#3191)", () => {
    expect(newDesignFromSelectionBodyKeys(false, false)).toEqual({
      kind: "default",
      one: "newFromSelection.bodyOne",
      many: "newFromSelection.body",
    });
    expect(newDesignFromSelectionBodyKeys(true, false)).toEqual({
      kind: "withEffect",
      one: "newFromSelection.countOne",
      many: "newFromSelection.count",
      effect: "newFromSelection.effectOpen",
    });
    expect(newDesignFromSelectionBodyKeys(false, true)).toEqual({
      kind: "withEffect",
      one: "newFromSelection.countOne",
      many: "newFromSelection.count",
      effect: "newFromSelection.effectRemove",
    });
    expect(newDesignFromSelectionBodyKeys(true, true)).toEqual({
      kind: "withEffect",
      one: "newFromSelection.countOne",
      many: "newFromSelection.count",
      effect: "newFromSelection.effectOpenRemove",
    });
  });

  it("isPlusSelectionModifier detects Shift, Ctrl and Cmd and ignores plain clicks (#3191)", () => {
    expect(isPlusSelectionModifier(undefined)).toBe(false);
    expect(isPlusSelectionModifier(null)).toBe(false);
    expect(isPlusSelectionModifier({ shiftKey: false, ctrlKey: false, metaKey: false })).toBe(false);
    expect(isPlusSelectionModifier({ shiftKey: true })).toBe(true);
    expect(isPlusSelectionModifier({ ctrlKey: true })).toBe(true);
    expect(isPlusSelectionModifier({ metaKey: true })).toBe(true);
  });
});
