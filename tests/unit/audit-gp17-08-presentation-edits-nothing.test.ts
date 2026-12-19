import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { viewPickOnly } from "@/lib/viewMode";

/*
 * Audit gp17-08: the presentation shows the model alone, without selection (Discussion #2858). A drag on the model
 * there moved it and a click selected it again (outline and all, so Delete took it away), while one drags to turn the
 * view round the model, the turntable too. In the presentation the view picks nothing, as the History view does.
 */
describe("the presentation edits nothing by the pointer (audit gp17-08)", () => {
  it("gives the view a pick that selects nothing in the presentation", () => {
    const pick = viewPickOnly("presentation", null);
    expect(pick).not.toBeNull();
    expect(pick!.ids).toEqual([]);
    expect(() => pick!.onPick("box-1", false)).not.toThrow();
    expect(viewPickOnly("presentation", null)).toBe(pick);
  });

  it("leaves the editor's own picking in the usual editor and the preview", () => {
    expect(viewPickOnly(null, null)).toBeNull();
    expect(viewPickOnly("preview", null)).toBeNull();
    const history = { ids: ["a"], onPick: () => undefined };
    expect(viewPickOnly(null, history)).toBe(history);
    expect(viewPickOnly("presentation", history)).toBe(history);
  });

  it("is what the editor hands its view", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("pickOnly={viewPickOnly(viewMode.mode, historyView.pickOnly)}");
  });
});
