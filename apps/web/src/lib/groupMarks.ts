import type { WorkplaneShape } from "@/types/layerling";

/**
 * What a made group knows about itself and Done in Edit Bundle must not forget (Discussion #1692):
 * a name tag (`layeredText`) or icon tag (`layeredIcon`) bundle, a QR code (`qrCode`) or an SBC board
 * (`sbcBoard`) or a fan (`fan`) or a stepper motor (`stepperMotor`) or a folding handle (`foldingHandle`) or a French cleat (`frenchCleat`) or an energy chain (`energyChain`) or a tool insert (`toolInsert`, Discussion #2427). Built again from its parts without these, the group lost its card in the properties
 * panel and showed only the bundle's. The cards read their layers back from the parts, so a tag whose
 * parts no longer make a stack simply shows no card, as before.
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
