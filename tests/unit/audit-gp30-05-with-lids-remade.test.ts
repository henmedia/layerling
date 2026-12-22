// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { lidLoosePartRole, remadeLidLoosePartIds, remadeLidLooseParts, remadeLidTurns } from "@/components/LayerlingEditor";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const part = (id: string, x: number, z: number, width: number, depth: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z, elevation: 0, width, depth, height: 10, ...extra });

describe("Audit gp30-05: withLidsRemade keeps loose-part roles and keeps gasket ring off the box", () => {
  it("wires role-based loose-part id matching, lidPanelAsk turns, and gasket box clearance in withLidsRemade", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("const withLidsRemade = useCallback(");
    const end = editor.indexOf("const withPartsRemade = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end);
    expect(block).toContain("remadeLidLoosePartIds(");
    expect(block).toContain("remadeLidTurns(");
    expect(block).toContain("remadeLidLooseParts(");
    expect(block).not.toContain("link.parts?.[index]");
  });

  it("matches loose-part ids by role without swapping gasket/pin/clips ids", () => {
    expect(lidLoosePartRole("box-1-gasket-abc")).toBe("gasket");
    expect(lidLoosePartRole("box-1-gasket-groove-abc")).toBeNull();
    expect(lidLoosePartRole("box-1-gasket-rim-abc")).toBeNull();
    expect(lidLoosePartRole("my-gasket-box-hinge-pin-abc")).toBe("hinge-pin");

    // 1. Adding a hinge pin beside an existing gasket preserves the gasket's id and gives the pin its own id
    const newPin = part("box-1-body-hinge-pin-new", 86, 40, 70, 2);
    const newClips = part("box-1-body-latch-clips-new", 86, -40, 20, 8);
    const newGasket = part("box-1-body-gasket-new", 170, 0, 76, 56);
    const addedPin = remadeLidLoosePartIds([newPin, newGasket], ["box-1-gasket-old"]);
    expect(addedPin.get(newGasket.id)).toBe("box-1-gasket-old");
    expect(addedPin.get(newPin.id)).toBe(newPin.id);

    // 2. Removing the pin from [pin, clips, gasket] preserves clips and gasket ids without shifting
    const removedPin = remadeLidLoosePartIds(
      [newClips, newGasket],
      ["box-1-hinge-pin-old", "box-1-latch-clips-old", "box-1-gasket-old"],
    );
    expect(removedPin.get(newClips.id)).toBe("box-1-latch-clips-old");
    expect(removedPin.get(newGasket.id)).toBe("box-1-gasket-old");

    // 3. Control: unchanged order or legacy ids with no role still reuse ids
    const unchanged = remadeLidLoosePartIds([newPin, newGasket], ["box-1-hinge-pin-old", "box-1-gasket-old"]);
    expect(unchanged.get(newPin.id)).toBe("box-1-hinge-pin-old");
    expect(unchanged.get(newGasket.id)).toBe("box-1-gasket-old");
    const legacy = remadeLidLoosePartIds([newPin, newGasket], ["legacy-0", "legacy-1"]);
    expect(legacy.get(newPin.id)).toBe("legacy-0");
    expect(legacy.get(newGasket.id)).toBe("legacy-1");
  });

  it("evaluates effective hinge turns via lidPanelAsk and keeps a turned gasket clear of the box", () => {
    // 1. Screw/slide/bayonet lids with leftover hinge:true/back do NOT turn; plug+hinge+back DOES turn
    expect(remadeLidTurns({ type: "screw", hinge: true, hingeSide: "back" })).toBe(false);
    expect(remadeLidTurns({ type: "slide", hinge: true, hingeSide: "back" })).toBe(false);
    expect(remadeLidTurns({ type: "plug", hinge: true, hingeSide: "back" })).toBe(true);
    expect(remadeLidTurns({ type: "plug", hinge: true, hingeSide: "left" })).toBe(false);
    expect(remadeLidTurns({ type: "plug", hinge: true, hingeSide: "back", stackTop: true })).toBe(false);

    // 2. Gasket ring stays beyond the lid when turning 180 deg around the lid would swing it onto the box
    const boxBounds = { minX: -40, maxX: 40, minZ: -30, maxZ: 30 };
    const place = { x: 86, z: 0 };
    const newPin = part("box-1-body-hinge-pin-new", 86, 40, 70, 2);
    const newGasket = part("box-1-body-gasket-new", 170, 0, 76, 56);
    const placedPin = part("box-1-hinge-pin-old", 86, 40, 70, 2);
    const placedGasket = part("box-1-gasket-old", 170, 0, 76, 56);
    const remade = remadeLidLooseParts([newPin, newGasket], [placedPin, placedGasket], new Set(), place, 180, boxBounds);
    expect(remade[0].z).toBeCloseTo(-40, 4);
    expect(remade[1].x).toBeCloseTo(170, 4);
    expect(remade[1].rotation).toBe(0);

    // 3. Control: when lid was moved far from the box and rotated 90 deg, gasket still rotates with it
    const farPlace = { x: 0, z: 160 };
    const farGasket = part("box-1-gasket-old", 84, 160, 76, 56);
    const remadeFar = remadeLidLooseParts([newGasket], [farGasket], new Set(), farPlace, 90, boxBounds);
    expect(remadeFar[0].x).toBeCloseTo(0, 4);
    expect(remadeFar[0].z).toBeCloseTo(76, 4);
  });
});
