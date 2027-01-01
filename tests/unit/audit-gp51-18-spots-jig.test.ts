import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readMcpDrillJig } from "@/lib/drillJigMcp";
import { MESSAGES_AR } from "@/lib/messages.ar";
import { MESSAGES_HE } from "@/lib/messages.he";
import { readMcpSpots } from "@/lib/spotPatternMcp";

const ROOT = path.resolve(__dirname, "../..");

describe("Audit gp51-18: several holes at once and drilling jig", () => {
  it("hides thread insert / jig spot preview, center mark, and drag-pick in presentation mode", () => {
    const editor = readFileSync(path.join(ROOT, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("threadInsertPreview={presentationOn ? null : threadInsertPreview}");
    expect(editor).toContain("threadInsertCenter={presentationOn ? null : threadInsertCenter}");
    expect(editor).toContain("onThreadInsertDragPick={!presentationOn && threadInsertFaceCurrent && threadInsertTool?.face ? moveThreadInsertFace : undefined}");
  });

  it("rejects non-finite holes and non-string insert sizes in drilling_jig MCP input", () => {
    expect(() => readMcpDrillJig({ holes: Infinity })).toThrow(/true, or the diameter/);
    expect(() => readMcpDrillJig({ holes: Number.NaN })).toThrow(/true, or the diameter/);
    expect(() => readMcpDrillJig({ drillFor: "insert", size: ["M3"] })).toThrow(/size must be/);
    expect(readMcpDrillJig({ drillFor: "insert", size: "M3 short" }).settings).toMatchObject({ use: "insert", size: "M3", drill: 4 });
  });

  it("rejects null, empty, array, or incomplete entries in spots.faces MCP input", () => {
    for (const bad of [
      [null],
      [undefined],
      [[]],
      [{}],
      [{ point: [0, 0, 0] }],
      [{ normal: [0, 1, 0] }],
      [{ point: [0, 0, 0], normal: [0, 0, 0] }],
      [{ point: [0, Number.NaN, 0], normal: [0, 1, 0] }],
      ["diagonal"],
    ]) {
      expect(() => readMcpSpots({ faces: bad }, "thread_insert"), JSON.stringify(bad)).toThrow(/spots\.faces/);
    }
    expect(readMcpSpots({ faces: ["left", { point: [0, 10, 0], normal: [0, 1, 0] }] }, "thread_insert")?.faces).toHaveLength(2);
  });

  it("isolates width × depth × height in Arabic and Hebrew drilling jig summary strings", () => {
    for (const key of ["drillJig.summaryOne", "drillJig.summary", "drillJig.summary.two", "drillJig.summary.few", "drillJig.summary.many"] as const) {
      expect(MESSAGES_AR[key], `ar ${key}`).toContain("\u2066{width} × {depth} × {height}\u2069");
    }
    for (const key of ["drillJig.summaryOne", "drillJig.summary", "drillJig.summary.two"] as const) {
      expect(MESSAGES_HE[key], `he ${key}`).toContain("\u2066{width} × {depth} × {height}\u2069");
    }
  });
});
