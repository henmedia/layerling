import { describe, expect, it } from "vitest";
import { createLocalId, derivedLocalId } from "@/lib/localIds";
import { canonicalizeShape, relinkCrossBodyLinks } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function plainBox(id: string): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
  });
}

describe("Audit gp46-01: relinkCrossBodyLinks for lidFor.parts rejects split-off pieces", () => {
  it("relinks regrouped lid parts but never relinks to a piece split off a lid part", () => {
    const boxId = createLocalId("box");
    const gasketOrig = createLocalId("gasket");
    const gasketUngrouped = derivedLocalId(gasketOrig, "ungroup");
    const gasketRegrouped = derivedLocalId(gasketUngrouped, "ungroup");
    const gasketSplit = createLocalId(`${gasketUngrouped}-split-positive`);

    const box = plainBox(boxId);
    const lidWithPart = canonicalizeShape({
      ...plainBox(createLocalId("lid")),
      lidFor: { body: boxId, options: {}, parts: [gasketUngrouped] },
    });

    // Regrouped lid part must still relink.
    const relinked = relinkCrossBodyLinks([box, plainBox(gasketRegrouped), lidWithPart]);
    expect(relinked[2].lidFor?.parts).toEqual([gasketRegrouped]);

    // Split-off piece must NOT falsely relink as the lid part.
    const splitScene = [box, plainBox(gasketSplit), lidWithPart];
    const afterSplit = relinkCrossBodyLinks(splitScene);
    expect(afterSplit[2].lidFor?.parts).toEqual([gasketUngrouped]);
  });
});
