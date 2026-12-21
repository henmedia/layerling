import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { mcpFootprintSizePatch } from "@/lib/mcpShapeSettings";
import { boxFrameHeightFollowerPatch, shapeTakesBoxFrame, shapeBoxFrame } from "@/lib/boxFrame";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cylinderToEllipsePatch } from "@/lib/cylinderToEllipse";
import { isRoundHole } from "@/lib/groupHoles";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { shapeYawDegrees } from "@/lib/stepExport";
import { torusSectionGeometry } from "@/lib/torusGeometry";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { meshYawDegrees } from "@/lib/workplaneShapes";
import { tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What Antigravity's review of PR #2410 (torus angles and hollow, cylinder angle, box open frame) found: the new
 * settings were missed in a few places that read a shape's kind alone.
 */

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `test-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 20, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

function openEdges(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const key = (index: number) => [position.getX(index), position.getY(index), position.getZ(index)].map((v) => Math.round(v * 1000)).join(",");
  const edges = new Map<string, number>();
  for (let index = 0; index < position.count; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const from = key(index + corner);
      const to = key(index + ((corner + 1) % 3));
      if (from === to) continue;
      const reverse = `${to}|${from}`;
      if (edges.has(reverse)) {
        const left = edges.get(reverse)! - 1;
        if (left === 0) edges.delete(reverse);
        else edges.set(reverse, left);
      } else {
        edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      }
    }
  }
  return edges.size;
}

describe("PR #2410 review: cylinder slice", () => {
  it("keeps the yaw of a turned slice, and drops it only for a whole cylinder", () => {
    expect(meshYawDegrees(shape("cylinder", { cylinderAngle: 90, rotation: 90 }))).toBe(90);
    expect(shapeYawDegrees(shape("cylinder", { cylinderAngle: 90, rotation: 90 }))).toBe(90);
    expect(shapeYawDegrees(shape("cylinder", { rotation: 90 }))).toBe(0);
    expect(shapeYawDegrees(shape("cylinder", { cylinderAngle: 360, rotation: 90 }))).toBe(0);
  });

  it("does not turn a slice into an ellipse or a round hole of a group", () => {
    expect(cylinderToEllipsePatch(shape("cylinder", { cylinderAngle: 90 }))).toBeNull();
    expect(cylinderToEllipsePatch(shape("cylinder"))).not.toBeNull();
    expect(isRoundHole(shape("cylinder", { hole: true, cylinderAngle: 90 }))).toBe(false);
    expect(isRoundHole(shape("cylinder", { hole: true }))).toBe(true);
  });
});

describe("PR #2410 review: box frame", () => {
  it("leaves a box too thin for an opening and two bars solid", () => {
    expect(shapeTakesBoxFrame(shape("box", { boxFrame: true, width: 0.05, size: 0.05 }))).toBe(false);
    expect(shapeBoxFrame(shape("box", { boxFrame: true, height: 0.1 }))).toBeNull();
    expect(shapeBoxFrame(shape("box", { boxFrame: true }))).not.toBeNull();
  });

  it("keeps an opening of 0 in the settings (no cut that way), a negative one as 0, so the .lyl file takes it", () => {
    const map = normalizeShapeCustomizations({ box: { boxFrame: true, boxFrameX: 0, boxFrameY: -3, boxFrameZ: 12 } });
    expect(map.box?.boxFrameX).toBe(0);
    expect(map.box?.boxFrameY).toBe(0);
    expect(map.box?.boxFrameZ).toBe(12);
  });

  it("scales the openings with the box", () => {
    const frame = shape("box", { boxFrame: true, boxFrameX: 26, boxFrameY: 26, boxFrameZ: 16 });
    const result = scaleShapesByPercent([frame], 50, "together", () => 1000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.patches[0].patch).toMatchObject({ width: 15, depth: 15, height: 10, boxFrameX: 13, boxFrameY: 13, boxFrameZ: 8 });
    const each = scaleShapesByPercent([shape("box", { boxFrame: true })], 200, "each", () => 1000);
    expect(each.ok && each.patches[0].patch.boxFrameX).toBeFalsy();
  });
});

describe("PR #2410 review: tape topology key", () => {
  it("changes with the cylinder angle and the box frame", () => {
    expect(tapeShapeTopologyKey(shape("cylinder", { cylinderAngle: 90 }))).not.toBe(tapeShapeTopologyKey(shape("cylinder")));
    const frame = shape("box", { boxFrame: true });
    expect(tapeShapeTopologyKey(frame)).not.toBe(tapeShapeTopologyKey(shape("box")));
    expect(tapeShapeTopologyKey({ ...frame, boxFrameX: 10 })).not.toBe(tapeShapeTopologyKey(frame));
  });
});

describe("PR #2410 review: hollow part torus mesh", () => {
  it.each([1, 90, 270, 360])("closes a hollow torus of 320 degrees cut to a ring angle of %s", (ring) => {
    const geometry = torusSectionGeometry(20, 10, 5, 320, 16, 48, ring);
    expect(openEdges(geometry)).toBe(0);
  });

  it("closes the hollow ring whose hollow touches the axis at one point", () => {
    const geometry = torusSectionGeometry(10, 20, 10, 360, 32, 48, 90);
    expect(openEdges(geometry)).toBe(0);
  });
});

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  let six = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3(position.getX(i + k), position.getY(i + k), position.getZ(i + k)));
    six += a.dot(b.clone().cross(c));
  }
  return six / 6;
}

describe("PR #2410 review, round 2: hollow part torus mesh over a grid", () => {
  const cases: Array<[number, number, number, number, number, number]> = [];
  for (const [major, tube] of [[20, 10], [15, 15], [10, 20], [0, 30], [22.5, 7.5], [6, 24]] as const) {
    for (const wallFraction of [0.25, 0.5, 0.75]) {
      for (const sectionAngle of [180, 320, 360]) {
        for (const ring of [1, 90, 270]) {
          for (const steps of [16, 24, 32]) cases.push([major, tube, tube * (1 - wallFraction), sectionAngle, ring, steps]);
        }
      }
    }
  }
  it("closes every hollow part torus with a positive volume", () => {
    const bad: string[] = [];
    for (const [major, tube, cavity, sectionAngle, ring, steps] of cases) {
      const geometry = torusSectionGeometry(major, tube, cavity, sectionAngle, steps, 48, ring);
      if (openEdges(geometry) !== 0 || signedVolume(geometry) <= 0) bad.push(`${major}/${tube}/${cavity}/${sectionAngle}/${ring}/${steps}`);
    }
    expect(bad).toEqual([]);
  }, 30_000);
});

describe("PR #2410 review, round 2: the box frame's opening up follows its height", () => {
  it("scales an explicit opening and leaves other shapes alone", () => {
    expect(boxFrameHeightFollowerPatch(shape("box", { boxFrame: true, boxFrameZ: 16 }), 40)).toEqual({ boxFrameZ: 32 });
    expect(boxFrameHeightFollowerPatch(shape("box", { boxFrame: true }), 40)).toEqual({});
    expect(boxFrameHeightFollowerPatch(shape("box", { boxFrameZ: 16 }), 40)).toEqual({});
  });

  it("keeps the display mesh for a sloped cylinder slice and the exact body for a whole one", () => {
    expect(cadModifierProfileForShape(shape("cylinder", { cylinderAngle: 90, slopeEnd: 10 }))).toBeNull();
    expect(cadModifierProfileForShape(shape("cylinder", { slopeEnd: 10 }))).not.toBeNull();
  });
});

describe("PR #2410 review, round 3: MCP size changes follow the frame's openings", () => {
  const frame = shape("box", { boxFrame: true, boxFrameX: 26, boxFrameY: 26, boxFrameZ: 16 });
  it("scales the opening up with a height asked for alone, and the others with the footprint", () => {
    expect(mcpFootprintSizePatch(frame, { height: 40 }, { height: 40 })).toEqual({ boxFrameZ: 32 });
    expect(mcpFootprintSizePatch(frame, { width: 60, depth: 60, height: 40 }, { width: 60, depth: 60, height: 40 })).toMatchObject({ boxFrameX: 52, boxFrameY: 52, boxFrameZ: 32 });
  });
  it("leaves an opening the call gives itself", () => {
    expect(mcpFootprintSizePatch(frame, { height: 40, boxFrameZ: 10 }, { height: 40, boxFrameZ: 10 })).toEqual({});
  });
});
