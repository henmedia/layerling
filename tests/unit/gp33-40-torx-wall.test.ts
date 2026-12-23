// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import * as threads from "@/lib/threadGeometry";
import { outlineAngles, outlineDepth, outlineRadius, type ThreadOutline } from "@/lib/threadOutline";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ThreadHead, WorkplaneShape } from "@/types/layerling";

/*
 * Torx bits (#1052): only those that leave at least 0.35 mm of wall between the points of the star and the outside of the
 * head, and the next smaller one when a change leaves the bit a screw has too little of it. A saved screw stays as it is.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

const { THREAD_DRIVE_BITS, threadDriveBitsFor, threadDriveOutline, threadDriveOutlinePoints, threadDriveSizeForBit, threadDriveSizeLimits, threadNaturalFootprint, threadNaturalHeight, threadOutlineTiers, threadSettings } = threads;
type Fields = threads.ThreadShapeFields;
type Point = [number, number];

const PITCH: Record<number, number> = { 1: 0.25, 1.6: 0.35, 2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 12: 1.75 };
const HEADS: ThreadHead[] = ["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "hammer"];
const screw = (diameter: number, fields: Partial<Fields> = {}): Fields => ({ threadRole: "screw", threadDiameter: diameter, threadPitch: PITCH[diameter], threadDrive: "torx", ...fields });
const size = (id: string) => threadDriveSizeForBit(THREAD_DRIVE_BITS.torx.find((bit) => bit.id === id)!);
const listed = (fields: Fields) => threadDriveBitsFor(threadSettings(fields)).map((bit) => bit.id);

function ring(outline: ThreadOutline, count = 720): Point[] {
  return outlineAngles(outline, count).map((angle) => [outlineRadius(outline, angle) * Math.cos(angle), outlineRadius(outline, angle) * Math.sin(angle)]);
}

/** How far a point lies from a closed ring of points. */
function distanceTo([x, y]: Point, points: Point[]) {
  let nearest = Infinity;
  for (let index = 0; index < points.length; index += 1) {
    const [ax, ay] = points[index];
    const [bx, by] = points[(index + 1) % points.length];
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const along = length ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)));
  }
  return nearest;
}

/** The wall round a star of this size, measured on the head as it is drawn, not with the code under test. */
function measuredWall(fields: Fields, driveSize: number) {
  const settings = threadSettings(fields);
  const corner = settings.headDiameter / 2;
  const outline: ThreadOutline = threadOutlineTiers(settings, settings.headHeight, settings.headHeight)?.[0].outline
    ?? (settings.head === "hex" ? { kind: "hex", acrossFlats: settings.headDiameter }
      // A 90 degree cone: a millimetre deeper is a millimetre less radius.
      : { kind: "round", radius: settings.head === "countersunk" ? corner - settings.driveDepth : corner });
  const points = ring(outline);
  return Math.min(...threadDriveOutlinePoints(threadDriveOutline("torx", driveSize)!, 4).map((point) => distanceTo(point, points)));
}

describe("the Torx bits a head is offered", () => {
  it("all leave 0.35 mm of wall, on every head", () => {
    let left = 0;
    for (const head of HEADS) {
      for (const diameter of Object.keys(PITCH).map(Number)) {
        const fields = screw(diameter, { threadHead: head });
        const { max } = threadDriveSizeLimits(threadSettings(fields));
        const offered = listed(fields);
        // The largest offered, and all the head would have room for but for the wall.
        for (const bit of THREAD_DRIVE_BITS.torx.filter((entry) => threadDriveSizeForBit(entry) <= max).slice(-5)) {
          const wall = measuredWall(fields, threadDriveSizeForBit(bit));
          if (offered.includes(bit.id)) expect(wall, `M${diameter} ${head} ${bit.id}`).toBeGreaterThan(0.3495);
          else {
            // A wing's hub is measured a little on the safe side beside its bar.
            expect(wall, `M${diameter} ${head} ${bit.id}`).toBeLessThan(head === "wing" ? 0.4 : 0.3505);
            left += 1;
          }
        }
      }
    }
    expect(left).toBeGreaterThan(20);
  });

  it("are the ones a printed screw can have", () => {
    expect(listed(screw(2.5, { threadHead: "countersunk" }))).toEqual(["T5", "T6", "T7", "T8"]);
    expect(listed(screw(2, { threadHead: "countersunk" }))).toEqual(["T5", "T6"]);
    expect(listed(screw(3, { threadHead: "countersunk" })).pop()).toBe("T10");
    expect(listed(screw(3)).pop()).toBe("T25");
    // A countersunk head narrows downwards: a deeper drive leaves less.
    expect(listed(screw(3, { threadHead: "countersunk", threadDriveDepth: 1.3 })).pop()).toBe("T8");
    // Hex keys and Robertson keep their lists.
    for (const threadDrive of ["hex", "robertson"] as const) {
      const settings = threadSettings(screw(2.5, { threadHead: "countersunk", threadDrive }));
      expect(threadDriveBitsFor(settings)).toEqual(THREAD_DRIVE_BITS[threadDrive].filter((bit) => threadDriveSizeForBit(bit) <= threadDriveSizeLimits(settings).max));
    }
  });

  it("are measured on the outline as it is drawn", () => {
    const outlines: ThreadOutline[] = [
      { kind: "round", radius: 5 }, { kind: "hex", acrossFlats: 10 }, { kind: "square", acrossFlats: 9 }, { kind: "bar", halfSpan: 9, halfWidth: 4 },
      { kind: "wing", hubRadius: 5, halfSpan: 14, halfWidth: 3 }, { kind: "wing", hubRadius: 3, halfSpan: 4, halfWidth: 4.5 },
      threads.threadOutlineTiers(threadSettings(screw(6, { threadHead: "knob" })), 7, 7)![0].outline,
    ];
    for (const outline of outlines) {
      const points = ring(outline, 2880);
      for (let step = 0; step < 150; step += 1) {
        const angle = step * 2.399963;
        const share = ((step * 7919) % 1000) / 1000;
        const radius = outlineRadius(outline, angle) * share;
        const point: Point = [radius * Math.cos(angle), radius * Math.sin(angle)];
        const depth = outlineDepth(outline, ...point);
        const real = distanceTo(point, points);
        expect(depth, `${outline.kind} ${point}`).toBeLessThan(real + 1e-3);
        if (outline.kind !== "wing") expect(depth, `${outline.kind} ${point}`).toBeGreaterThan(real - 1e-3);
      }
    }
  });
});

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function panel(fields: Fields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  const shape = {
    id: "screw", kind: "thread", name: "Screw", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0,
    width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings), ...fields,
  } as WorkplaneShape;
  const onUpdate = vi.fn();
  act(() => root?.unmount());
  host?.remove();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  const select = (value: string) => [...host!.querySelectorAll("select")].find((entry) => [...entry.options].some((option) => option.value === value))!;
  const choose = (value: string) => {
    const list = select(value);
    act(() => {
      list.value = value;
      list.dispatchEvent(new Event("change", { bubbles: true }));
    });
    return { ...shape, ...(onUpdate.mock.calls.at(-1)![0] as Partial<WorkplaneShape>) } as WorkplaneShape;
  };
  return { shape, onUpdate, select, choose };
}

describe("a screw made smaller in the properties", () => {
  it("takes the next smaller bit when its own no longer fits", () => {
    const smaller = panel(screw(6, { threadDriveSize: size("T30") })).choose("M3");
    expect(smaller.threadDriveSize).toBeCloseTo(size("T25"), 9);
    // Countersunk, where the wall is what stops T10: M2.5 has T8, M2 has T6.
    const flat = screw(3, { threadHead: "countersunk", threadDriveSize: size("T10") });
    expect(panel(flat).choose("M2.5").threadDriveSize).toBeCloseTo(size("T8"), 9);
    expect(panel(flat).choose("M2").threadDriveSize).toBeCloseTo(size("T6"), 9);
  });

  it("keeps a bit that still fits, a size of its own and the standard one", () => {
    expect(panel(screw(6, { threadDriveSize: size("T20") })).choose("M4").threadDriveSize).toBeCloseTo(size("T20"), 9);
    expect(panel(screw(6, { threadDriveSize: 4 })).choose("M4").threadDriveSize).toBe(4);
    // As before: a size no bit has is cut back to what the head holds.
    expect(panel(screw(6, { threadDriveSize: 7 })).choose("M3").threadDriveSize).toBeCloseTo(4.95, 9);
    expect(panel(screw(6)).choose("M3").threadDriveSize).toBeUndefined();
    expect(panel(screw(6, { threadDrive: "hex", threadDriveSize: 5.2 })).choose("M3").threadDriveSize).toBeCloseTo((2.75 * 0.9) * Math.sqrt(3), 9);
  });
});

describe("a head too small for any Torx bit", () => {
  const small = screw(1.6, { threadHead: "countersunk" });

  it("takes the standard drive instead of a bit that is not offered", () => {
    expect(listed(small)).toEqual([]);
    const next = threads.threadDriveSizeAfter(threadSettings(screw(2, { threadHead: "countersunk", threadDriveSize: size("T6") })), { threadDrive: "torx", threadDriveSize: size("T6") }, threadSettings(small));
    expect(next).toBeUndefined();
  });

  it("leaves a saved one as it is", () => {
    const saved = { ...small, threadDriveSize: size("T6") };
    expect(threadSettings(saved).driveSize).toBe(size("T6"));
    expect(panel(saved).onUpdate).not.toHaveBeenCalled();
    expect(threads.threadDriveSizeAfter(threadSettings(saved), { threadDrive: "torx", threadDriveSize: size("T6") }, threadSettings(small))).toBe(size("T6"));
  });
});

describe("a saved screw whose bit is no longer offered", () => {
  const saved = screw(2.5, { threadHead: "countersunk", threadDriveSize: size("T10") });

  it("opens as it was saved, and the list names its bit", () => {
    expect(threadSettings(saved).driveSize).toBe(size("T10"));
    const { onUpdate, select } = panel(saved);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(select("T8").value).toBe("T10");
    expect([...select("T8").options].map((option) => option.value)).toEqual(["custom", "T5", "T6", "T7", "T8", "T10"]);
  });

  it("keeps it through a change that has nothing to do with the head, or that gives it more wall", () => {
    expect(panel(saved).choose("left").threadDriveSize).toBe(size("T10"));
    expect(panel(saved).choose("M3").threadDriveSize).toBe(size("T10"));
    // A head a little taller, so with more wall than before, though less than the list asks for.
    const thin = threads.threadDriveSizeAfter(threadSettings(saved), { threadDrive: "torx", threadDriveSize: size("T10") }, { ...threadSettings(saved), headHeight: 1.15 });
    expect(thin).toBe(size("T10"));
  });

  it("takes a smaller one when the screw gets smaller", () => {
    expect(panel(saved).choose("M2").threadDriveSize).toBeCloseTo(size("T6"), 9);
  });
});

describe("the same over MCP", () => {
  const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
  const start = source.indexOf("function applyMcpThreadSettings(");
  const code = ts.transpile(source.slice(start, source.indexOf("function mcpString(", start)), { target: ts.ScriptTarget.ES2022 });
  const scope = { ...threads, mcpOptionalNumber: (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined) };
  const apply = new Function(...Object.keys(scope), `${code}; return applyMcpThreadSettings;`)(...Object.values(scope)) as
    (shape: WorkplaneShape, params: Record<string, unknown>, before: threads.ThreadSettings | null) => WorkplaneShape;
  const change = (fields: Fields, params: Record<string, unknown>) => apply({ kind: "thread", height: 20, ...fields, ...params } as WorkplaneShape, params, threadSettings(fields)).threadDriveSize;

  it("makes a new screw with the next smaller bit where the one asked for leaves no wall", () => {
    const create = (diameter: number, threadHead: ThreadHead, threadDriveSize: number) => {
      const params = { ...screw(diameter, { threadHead }), threadDriveSize };
      return apply({ kind: "thread", height: 20, ...params } as WorkplaneShape, params, null).threadDriveSize;
    };
    expect(create(2.5, "countersunk", size("T10"))).toBeCloseTo(size("T8"), 9);
    expect(create(3, "cylinder", size("T30"))).toBeCloseTo(size("T25"), 9);
    expect(create(4, "cylinder", size("T20"))).toBeCloseTo(size("T20"), 9);
    expect(create(2.5, "countersunk", 2.9)).toBe(2.9);
    // No bit fits: the standard size, which follows the screw.
    for (const id of ["T5", "T6", "T10"]) expect(create(1.6, "countersunk", size(id)), id).toBeUndefined();
  });

  it("changes a screw as the panel does, and nothing when the same values come again", () => {
    expect(change(screw(6, { threadDriveSize: size("T30") }), { threadDiameter: 3, threadPitch: 0.5 })).toBeCloseTo(size("T25"), 9);
    const saved = screw(2.5, { threadHead: "countersunk", threadDriveSize: size("T10") });
    expect(change(saved, { threadDriveSize: size("T10") })).toBe(size("T10"));
    expect(change(saved, { threadHand: "left" })).toBe(size("T10"));
    expect(change(saved, { threadDiameter: 2, threadPitch: 0.4 })).toBeCloseTo(size("T6"), 9);
  });

  it("says so in the tool's description", () => {
    const text = readFileSync(resolve(__dirname, "../../scripts/layerling-mcp-tools.mjs"), "utf8");
    const at = text.indexOf("threadDriveSize: {");
    expect(text.slice(at, text.indexOf("\n", at))).toContain(`less than ${threads.TORX_BIT_WALL} mm of wall`);
  });
});
