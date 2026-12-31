import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { missingForTool } from "@/components/workplane/SecondaryToolbar";
import { t } from "@/lib/i18n";
import { hasSeparableSketchOutlines, separatesBySketch } from "@/lib/sketchOutlineParts";
import { canUngroupSelection, hasGroupsInside } from "@/lib/ungroupAllLevels";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

const EDITOR_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
  "utf8",
);

function square(name: string, x: number, z: number, size: number) {
  const corners = [[x, z], [x + size, z], [x + size, z + size], [x, z + size]];
  const points: SketchPoint[] = corners.map(([px, pz], index) => ({ id: `${name}p${index}`, x: px, z: pz }));
  const segments: SketchSegment[] = points.map((point, index) => ({ id: `${name}s${index}`, startId: point.id, endId: points[(index + 1) % 4].id, kind: "line" }));
  return { points, segments };
}

function profileOf(...outlines: Array<{ points: SketchPoint[]; segments: SketchSegment[] }>): SketchProfile {
  return { points: outlines.flatMap((outline) => outline.points), segments: outlines.flatMap((outline) => outline.segments) };
}

function sketchBody(profile: SketchProfile, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "sketch-1",
    name: "Sketch",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    size: 100,
    width: 120,
    depth: 50,
    height: 10,
    rotation: 0,
    color: "#d41721",
    sketchOperation: "extrude",
    sketchProfile: profile,
    cadBrep: "brep",
    cadBrepFrame: { x: 60, z: 25, elevation: 0, width: 120, depth: 50, height: 10 },
    ...extra,
  } as WorkplaneShape;
}

function boxBody(id = "box-1", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: "Box",
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color: "#3b82f6",
    ...extra,
  } as WorkplaneShape;
}

function groupBody(id = "group-1", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    ...boxBody(id),
    groupedShapes: [boxBody("part-a"), boxBody("part-b")],
    ...extra,
  } as WorkplaneShape;
}

const twoOutlines = profileOf(square("a", 0, 0, 40), square("b", 80, 0, 30));
const threeOutlines = profileOf(square("a", 0, 0, 30), square("b", 60, 0, 30), square("c", 120, 0, 30));
const oneOutline = profileOf(square("a", 0, 0, 40));

describe("Ungroup for multi-outline sketch bodies (Discussion #3219)", () => {
  it("enables Ungroup for one unlocked extruded sketch body or hole with 2+ outlines", () => {
    const body = sketchBody(threeOutlines);
    const hole = sketchBody(twoOutlines, { id: "sketch-hole", hole: true });
    expect(separatesBySketch(body)).toBe(true);
    expect(canUngroupSelection([body])).toBe(true);
    expect(canUngroupSelection([hole])).toBe(true);
    // Ungroup all levels stays off for sketch bodies.
    expect(hasGroupsInside(body)).toBe(false);
    expect(hasGroupsInside(hole)).toBe(false);
  });

  it("keeps Ungroup off for single-outline, revolved, swept, filleted, stroked, locked, shape-locked, or multi-body non-group selections", () => {
    const multi = sketchBody(twoOutlines);
    expect(canUngroupSelection([sketchBody(oneOutline)])).toBe(false);
    expect(canUngroupSelection([sketchBody(twoOutlines, { sketchOperation: "revolve" })])).toBe(false);
    expect(canUngroupSelection([sketchBody(twoOutlines, { sketchOperation: "sweep" })])).toBe(false);
    expect(canUngroupSelection([sketchBody(twoOutlines, { edgeTreatments: [{ kind: "fillet", amount: 1, edgeCount: 1 }] })])).toBe(false);
    expect(canUngroupSelection([sketchBody({ ...twoOutlines, stroke: { width: 2 } as SketchProfile["stroke"] })])).toBe(false);
    expect(canUngroupSelection([sketchBody({ ...twoOutlines, keyring: { x: 5, z: 5, diameter: 4, border: 2 } as NonNullable<SketchProfile["keyring"]> })])).toBe(false);
    expect(canUngroupSelection([sketchBody({ ...twoOutlines, inset: { distance: 1, radius: 0 } })])).toBe(false);

    const locked = sketchBody(twoOutlines, { locked: true });
    const shapeLocked = sketchBody(twoOutlines, { shapeLocked: true });
    expect(canUngroupSelection([locked])).toBe(false);
    expect(canUngroupSelection([shapeLocked])).toBe(false);
    // Lock-ignoring predicate still recognizes them so tooltip/menu can name the lock.
    expect(hasSeparableSketchOutlines(locked)).toBe(true);
    expect(hasSeparableSketchOutlines(shapeLocked)).toBe(true);

    // Two selected bodies without a group: Ungroup stays off.
    expect(canUngroupSelection([multi, boxBody()])).toBe(false);
    expect(canUngroupSelection([multi, sketchBody(twoOutlines, { id: "sketch-2" })])).toBe(false);

    // A group together with a sketch body: Ungroup stays on (for the group only).
    expect(canUngroupSelection([groupBody(), multi])).toBe(true);
    // Normal groups and bundles stay unchanged.
    expect(canUngroupSelection([groupBody()])).toBe(true);
    expect(canUngroupSelection([groupBody("bundle-1", { groupOperation: "bundle" })])).toBe(true);
  });

  it("gives the right disabled tooltip for locked and shape-locked sketch bodies while leaving Paint's message unchanged", () => {
    const ungroupTool = { id: "ungroup", enabled: false, needs: "group" as const };
    const paintTool = { id: "paint", enabled: false, needs: "solid" as const };

    // Locked multi-outline sketch body names the padlock.
    expect(missingForTool(ungroupTool, false, {
      count: 1, locked: true, bodyLocked: false, hasGroup: false, hasSeparableSketch: true, isMesh: false, loftable: false,
    })).toBe(t("editor.needs.locked"));

    // Shape-locked multi-outline sketch body names the shape lock.
    expect(missingForTool(ungroupTool, false, {
      count: 1, locked: false, bodyLocked: true, hasGroup: false, hasSeparableSketch: true, isMesh: false, loftable: false,
    })).toBe(t("status.shapeLockRefused"));

    // Locked single-outline sketch body still asks for a group.
    expect(missingForTool(ungroupTool, false, {
      count: 1, locked: true, bodyLocked: false, hasGroup: false, hasSeparableSketch: false, isMesh: false, loftable: false,
    })).toBe(t("editor.needs.group"));

    // Paint on a multi-outline sketch body (e.g. a hole) must NOT say "ungroup it to paint its parts" (hasGroup stays false).
    expect(missingForTool(paintTool, false, {
      count: 1, locked: false, bodyLocked: false, hasGroup: false, hasSeparableSketch: true, isMesh: false, loftable: false,
    })).toBe(t("editor.needs.solid"));

    // Paint on a real group keeps its special message.
    expect(missingForTool(paintTool, false, {
      count: 1, locked: false, bodyLocked: false, hasGroup: true, hasSeparableSketch: false, isMesh: false, loftable: false,
    })).toBe(t("status.paintNeedsSolid"));
  });

  it("wires editor Ungroup, context menu, live selection, and MCP ungroup_objects hint", () => {
    // selectionHasGroup stays strictly about groups so Paint and other tools never mistake a sketch body for a group.
    const hasGroupLine = EDITOR_SOURCE.match(/const selectionHasGroup = [^\n]+/)?.[0] ?? "";
    expect(hasGroupLine).not.toContain("Sketch");

    // ungroupSelection delegates single multi-outline sketch bodies (when !allLevels) to the shared sketch separation helper.
    const ungroupStart = EDITOR_SOURCE.indexOf("const ungroupSelection = useCallback(");
    const ungroupEnd = EDITOR_SOURCE.indexOf("const ungroupSelected =", ungroupStart);
    const ungroupBody = EDITOR_SOURCE.slice(ungroupStart, ungroupEnd);
    expect(ungroupBody).toContain("!allLevels");
    expect(ungroupBody).toContain("separatesBySketch");
    expect(ungroupBody).toContain("separateSketchOutlines(");

    // separateSelectedParts reads liveSelection() and shares separateSketchOutlines.
    const sepStart = EDITOR_SOURCE.indexOf("const separateSelectedParts = useCallback(");
    const sepEnd = EDITOR_SOURCE.indexOf("const mcpSceneSnapshot = useCallback(", sepStart);
    const sepBody = EDITOR_SOURCE.slice(sepStart, sepEnd);
    expect(sepBody).toContain("liveSelection()");
    expect(sepBody).toContain("separateSketchOutlines(");

    // MCP ungroup_objects keeps groups-only behavior and points sketch bodies to layerling_separate_parts.
    const mcpStart = EDITOR_SOURCE.indexOf('if (command.action === "ungroup_objects")');
    const mcpEnd = EDITOR_SOURCE.indexOf('if (command.action === "boolean_cut")', mcpStart);
    const mcpBody = EDITOR_SOURCE.slice(mcpStart, mcpEnd);
    expect(mcpBody).toContain("layerling_separate_parts");
  });
});
