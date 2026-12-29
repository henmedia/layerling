import { describe, expect, it } from "vitest";
import { isRenamedOwner, localIdBase } from "@/lib/localIds";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    ...extra,
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp42-03: cloneWorkplaneShapesWithFreshIds links and speed", () => {
  it("keeps supportRibFor and pinnedSelections on the box when a 1.217.0 lid on an ungrouped box precedes it", () => {
    const lid = makeBox("box-1-ungroup-aaa-lid-bbb", { lidFor: { body: "box-1-ungroup-aaa", options: {} as never } });
    const pin = makeBox("box-1-ungroup-aaa-hinge-pin-ccc");
    const box = makeBox("box-1-ungroup-aaa");
    const rib = makeBox("rib-1", { supportRibFor: "box-1" });
    const peer = makeBox("peer-1", {
      pinnedSelections: [{ key: "box-1|peer-1", ids: ["box-1", "peer-1"], axis: "x", value: 40 } as never],
    });

    const [cLid, cPin, cBox, cRib, cPeer] = cloneWorkplaneShapesWithFreshIds([lid, pin, box, rib, peer], "copy");
    expect(cLid.lidFor?.body).toBe(cBox.id);
    expect(cPin.id).not.toBe(cBox.id);
    expect(cRib.supportRibFor).toBe(localIdBase(cBox.id));
    expect(cPeer.pinnedSelections?.[0]?.ids).toEqual([cBox.id, cPeer.id].sort());
  });

  it("still allows a normal lid with its own base to own a support rib and pinned selection", () => {
    const box = makeBox("box-1");
    const lid = makeBox("box-1-lid-aaa-ungroup-bbb", { lidFor: { body: "box-1", options: {} as never } });
    const rib = makeBox("rib-on-lid", { supportRibFor: "box-1-lid-aaa" });
    const peer = makeBox("peer-1", {
      pinnedSelections: [{ key: "box-1-lid-aaa|peer-1", ids: ["box-1-lid-aaa", "peer-1"], axis: "x", value: 30 } as never],
    });

    const [cBox, cLid, cRib, cPeer] = cloneWorkplaneShapesWithFreshIds([box, lid, rib, peer], "copy");
    expect(cLid.lidFor?.body).toBe(cBox.id);
    expect(cRib.supportRibFor).toBe(localIdBase(cLid.id));
    expect(cPeer.pinnedSelections?.[0]?.ids).toEqual([cLid.id, cPeer.id].sort());
  });

  it("preserves link invariants across 200 random designs with groups, lids, inserts, ribs, fillers, molds, and histories", () => {
    const rand = mulberry32(4203);
    let lidChecked = 0;
    let historyChecked = 0;

    for (let trial = 0; trial < 200; trial += 1) {
      const boxBase = `box-${trial}`;
      const boxId = rand() < 0.5 ? `${boxBase}-ungroup-u${trial}` : boxBase;
      const box = makeBox(boxId);
      const lidId = rand() < 0.5 ? `${boxId}-lid-l${trial}` : `lid-${trial}`;
      const lid = makeBox(lidId, { lidFor: { body: rand() < 0.5 ? boxBase : boxId, options: {} as never } });
      const insert = makeBox(`ins-${trial}`, { insertFor: { body: boxId } as never });
      const rib = makeBox(`rib-${trial}`, { supportRibFor: boxBase });
      const fill = makeBox(`fill-${trial}`, {
        kind: "profileBar",
        profileBarType: "insert",
        profileBarFill: { of: boxBase, play: 0.2, bar: { width: 20, height: 20, web: 2, flange: 2, slot: 6 } },
      });

      const items: WorkplaneShape[] = rand() < 0.5 ? [lid, box, insert, rib, fill] : [box, lid, insert, rib, fill];
      const bundled = rand() < 0.4
        ? [makeBox(`grp-${trial}`, { groupedShapes: items })]
        : items;

      const withHistory = rand() < 0.5
        ? bundled.map((shape, idx) =>
            idx === 0
              ? {
                  ...shape,
                  edgeTreatmentHistory: [
                    {
                      feature: { id: `f-${trial}`, kind: "fillet", edgeIds: [1], amount: 1 },
                      before: makeBox(shape.id, shape.groupedShapes ? { groupedShapes: shape.groupedShapes } : {}),
                    } as never,
                  ],
                }
              : shape,
          )
        : bundled;

      const cloned = cloneWorkplaneShapesWithFreshIds(withHistory, "copy");
      const allLive: WorkplaneShape[] = [];
      const collectLive = (s: WorkplaneShape) => {
        allLive.push(s);
        s.groupedShapes?.forEach(collectLive);
      };
      cloned.forEach(collectLive);

      const liveIds = new Set(allLive.map((s) => s.id));
      const cBox = allLive.find((s) => !s.lidFor && !s.insertFor && !s.supportRibFor && !s.profileBarFill && !s.groupedShapes)!;
      const cLid = allLive.find((s) => s.lidFor)!;
      const cInsert = allLive.find((s) => s.insertFor)!;
      const cRib = allLive.find((s) => s.supportRibFor)!;
      const cFill = allLive.find((s) => s.profileBarFill)!;

      expect(cLid.lidFor?.body).toBe(cBox.id);
      expect(liveIds.has(cLid.lidFor!.body)).toBe(true);
      expect(cInsert.insertFor?.body).toBe(cBox.id);
      expect(cRib.supportRibFor).toBe(localIdBase(cBox.id));
      expect(cFill.profileBarFill?.of).toBe(cBox.id);
      expect(isRenamedOwner(cBox.id, localIdBase(cBox.id))).toBe(true);
      lidChecked += 1;

      if (cloned[0]?.edgeTreatmentHistory?.[0]) {
        historyChecked += 1;
        const before = cloned[0].edgeTreatmentHistory[0].before;
        expect(before.id).toBe(cloned[0].id);
      }
    }

    expect(lidChecked).toBe(200);
    expect(historyChecked).toBeGreaterThan(50);
  });
});
