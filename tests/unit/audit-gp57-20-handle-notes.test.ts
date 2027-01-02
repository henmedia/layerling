import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { cookieCutterStampPlan, normalizeCookieCutterOptions, stampHandleNotes } from "@/lib/cookieCutter";
import type { SketchProfile } from "@/types/layerling";

/** Squares side by side, 20 mm apart, each `sides[i]` mm wide. */
function squares(...sides: number[]): SketchProfile {
  const profile: SketchProfile = { points: [], segments: [] };
  let x = 0;
  sides.forEach((side, ring) => {
    [[x, 0], [x + side, 0], [x + side, side], [x, side]].forEach(([px, pz], index) => {
      profile.points.push({ id: `r${ring}-${index}`, x: px, z: pz, mode: "corner" });
      profile.segments.push({ id: `s${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % 4}`, kind: "line" });
    });
    x += side + 20;
  });
  return profile;
}

describe("Audit gp57-20: what is said about the stamp's handles", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });
  const notes = (sides: number[], given: Record<string, unknown> = {}) =>
    stampHandleNotes(cookieCutterStampPlan(runtime, squares(...sides), normalizeCookieCutterOptions({ stamp: true, mirror: false, ...given }))).map((note) => note.status);

  it("says there is no handle only when no part has one", () => {
    expect(notes([7])).toEqual(["status.cookieCutterStampNoHandle"]);
    expect(notes([30, 30], { stampThickness: 1.5 })).toEqual(["status.cookieCutterStampNoHandle"]);
    expect(notes([30, 7])).toEqual(["status.cookieCutterStampSomeNoHandle"]);
  });

  it("still tells of the smaller peg when another part has no handle", () => {
    expect(notes([30, 11.6, 7])).toEqual(["status.cookieCutterStampSomeNoHandle", "status.cookieCutterStampSmallerPeg"]);
    expect(notes([11.6])).toEqual(["status.cookieCutterStampSmallerPeg"]);
  });

  it("says nothing when every part has its handle, or none was asked for", () => {
    expect(notes([30, 30])).toEqual([]);
    expect(notes([30, 7], { stampHandle: false })).toEqual([]);
  });

  it("is what the editor shows and what an assistant reads", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("for (const note of stampHandleNotes(plan)) {\n            statusNotes.push(t(note.status));\n            mcpNotes.push(note.mcp);".replaceAll("\n", editor.includes("\r\n") ? "\r\n" : "\n"));
  });
});
