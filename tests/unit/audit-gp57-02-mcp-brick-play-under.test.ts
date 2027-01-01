import { describe, expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const brick = (fields: Partial<WorkplaneShape>) =>
  ({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "brick")!), ...fields }) as WorkplaneShape;

const note = (shape: WorkplaneShape, params: Record<string, unknown>) =>
  idleSettingNote("create_shape", params, { object: { id: shape.id, kind: shape.kind } }, [shape]);

describe("audit gp57-02: MCP reports idle brickPlayUnder", () => {
  it("reports brickPlayUnder on bricks without underside grips", () => {
    expect(note(brick({ brickHollow: false, brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toContain("brickPlayUnder had no effect");
    expect(note(brick({ brickLength: 1, brickWidth: 1, brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toContain("brickPlayUnder had no effect");
    expect(note(brick({ brickType: "gear", brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toContain("brickPlayUnder had no effect");
  });

  it("reports brickPlayUnder on a pins-only brick when brickPlayPins already sets the pins", () => {
    expect(note(brick({ brickWidth: 1, brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toBeNull();
    expect(note(brick({ brickWidth: 1, brickPlayUnder: 0.1, brickPlayPins: 0.2 }), { brickPlayUnder: 0.1, brickPlayPins: 0.2 })).toContain("brickPlayUnder had no effect");
  });

  it("stays silent where brickPlayUnder acts (tubes, figure, studHoles)", () => {
    expect(note(brick({ brickWidth: 2, brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toBeNull();
    expect(note(brick({ brickType: "movingFigure", brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toBeNull();
    expect(note(brick({ brickType: "studHoles", brickPlayUnder: 0.1 }), { brickPlayUnder: 0.1 })).toBeNull();
  });
});
