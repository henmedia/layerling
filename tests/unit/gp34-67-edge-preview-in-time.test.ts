import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cadPreviewSettings, cadPreviewStillWanted } from "@/lib/cadModifierRuntime";
import { createCadPreviewQueue } from "@/lib/cadPreviewQueue";

/*
 * The edge tool asks for a preview 120 ms after the last change. An answer to the size before it that arrives within
 * those 120 ms finds no newer request yet: it is the latest one, and the tool offered it as the preview of the new
 * size, ready to be applied.
 */
type Session = Parameters<typeof cadPreviewSettings>[0] & { preview: number | null; busy: boolean };
const session = (over: Partial<Session> = {}): Session => ({ kind: "fillet", selectedEdgeIds: [3, 4], amount: 2, quality: "normal", chamferAngle: 45, endAmount: null, concave: false, outward: false, preview: null, busy: true, ...over } as Session);

/** The tool's own steps around the real queue: the worker answers when told to, the 120 ms run out when told to. */
function tool() {
  let now = session();
  let nextId = 0;
  let latest = 0;
  let sent: ReturnType<typeof cadPreviewSettings> | null = null;
  const queue = createCadPreviewQueue<ReturnType<typeof cadPreviewSettings>>((payload) => {
    nextId += 1;
    latest = nextId;
    sent = payload;
    now = { ...now, busy: true };
    return nextId;
  });
  return {
    change: (over: Partial<Session>) => { now = { ...now, ...over, preview: null, busy: true }; },
    timerRunsOut: () => { queue.request(cadPreviewSettings(now)); },
    workerAnswers: (requestId: number, amount: number) => {
      if (requestId === latest) now = { ...now, preview: amount, busy: !cadPreviewStillWanted(sent, now) };
      queue.settle(requestId);
    },
    canApply: () => now.preview !== null && !now.busy,
    now: () => now,
  };
}

describe("the edge tool's preview", () => {
  it("of the size before is not offered to be applied as the new one", () => {
    const edge = tool();
    edge.timerRunsOut();
    edge.change({ amount: 5 });
    edge.workerAnswers(1, 2);
    expect(edge.now()).toMatchObject({ amount: 5, preview: 2 });
    expect(edge.canApply()).toBe(false);
    edge.timerRunsOut();
    edge.workerAnswers(2, 5);
    expect(edge.now().preview).toBe(5);
    expect(edge.canApply()).toBe(true);
  });

  it("is offered as soon as it is the one asked for, also when the size went there and back", () => {
    const edge = tool();
    edge.timerRunsOut();
    edge.change({ amount: 5 });
    edge.change({ amount: 2 });
    edge.workerAnswers(1, 2);
    expect(edge.canApply()).toBe(true);
  });

  it("is told apart by every setting that changes the body, and by none that does not", () => {
    const sent = cadPreviewSettings(session());
    expect(cadPreviewStillWanted(sent, session())).toBe(true);
    for (const over of [{ amount: 3 }, { selectedEdgeIds: [3] }, { quality: "fine" }, { chamferAngle: 30 }, { endAmount: 4 }, { concave: true }, { outward: true }, { kind: "chamfer" }] as Partial<Session>[]) {
      expect(cadPreviewStillWanted(sent, session(over)), JSON.stringify(over)).toBe(false);
    }
    // A second radius left over from a fillet is no part of a chamfer.
    expect(cadPreviewStillWanted(cadPreviewSettings(session({ kind: "chamfer" })), session({ kind: "chamfer", endAmount: 4, concave: true }))).toBe(true);
    expect(cadPreviewStillWanted(null, session())).toBe(false);
  });

  it("is asked for and compared in the editor by these two", () => {
    const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("...cadPreviewSettings(edgeModifier),");
    expect(editor).toContain("busy: !cadPreviewStillWanted(asked, current),");
    // Refused because another tool took the worker: an older preview still shown does not become the new size's.
    const refused = editor.slice(editor.indexOf("if (message.staleSession) {"));
    expect(refused.slice(0, refused.indexOf("return;"))).toContain("busy: false, preview: null");
    expect(editor).not.toMatch(/preview,\s+componentPreviews,\s+busy: false,/);
  });
});
