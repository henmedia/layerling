import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A part as text, to tell whether it was changed: without what opening a group gives it, a tiny rounding apart. */
function partAsText(part: WorkplaneShape): string {
  const { id: _id, locked: _locked, listFolder: _listFolder, ...own } = canonicalizeShape(part);
  return JSON.stringify(own, (key, value) => {
    if (typeof value === "number") return Math.round(value * 1e4) / 1e4 + 0;
    if (value === false) return undefined;
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).filter(([name]) => key !== "groupedShapes" || name !== "id").sort(([left], [right]) => (left < right ? -1 : 1)));
  });
}

/** Whether these are the parts the group has when it is opened, none of them changed. */
export function partsUntouched(group: WorkplaneShape, parts: readonly WorkplaneShape[]): boolean {
  const opened = ungroupedParts({ ...group, hidden: false }).map(partAsText).sort();
  if (opened.length !== parts.length) return false;
  return parts.map(partAsText).sort().every((part, index) => part === opened[index]);
}

/**
 * What a made group knows about itself and Done in Edit Bundle must not forget (Discussion #1692):
 * a name tag (`layeredText`) or icon tag (`layeredIcon`) bundle, a QR code (`qrCode`) or an SBC board
 * (`sbcBoard`) or a fan (`fan`) or a stepper motor (`stepperMotor`) or a folding handle (`foldingHandle`) or a French cleat (`frenchCleat`) or an energy chain (`energyChain`) or a tool insert (`toolInsert`, Discussion #2427). Built again from its parts without these, the group lost its card in the properties
 * panel and showed only the bundle's. The cards read their layers back from the parts, so a tag whose
 * parts no longer make a stack simply shows no card, as before. A linear rail and its carriage are not among them: they are
 * made anew whenever their box does not fit their settings, so with changed parts they are an ordinary group, or the
 * edit would be lost. With none changed (`partsUntouched`) the group itself comes back.
 */
export function groupMarksOf(original: WorkplaneShape): Pick<WorkplaneShape, "layeredText" | "layeredIcon" | "qrCode" | "sbcBoard" | "fan" | "stepperMotor" | "foldingHandle" | "frenchCleat" | "energyChain" | "toolInsert"> {
  const bundle = original.groupOperation === "bundle";
  return {
    ...(bundle && original.layeredText ? { layeredText: true } : {}),
    ...(bundle && original.layeredIcon ? { layeredIcon: true } : {}),
    ...(original.qrCode ? { qrCode: structuredClone(original.qrCode) } : {}),
    ...(original.sbcBoard ? { sbcBoard: structuredClone(original.sbcBoard) } : {}),
    ...(original.fan ? { fan: structuredClone(original.fan) } : {}),
    ...(original.stepperMotor ? { stepperMotor: structuredClone(original.stepperMotor) } : {}),
    ...(original.foldingHandle ? { foldingHandle: structuredClone(original.foldingHandle) } : {}),
    ...(original.frenchCleat ? { frenchCleat: structuredClone(original.frenchCleat) } : {}),
    ...(original.energyChain ? { energyChain: structuredClone(original.energyChain) } : {}),
    ...(original.toolInsert ? { toolInsert: structuredClone(original.toolInsert) } : {}),
  };
}

type GroupLinkKey =
  | "lidFor" | "insertFor" | "moldOf" | "supportRibFor" | "vasePartOf" | "surfaceFillOf" | "gridfinityKeyOf" | "gridfinityClipOf" | "gridfinityLabelOf" | "gridfinityLabelShelf" | "gridfinityLabelOwnText"
  | "breakawayBase" | "stencilBridge" | "finish" | "surfaceTexture" | "surfaceTextureLayers" | "edgeTreatmentHistory";

/**
 * What ties a group to other bodies, and its look, which Done in an opened group must not forget either
 * (Antigravity round 29): a lid engraved with its room labels is a group with `lidFor`, and without it the box no
 * longer knew its lid (a resize left it behind, the lid tool laid a second one on top). Likewise an insert, a mold
 * part, a support rib, a vase accessory and the finish. A body with its surface pattern as a part of its own keeps
 * its texture (so it can still be taken off) as long as it still has the same parts; with one taken out or added it is
 * a plain bundle.
 */
export function groupLinksOf(original: WorkplaneShape, partCount: number): Pick<WorkplaneShape, GroupLinkKey> {
  const patternBundle = Boolean(original.surfaceTexture && original.groupOperation === "bundle" && original.groupedShapes?.length)
    // With loose bricks one may be taken away or added: changing the texture then asks before it lays them anew.
    && (partCount === original.groupedShapes!.length || Boolean(original.edgeTreatmentHistory?.at(-1)?.feature.looseParts));
  return {
    ...(original.lidFor ? { lidFor: structuredClone(original.lidFor) } : {}),
    ...(original.insertFor ? { insertFor: structuredClone(original.insertFor) } : {}),
    ...(original.moldOf ? { moldOf: structuredClone(original.moldOf) } : {}),
    ...(original.supportRibFor ? { supportRibFor: original.supportRibFor } : {}),
    ...(original.vasePartOf ? { vasePartOf: original.vasePartOf } : {}),
    ...(original.surfaceFillOf ? { surfaceFillOf: original.surfaceFillOf } : {}),
    ...(original.gridfinityKeyOf ? { gridfinityKeyOf: original.gridfinityKeyOf } : {}),
    ...(original.gridfinityClipOf ? { gridfinityClipOf: original.gridfinityClipOf } : {}),
    ...(original.gridfinityLabelOf ? { gridfinityLabelOf: original.gridfinityLabelOf } : {}),
    ...(original.gridfinityLabelShelf ? { gridfinityLabelShelf: original.gridfinityLabelShelf } : {}),
    ...(original.gridfinityLabelOwnText ? { gridfinityLabelOwnText: original.gridfinityLabelOwnText } : {}),
    ...(original.breakawayBase ? { breakawayBase: original.breakawayBase } : {}),
    ...(original.stencilBridge ? { stencilBridge: original.stencilBridge } : {}),
    ...(original.finish ? { finish: structuredClone(original.finish) } : {}),
    ...(patternBundle ? {
      surfaceTexture: structuredClone(original.surfaceTexture),
      ...(original.surfaceTextureLayers?.length ? { surfaceTextureLayers: structuredClone(original.surfaceTextureLayers) } : {}),
      // Shared, not copied: the steps hold whole meshes and are never changed in place.
      ...(original.edgeTreatmentHistory?.length ? { edgeTreatmentHistory: original.edgeTreatmentHistory } : {}),
    } : {}),
  };
}

type GroupDeformKey =
  | "taperTopScale" | "taperBottomScale" | "taperTopWidth" | "taperTopDepth" | "taperBottomWidth" | "taperBottomDepth"
  | "extrudeTwist" | "extrudeTopOffsetX" | "extrudeTopOffsetZ"
  | "slopeEnd" | "slopeSide" | "slopeCurve" | "slopeFrom" | "sideDrop" | "sideCurve" | "narrowEnd" | "narrowSide" | "narrowCurve" | "narrowStart" | "narrowBoth";

/** Shape deformation settings carried over when an opened group or bundle is rebuilt on Done. */
export function groupDeformOf(original: WorkplaneShape): Pick<WorkplaneShape, GroupDeformKey> {
  return {
    ...(original.taperTopScale !== undefined ? { taperTopScale: original.taperTopScale } : {}),
    ...(original.taperBottomScale !== undefined ? { taperBottomScale: original.taperBottomScale } : {}),
    ...(original.taperTopWidth !== undefined ? { taperTopWidth: original.taperTopWidth } : {}),
    ...(original.taperTopDepth !== undefined ? { taperTopDepth: original.taperTopDepth } : {}),
    ...(original.taperBottomWidth !== undefined ? { taperBottomWidth: original.taperBottomWidth } : {}),
    ...(original.taperBottomDepth !== undefined ? { taperBottomDepth: original.taperBottomDepth } : {}),
    ...(original.extrudeTwist !== undefined ? { extrudeTwist: original.extrudeTwist } : {}),
    ...(original.extrudeTopOffsetX !== undefined ? { extrudeTopOffsetX: original.extrudeTopOffsetX } : {}),
    ...(original.extrudeTopOffsetZ !== undefined ? { extrudeTopOffsetZ: original.extrudeTopOffsetZ } : {}),
    ...(original.slopeEnd !== undefined ? { slopeEnd: original.slopeEnd } : {}),
    ...(original.slopeSide !== undefined ? { slopeSide: original.slopeSide } : {}),
    ...(original.slopeCurve !== undefined ? { slopeCurve: original.slopeCurve } : {}),
    ...(original.slopeFrom !== undefined ? { slopeFrom: original.slopeFrom } : {}),
    ...(original.sideDrop !== undefined ? { sideDrop: original.sideDrop } : {}),
    ...(original.sideCurve !== undefined ? { sideCurve: original.sideCurve } : {}),
    ...(original.narrowEnd !== undefined ? { narrowEnd: original.narrowEnd } : {}),
    ...(original.narrowSide !== undefined ? { narrowSide: original.narrowSide } : {}),
    ...(original.narrowCurve !== undefined ? { narrowCurve: original.narrowCurve } : {}),
    ...(original.narrowStart !== undefined ? { narrowStart: original.narrowStart } : {}),
    ...(original.narrowBoth !== undefined ? { narrowBoth: original.narrowBoth } : {}),
  };
}
