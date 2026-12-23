// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import {
  THREAD_DRIVE_BITS,
  threadDriveBitOf,
  threadDriveBitsFor,
  threadDriveOutline,
  threadDriveOutlinePoints,
  threadDriveSizeForBit,
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSettings,
  type ThreadShapeFields,
} from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ThreadDrive, WorkplaneShape } from "@/types/layerling";

/*
 * A screw's drive chosen by the bit or key it is turned with (#1052): Torx T5 to T100, hex keys, Robertson. The recess
 * gets room for a real bit. Nothing is stored beside the drive's size, so the list finds the bit by the size.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

type Point = [number, number];

/** ISO 10664:2014 table 3, the GO gauge at its largest: A, B and the lobe radius Re, which every socket must let in. */
const GO_GAUGE: Record<string, [number, number, number]> = {
  T5: [1.43, 1.028, 0.111], T6: [1.709, 1.224, 0.134], T7: [2.026, 1.453, 0.165], T8: [2.349, 1.686, 0.193], T9: [2.534, 1.823, 0.21],
  T10: [2.776, 1.993, 0.231], T15: [3.309, 2.367, 0.269], T20: [3.893, 2.778, 0.307], T25: [4.465, 3.185, 0.378], T27: [5.024, 3.578, 0.393],
  T30: [5.557, 3.972, 0.454], T40: [6.687, 4.78, 0.548], T45: [7.856, 5.57, 0.576], T50: [8.872, 6.38, 0.777], T55: [11.259, 7.945, 0.769],
  T60: [13.317, 9.504, 1.069], T70: [15.603, 11.099, 1.196], T80: [17.635, 12.661, 1.529], T90: [20.035, 14.246, 1.534], T100: [22.245, 15.834, 1.724],
};

/** The gauge's outline: six lobes of radius `lobe` touching A, joined by hollows that touch B, each met tangentially. */
function gaugePoints([a, b, lobe]: [number, number, number]): Point[] {
  const centre = a / 2 - lobe;
  const inner = b / 2;
  const cos30 = Math.cos(Math.PI / 6);
  const hollow = (centre * centre + inner * inner - 2 * centre * inner * cos30 - lobe * lobe) / (2 * lobe - 2 * inner + 2 * centre * cos30);
  const points: Point[] = [];
  for (let sixth = 0; sixth < 6; sixth += 1) {
    const at = (sixth * Math.PI) / 3;
    const lobeCentre: Point = [centre * Math.cos(at), centre * Math.sin(at)];
    const hollowCentre: Point = [(inner + hollow) * Math.cos(at + Math.PI / 6), (inner + hollow) * Math.sin(at + Math.PI / 6)];
    // Both arcs end where the line between their centres crosses them.
    const lobeEnd = Math.atan2(hollowCentre[1] - lobeCentre[1], hollowCentre[0] - lobeCentre[0]) - at;
    const half = Math.atan2(Math.sin(lobeEnd), Math.cos(lobeEnd));
    for (let step = -12; step <= 12; step += 1) points.push([lobeCentre[0] + lobe * Math.cos(at + (half * step) / 12), lobeCentre[1] + lobe * Math.sin(at + (half * step) / 12)]);
    const back = at + Math.PI / 6 + Math.PI;
    const start = Math.atan2(lobeCentre[1] - hollowCentre[1], lobeCentre[0] - hollowCentre[0]) - back;
    const open = Math.atan2(Math.sin(start), Math.cos(start));
    for (let step = -12; step <= 12; step += 1) points.push([hollowCentre[0] + hollow * Math.cos(back + (open * step) / 12), hollowCentre[1] + hollow * Math.sin(back + (open * step) / 12)]);
  }
  return points;
}

/** How far a point lies inside a closed outline; negative outside. */
function depthInside([x, y]: Point, outline: Point[]) {
  let inside = false;
  let nearest = Infinity;
  for (let index = 0; index < outline.length; index += 1) {
    const [ax, ay] = outline[index];
    const [bx, by] = outline[(index + 1) % outline.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const along = length ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)));
  }
  return inside ? nearest : -nearest;
}

const m = (diameter: number, pitch: number, fields: Partial<ThreadShapeFields> = {}): ThreadShapeFields => ({
  threadRole: "screw",
  threadDiameter: diameter,
  threadPitch: pitch,
  ...fields,
});
const listed = (fields: ThreadShapeFields) => threadDriveBitsFor(threadSettings(fields)).map((bit) => bit.id);

describe("bits and keys for a screw's drive", () => {
  it("lets the standard's gauge into the recess of every Torx size, with room all round", () => {
    expect(THREAD_DRIVE_BITS.torx.map((bit) => bit.id)).toEqual(Object.keys(GO_GAUGE));
    for (const bit of THREAD_DRIVE_BITS.torx) {
      const recess = threadDriveOutlinePoints(threadDriveOutline("torx", threadDriveSizeForBit(bit))!, 24);
      const room = Math.min(...gaugePoints(GO_GAUGE[bit.id]).map((point) => depthInside(point, recess)));
      expect(room, bit.id).toBeGreaterThan(0.035);
    }
  });

  it("finds every bit again by the size it set, and no other", () => {
    for (const drive of Object.keys(THREAD_DRIVE_BITS) as ThreadDrive[]) {
      const bits = THREAD_DRIVE_BITS[drive];
      expect(new Set(bits.map((bit) => bit.id)).size).toBe(bits.length);
      for (const bit of bits) expect(threadDriveBitOf(drive, threadDriveSizeForBit(bit))).toBe(bit);
    }
    expect(threadDriveBitOf("torx", 3.95)).toBeNull();
    expect(threadDriveBitOf("slot", 5)).toBeNull();
  });

  it("offers the size a bought screw has, and only what the head has room for", () => {
    // ISO 14579 and ISO 14581: T10 on M3, T20 on M4, T25 on M5, T30 on M6.
    for (const [diameter, pitch, bit] of [[3, 0.5, "T10"], [4, 0.7, "T20"], [5, 0.8, "T25"], [6, 1, "T30"]] as const) {
      for (const threadHead of ["cylinder", "countersunk"] as const) {
        expect(listed(m(diameter, pitch, { threadHead, threadDrive: "torx" })), `M${diameter} ${threadHead}`).toContain(bit);
      }
    }
    for (const threadDrive of ["hex", "torx", "robertson"] as const) {
      for (const threadHead of ["cylinder", "countersunk", "hex", "knob", "wing", "hammer"] as const) {
        const screw = m(6, 1, { threadHead, threadDrive });
        const bits = threadDriveBitsFor(threadSettings(screw));
        for (const bit of bits) expect(threadSettings({ ...screw, threadDriveSize: threadDriveSizeForBit(bit) }).driveSize, `${threadHead} ${bit.id}`).toBeCloseTo(threadDriveSizeForBit(bit), 9);
      }
      expect(listed(m(4, 0.7, { threadDrive })).length).toBeLessThan(THREAD_DRIVE_BITS[threadDrive].length);
    }
    expect(listed(m(6, 1, { threadDrive: "phillips" }))).toEqual([]);
    expect(listed(m(6, 1, { threadDrive: "none" }))).toEqual([]);
    expect(listed({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadDrive: "torx" })).toEqual([]);
  });

  it("gives an AI the same Torx sizes as the list", () => {
    const text = readFileSync(resolve(__dirname, "../../scripts/layerling-mcp-tools.mjs"), "utf8").match(/Torx with that room: ([^.]*(?:\.\d+[^.]*)*) mm\./)![1];
    const named = [...text.matchAll(/(T\d+) ([\d.]+)/g)];
    // T50 and T80 get more than the 0.2 mm of the rule beside it, so an AI has to be told theirs (GP33, package 18).
    const byRule = THREAD_DRIVE_BITS.torx.filter((bit) => Math.abs(threadDriveSizeForBit(bit) - bit.size - 0.2) < 1e-9).map((bit) => bit.id);
    expect(THREAD_DRIVE_BITS.torx.map((bit) => bit.id).filter((id) => !byRule.includes(id) && !named.some((entry) => entry[1] === id))).toEqual([]);
    for (const [, id, size] of named) expect(threadDriveSizeForBit(THREAD_DRIVE_BITS.torx.find((bit) => bit.id === id)!), id).toBeCloseTo(Number(size), 9);
  });

  it("leaves a screw without a size of its own as it was saved", () => {
    expect(threadSettings(m(6, 1)).driveSize).toBeCloseTo(5, 9);
    expect(threadSettings(m(4, 0.7, { threadDrive: "torx" })).driveSize).toBeCloseTo(3.33, 9);
    expect(threadSettings(m(4, 0.7, { threadDrive: "robertson" })).driveSize).toBeCloseTo(2.84, 9);
  });
});

describe("the list in the properties", () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  function render(fields: ThreadShapeFields) {
    const settings = threadSettings(fields);
    const footprint = threadNaturalFootprint(settings);
    const shape = {
      id: "screw", kind: "thread", name: "Screw", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0,
      width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings), ...fields,
    } as WorkplaneShape;
    const onUpdate = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(createElement(ShapeInspector, {
      shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    })));
    const select = [...host.querySelectorAll("select")].find((entry) => [...entry.options].some((option) => /^(T10|3 mm|#0)$/.test(option.textContent ?? "")));
    return { select, onUpdate };
  }

  function choose(select: HTMLSelectElement, value: string) {
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("sets T20 on an M4 and shows it afterwards", () => {
    const fields = m(4, 0.7, { threadDrive: "torx" });
    const { select, onUpdate } = render(fields);
    expect(select!.value).toBe("custom");
    choose(select!, "T20");
    const patch = onUpdate.mock.calls[0][0] as Partial<WorkplaneShape>;
    expect(patch.threadDriveSize).toBeCloseTo(4.15, 9);
    act(() => root?.unmount());
    host?.remove();
    expect(render({ ...fields, threadDriveSize: patch.threadDriveSize }).select!.value).toBe("T20");
  });

  it("has hex keys in millimetres and inches", () => {
    const { select, onUpdate } = render(m(6, 1));
    const labels = [...select!.options].map((option) => option.textContent);
    expect(labels).toContain("5 mm");
    expect(labels).toContain("3/16\"");
    choose(select!, "5 mm");
    expect((onUpdate.mock.calls[0][0] as Partial<WorkplaneShape>).threadDriveSize).toBeCloseTo(5.2, 9);
  });

  it("is not there for a slot, a cross or no drive", () => {
    for (const threadDrive of ["slot", "phillips", "none"] as const) {
      expect(render(m(6, 1, { threadDrive })).select).toBeUndefined();
      act(() => root?.unmount());
      host?.remove();
    }
  });
});
