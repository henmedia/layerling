import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_SHELL_DIVIDERS, MAX_SHELL_GRID_CELLS, normalizeShellDividers, shellDividerCount, normalizeShellGrid, SHELL_GRID_FLOOR, shellGridEstimate, shellGridFloor, shellGridToolSettings } from "@/lib/shellGridLimits";
import { clampShellStackHeight } from "@/lib/shellStackLimits";
import { shellGridCells } from "@/lib/cadShellGrid";

describe("what the Gridfinity floor, the dividers and the stacking of a hollow box offer", () => {
  it("keeps the floor to whole cells, or none", () => {
    expect(normalizeShellGrid({ cells: 3.4, fit: true })).toEqual({ cells: 3, fit: true });
    expect(normalizeShellGrid({ cells: 0 })).toBeNull();
    expect(normalizeShellGrid({ cells: "x" })).toBeNull();
    expect(normalizeShellGrid(null)).toBeNull();
    expect(normalizeShellGrid({ cells: 1e6, fit: "yes" })).toEqual({ cells: MAX_SHELL_GRID_CELLS, fit: false });
    // Magnet and screw holes are kept only when switched on, and either makes the floor 2.4 mm thicker, once.
    expect(normalizeShellGrid({ cells: 2, magnets: true, screws: true })).toEqual({ cells: 2, fit: false, magnets: true, screws: true });
    expect(normalizeShellGrid({ cells: 2, screws: "yes" })).toEqual({ cells: 2, fit: false });
    expect(shellGridFloor({ screws: true })).toBeCloseTo(SHELL_GRID_FLOOR + 2.4, 6);
    expect(shellGridFloor({ magnets: true, screws: true })).toBeCloseTo(SHELL_GRID_FLOOR + 2.4, 6);
    expect(shellGridFloor(null)).toBeCloseTo(SHELL_GRID_FLOOR, 6);
  });

  it("keeps the floor to 12 x 12 cells on a box with room for more", () => {
    // A box 800 mm square has room for 19 cells a row; the floor keeps 12 of them in each direction.
    const square = [{ x: -400, z: -400 }, { x: 400, z: -400 }, { x: 400, z: 400 }, { x: -400, z: 400 }];
    const cells = shellGridCells(square, MAX_SHELL_GRID_CELLS);
    expect(cells).toHaveLength(144);
    expect(new Set(cells.map((cell) => cell.x)).size).toBe(12);
    expect(new Set(cells.map((cell) => cell.z)).size).toBe(12);
  });

  it("keeps the dividers to whole numbers up to the most", () => {
    expect(normalizeShellDividers({ x: 2, z: 0 })).toEqual({ x: 2, z: 0 });
    expect(normalizeShellDividers({ x: 0, z: 0 })).toBeNull();
    // Height and thickness as the Gridfinity compartments keep them: 0 or less is the full height, the thickness 0.8 to 3,
    // and the default 1.2 is not stored.
    expect(normalizeShellDividers({ x: 1, z: 0, height: 15, thickness: 2.4 })).toEqual({ x: 1, z: 0, height: 15, thickness: 2.4 });
    expect(normalizeShellDividers({ x: 1, z: 0, height: 0, thickness: 1.2 })).toEqual({ x: 1, z: 0 });
    expect(normalizeShellDividers({ x: 1, z: 0, height: -3, thickness: 9 })).toEqual({ x: 1, z: 0, thickness: 3 });
    expect(normalizeShellDividers({ x: 1, z: 0, thickness: 0.2 })).toEqual({ x: 1, z: 0, thickness: 0.8 });
    expect(normalizeShellDividers({ x: 99, z: -3 })).toEqual({ x: MAX_SHELL_DIVIDERS, z: 0 });
    expect(normalizeShellDividers(undefined)).toBeNull();
  });

  it("estimates the cells an inside holds from the box's size and wall", () => {
    // 100 x 80 with a 2 mm wall: 96 x 76 inside, 0.5 mm play: two cells along, one across.
    expect(shellGridEstimate(100, 80, 2)).toEqual({ columns: 2, rows: 1, max: 2 });
    expect(shellGridEstimate(30, 30, 2)).toEqual({ columns: 0, rows: 0, max: 0 });
    // 8 cells and a hair along an axis, wall included.
    expect(shellGridEstimate(2 * 1.5 + 4 * 42 + 0.5, 2 * 1.5 + 2 * 42 + 0.5, 1.5)).toEqual({ columns: 4, rows: 2, max: 8 });
  });

  it("keeps the collar's height to what is offered", () => {
    expect(clampShellStackHeight(0)).toBe(1);
    expect(clampShellStackHeight(99)).toBe(10);
    expect(clampShellStackHeight(3.04)).toBe(3);
    expect(clampShellStackHeight(Number.NaN)).toBe(3);
  });

  it("keeps the dividers as a loose insert, with a play of 0.05 to 1 mm, and without dividers a loose tray", () => {
    expect(normalizeShellDividers({ x: 1, z: 0, insert: true })).toEqual({ x: 1, z: 0, insert: true });
    expect(normalizeShellDividers({ x: 1, z: 0, insert: true, insertPlay: 0.4 })).toEqual({ x: 1, z: 0, insert: true, insertPlay: 0.4 });
    // The play it starts with is not stored, and what is asked for is held to what is offered.
    expect(normalizeShellDividers({ x: 1, z: 0, insert: true, insertPlay: 0.25 })).toEqual({ x: 1, z: 0, insert: true });
    expect(normalizeShellDividers({ x: 1, z: 0, insert: true, insertPlay: 9 })?.insertPlay).toBe(1);
    expect(normalizeShellDividers({ x: 1, z: 0, insert: true, insertPlay: 0 })?.insertPlay).toBe(0.05);
    expect(normalizeShellDividers({ x: 0, z: 2, insert: "yes", insertPlay: 0.4 })).toEqual({ x: 0, z: 2 });
    // Walls set by hand count as dividers.
    expect(normalizeShellDividers({ x: 0, z: 0, manual: true, walls: [{ dir: "x", at: 20, from: 0, to: 60 }], insert: true })?.insert).toBe(true);
    // Without any dividers the insert is a plain tray (Discussion #2193): kept, with its play and its height.
    expect(normalizeShellDividers({ x: 0, z: 0, insert: true })).toEqual({ x: 0, z: 0, insert: true });
    expect(normalizeShellDividers({ insert: true, insertPlay: 0.4, height: 12 })).toEqual({ x: 0, z: 0, insert: true, insertPlay: 0.4, height: 12 });
    expect(normalizeShellDividers({ x: 0, z: 0, scoops: [{ x: 10, z: 10, side: "front" }], insert: true })?.insert).toBe(true);
    // A tray's knob or grip bar (Discussion #2221): kept with the insert, its size where it is not the usual 16 mm, within 8 to 40.
    expect(normalizeShellDividers({ insert: true, insertKnob: "knob" })).toEqual({ x: 0, z: 0, insert: true, insertKnob: "knob" });
    expect(normalizeShellDividers({ insert: true, insertKnob: "bar", insertKnobSize: 12.26 })).toEqual({ x: 0, z: 0, insert: true, insertKnob: "bar", insertKnobSize: 12.3 });
    expect(normalizeShellDividers({ insert: true, insertKnob: "knob", insertKnobSize: 16 })).toEqual({ x: 0, z: 0, insert: true, insertKnob: "knob" });
    expect(normalizeShellDividers({ insert: true, insertKnob: "knob", insertKnobSize: 500 })?.insertKnobSize).toBe(40);
    expect(normalizeShellDividers({ insert: true, insertKnob: "knob", insertKnobSize: 1 })?.insertKnobSize).toBe(8);
    expect(normalizeShellDividers({ insert: true, insertKnob: "ring", insertKnobSize: 12 })).toEqual({ x: 0, z: 0, insert: true });
    expect(normalizeShellDividers({ x: 1, z: 0, insertKnob: "knob" })).toEqual({ x: 1, z: 0 });
    // The rails, their size and the front of a drawer (Discussion #2953).
    expect(normalizeShellDividers({ insert: true, insertRails: "under", insertRailSize: 4, insertFront: "bevel", insertKnob: "bow" })).toEqual({ x: 0, z: 0, insert: true, insertKnob: "bow", insertRails: "under", insertFront: "bevel" });
    for (const [asked, kept] of [[2, 2], [10, 10], [1, 2], [50, 10], [3.26, 3.3]]) expect(normalizeShellDividers({ insert: true, insertRails: "sides", insertRailSize: asked })?.insertRailSize).toBe(kept);
    expect(normalizeShellDividers({ insert: true, insertRails: "roof", insertRailSize: 3, insertFront: "round" })).toEqual({ x: 0, z: 0, insert: true });
    expect(normalizeShellDividers({ x: 1, z: 0, insertRails: "under", insertFront: "flat" })).toEqual({ x: 1, z: 0 });
    // Nothing at all is still nothing.
    expect(normalizeShellDividers({ x: 0, z: 0 })).toBeNull();
    expect(normalizeShellDividers({ x: 0, z: 0, insertPlay: 0.4 })).toBeNull();
    expect(shellDividerCount(null)).toBe(0);
    expect(shellDividerCount({ x: 0, z: 0 })).toBe(0);
    expect(shellDividerCount({ x: 2, z: 1 })).toBe(3);
    expect(shellDividerCount({ x: 2, z: 1, manual: true })).toBe(0);
    expect(shellDividerCount({ x: 0, z: 0, manual: true, walls: [{ dir: "x", at: 20, from: 0, to: 60 }] })).toBe(1);
    // Scoops and pockets stay stored beside it, for when the dividers are fixed again.
    expect(normalizeShellDividers({ x: 1, z: 1, insert: true, scoops: [{ x: 10, z: 10, side: "front" }] })).toMatchObject({ insert: true, scoops: [{ x: 10, z: 10, side: "front" }] });
  });

  it("keeps the floor's own magnet only with magnets on, and only what differs from a 6 x 2 in a round hole (Discussion #2987)", () => {
    expect(normalizeShellGrid({ cells: 2, magnets: true, magnet: { diameter: 5, height: 3, gap: 0, shape: "hex" } })).toEqual({ cells: 2, fit: false, magnets: true, magnet: { diameter: 5, height: 3, gap: 0, shape: "hex" } });
    expect(normalizeShellGrid({ cells: 2, magnets: true, magnet: { diameter: 6, height: 2, gap: 0.25, shape: "round" } })).toEqual({ cells: 2, fit: false, magnets: true });
    expect(normalizeShellGrid({ cells: 2, magnet: { diameter: 5 } })).toEqual({ cells: 2, fit: false });
    expect(normalizeShellGrid({ cells: 2, magnets: true, magnet: { diameter: "5", height: Number.NaN } })).toEqual({ cells: 2, fit: false, magnets: true });
    // Held to the Magnet pocket tool's limits.
    expect(normalizeShellGrid({ cells: 2, magnets: true, magnet: { diameter: 99, height: 0, gap: 9 } })?.magnet).toEqual({ diameter: 30, height: 0.5, gap: 0.5 });
  });

  it("makes the floor as thick as the magnet's hole needs, and no thinner than the screws' sink does (Discussion #2987)", () => {
    // 5 mm sockets, 1.2 mm closed, and the magnet's height with 0.4 mm over it.
    expect(shellGridFloor({ magnets: true, magnet: { height: 3 } })).toBeCloseTo(9.6, 6);
    expect(shellGridFloor({ magnets: true, magnet: { height: 1 } })).toBeCloseTo(7.6, 6);
    expect(shellGridFloor({ magnets: true, screws: true, magnet: { height: 1 } })).toBeCloseTo(8.6, 6);
    expect(shellGridFloor({ magnets: true, screws: true, magnet: { height: 3 } })).toBeCloseTo(9.6, 6);
    expect(shellGridFloor({ screws: true, magnet: { height: 3 } })).toBeCloseTo(8.6, 6);
  });

  it("opens the Hollow panel again with the magnet the body was hollowed with (Discussion #2987)", () => {
    const magnet = { diameter: 5, height: 3, gap: 0, shape: "hex" as const };
    expect(shellGridToolSettings({ cells: 4, magnets: true, magnet })).toEqual({ gridCells: 4, gridFit: false, gridMagnets: true, gridMagnet: magnet, gridScrews: false });
    expect(shellGridToolSettings({ cells: 2, fit: true, screws: true })).toEqual({ gridCells: 2, gridFit: true, gridMagnets: false, gridScrews: true });
    // From the history and from the Hollow button alike.
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("shellGridToolSettings(feature.shellGrid)");
    expect(editor).toContain("shellGridToolSettings(hollow.shellGrid)");
    // And on to the hollowing, from the panel and from hollow_object.
    expect(editor).toContain("fit: tool.gridFit, magnets: tool.gridMagnets, magnet: tool.gridMagnet, screws: tool.gridScrews");
    expect(editor).toContain("magnet: { diameter: params.gridMagnetDiameter, height: params.gridMagnetHeight, gap: params.gridMagnetGap, shape: params.gridMagnetShape }");
  });
});
