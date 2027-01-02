import { describe, expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const brickAsset = libraryShapeAssets.find((asset) => asset.id === "brick")!;
const brick = (fields: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(brickAsset, { x: 0, z: 0 }), ...fields }) as WorkplaneShape;

describe("audit gp57-16: idleSettingNote reports brickPlayBore/brickPlayPins: 0 when inapplicable", () => {
  it("reports brickPlayBore: 0 and brickPlayPins: 0 on a 1x1 brick without tubes or pins", () => {
    const oneByOne = brick({ id: "b1", brickLength: 1, brickWidth: 1 });
    expect(idleSettingNote("create_shape", { brickPlayBore: 0 }, { object: { id: "b1", kind: "brick" } }, [oneByOne]))
      .toContain("brickPlayBore had no effect");
    expect(idleSettingNote("update_object", { brickPlayPins: 0 }, { object: { id: "b1", kind: "brick" } }, [oneByOne]))
      .toContain("brickPlayPins had no effect");
  });

  it("stays silent when the brick actually has tubes/pins or when the parameter is omitted/null", () => {
    const oneByOne = brick({ id: "b1", brickLength: 1, brickWidth: 1 });
    const twoByTwo = brick({ id: "b2", brickLength: 2, brickWidth: 2 });
    const oneByTwo = brick({ id: "b3", brickLength: 2, brickWidth: 1 });
    expect(idleSettingNote("update_object", { brickPlayBore: null, brickPlayPins: null }, { object: { id: "b1", kind: "brick" } }, [oneByOne])).toBeNull();
    expect(idleSettingNote("update_object", { brickPlayBore: 0 }, { object: { id: "b2", kind: "brick" } }, [twoByTwo])).toBeNull();
    expect(idleSettingNote("update_object", { brickPlayPins: 0 }, { object: { id: "b3", kind: "brick" } }, [oneByTwo])).toBeNull();
  });
});
