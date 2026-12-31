import { describe, expect, it } from "vitest";
import { buildDesignFromSelection, withoutLinksOutside } from "@/lib/newDesignFromSelection";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#e06d53",
  x: 0,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
  rotation: 0,
  ...extra,
});

describe("Audit gp14-14: withoutLinksOutside preserves internal links inside edgeTreatmentHistory", () => {
  it("keeps internal links inside edgeTreatmentHistory[].before in withoutLinksOutside and buildDesignFromSelection while still dropping links to bodies left behind", () => {
    const body = box("box-1");
    const lid = box("lid-1", { lidFor: { body: "box-1", parts: ["box-1", "outside-part"], options: { clearance: 0.2 } } });
    const insert = box("ins-1", { insertFor: { body: "box-1" } });
    const rib = box("rib-1", { supportRibFor: "box-1" });
    const mold = box("mold-1", { moldOf: { master: "box-1", group: "mgrp-1", settings: {} } });
    const bin = box("bin-1", { kind: "gridfinity" });
    const label = box("lbl-1", { gridfinityLabelOf: "bin-1", gridfinityLabelShelf: "front", gridfinityLabelOwnText: "M3" });
    const outsideLid = box("outside-lid", { lidFor: { body: "left-behind", options: { clearance: 0.2 } } });

    const filletedGroup = box("grp-1", {
      edgeTreatments: [{ id: "et-1", kind: "fillet", amount: 1, edgeIds: ["e1"] }],
      edgeTreatmentHistory: [
        {
          id: "eth-1",
          feature: { id: "et-1", kind: "fillet", amount: 1, edgeIds: ["e1"] },
          before: box("grp-1", {
            groupedShapes: [body, lid, insert, rib, mold, bin, label, outsideLid],
          }),
        },
      ],
    });

    const [cleaned] = withoutLinksOutside([filletedGroup]);
    const children = cleaned.edgeTreatmentHistory![0].before.groupedShapes!;

    expect(children[1].lidFor).toEqual({ body: "box-1", parts: ["box-1"], options: { clearance: 0.2 } });
    expect(children[2].insertFor).toEqual({ body: "box-1" });
    expect(children[3].supportRibFor).toBe("box-1");
    expect(children[4].moldOf).toEqual({ master: "box-1", group: "mgrp-1", settings: {} });
    expect(children[6]).toMatchObject({ gridfinityLabelOf: "bin-1", gridfinityLabelShelf: "front", gridfinityLabelOwnText: "M3" });
    expect(children[7].lidFor).toBeUndefined();

    const payload = buildDesignFromSelection({
      shapes: [box("left-behind"), filletedGroup],
      selectedIds: [filletedGroup.id],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
    });
    const builtChildren = payload!.shapes[0].edgeTreatmentHistory![0].before.groupedShapes!;
    expect(builtChildren[1].lidFor?.body).toBe("box-1");
    expect(builtChildren[4].moldOf?.master).toBe("box-1");
    expect(builtChildren[7].lidFor).toBeUndefined();
  });

  it("ignores -bore- children when collecting id bases for supportRibFor", () => {
    const bore = box("box-1-bore-aaa");
    const rib = box("rib-1", { supportRibFor: "box-1" });
    const [, cleanedRib] = withoutLinksOutside([bore, rib]);
    expect(cleanedRib.supportRibFor).toBeUndefined();
  });

  it("keeps a lid's link to a box that was grouped and ungrouped since, and to no other lid or bore", () => {
    const lid = box("lid-1", { lidFor: { body: "box-1", options: { clearance: 0.2 } } });
    expect(withoutLinksOutside([box("box-1-ungroup-aaa"), lid])[1].lidFor?.body).toBe("box-1");
    for (const other of ["box-1-bore-aaa", "box-1-ungroup-aaa-lid-bbb", "box-2-ungroup-aaa"]) {
      expect(withoutLinksOutside([box(other), lid])[1].lidFor).toBeUndefined();
    }
    expect(withoutLinksOutside([box("box-1-ungroup-aaa", { lidFor: { body: "box-9", options: { clearance: 0.2 } } }), lid])[1].lidFor).toBeUndefined();
  });
});
