import { describe, expect, it } from "vitest";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { threadRecutParts } from "@/lib/groupThreadRecut";
import { threadSettings } from "@/lib/threadGeometry";
import { canonicalizeShape, resizedShapeSize } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function ellipse(id: string, width: number, depth: number, height: number): WorkplaneShape {
  return {
    id, name: id, kind: "ellipse", color: "#3f8fd2",
    x: 0, z: 0, elevation: 0, rotation: 0,
    width, depth, height, size: Math.max(width, depth),
  } as WorkplaneShape;
}

function threadShape(id: string, diameter: number, pitch: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id, name: id, kind: "thread", color: "#999999",
    x: 0, z: 0, elevation: 0, rotation: 0, height,
    threadRole: extra.threadRole ?? "rod",
    threadDiameter: diameter,
    threadPitch: pitch,
    ...extra,
  } as WorkplaneShape);
}

function makeGroup(parts: WorkplaneShape[]): WorkplaneShape {
  const b = localGroupBounds(parts);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  return {
    id: "g", name: "G", kind: "group", color: "#3f8fd2",
    x: cx, z: cz, elevation: b.minY, rotation: 0,
    width: w, depth: d, height: h, size: resizedShapeSize(w, d),
    groupedBaseWidth: w, groupedBaseDepth: d, groupedBaseHeight: h,
    groupedShapes: parts.map((p) => ({ ...p, x: p.x - cx, z: p.z - cz, elevation: (p.elevation ?? 0) - b.minY })),
  } as WorkplaneShape;
}

describe("groupThreadRecut rejects oval ellipse companions while keeping nearly-round ones (GP48-32)", () => {
  it("keeps the thread diameter unchanged when its sibling is an oval ellipse", () => {
    for (const [w, d, thrD, pitch] of [[27, 19, 27, 4.5], [24, 20, 24, 4], [104, 96, 100, 4]] as const) {
      const group = makeGroup([ellipse("oval", w, d, 20), threadShape("t", thrD, pitch, 5)]);
      const parts = threadRecutParts({ ...group, width: group.width * 1.2, depth: group.depth * 1.2, height: group.height * 1.2 });
      const after = threadSettings(parts.find((p) => p.kind === "thread")!).diameter;
      expect(after, `oval ${w}x${d}`).toBeCloseTo(thrD, 4);
    }
  });

  it("still grows the thread with a nearly-round ellipse (within 1 %)", () => {
    const group = makeGroup([ellipse("almost-round", 20.1, 20, 20), threadShape("t", 24, 4, 5)]);
    const parts = threadRecutParts({ ...group, width: group.width * 1.2, depth: group.depth * 1.2, height: group.height * 1.2 });
    const after = threadSettings(parts.find((p) => p.kind === "thread")!).diameter;
    expect(after).toBeCloseTo(24 * 1.2, 2);
  });

  it("still grows the thread with a drafted round mesh wall (conical importedMesh)", () => {
    const positions: number[] = [];
    const segs = 32;
    const h = 25;
    const r0 = 48;
    const r1 = 46;
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const x00 = Math.cos(a0) * r0, z00 = Math.sin(a0) * r0;
      const x10 = Math.cos(a1) * r0, z10 = Math.sin(a1) * r0;
      const x01 = Math.cos(a0) * r1, z01 = Math.sin(a0) * r1;
      const x11 = Math.cos(a1) * r1, z11 = Math.sin(a1) * r1;
      positions.push(x00, 0, z00, x10, 0, z10, x11, h, z11);
      positions.push(x00, 0, z00, x11, h, z11, x01, h, z01);
    }
    const coneMesh: WorkplaneShape = {
      id: "cone-mesh", name: "cone-mesh", kind: "mesh", color: "#3f8fd2",
      x: 0, z: 0, elevation: 0, rotation: 0, width: r0 * 2, depth: r0 * 2, height: h, size: r0 * 2,
      importedMesh: { positions, baseWidth: r0 * 2, baseDepth: r0 * 2, baseHeight: h, triangleCount: segs * 2 },
    } as WorkplaneShape;
    const group = makeGroup([coneMesh, threadShape("t", 97, 4, 25, { hole: true })]);
    const parts = threadRecutParts({ ...group, width: group.width * 1.1, depth: group.depth * 1.1 });
    const after = threadSettings(parts.find((p) => p.kind === "thread")!).diameter;
    expect(after).toBeCloseTo(97 * 1.1, 2);
  });
});
