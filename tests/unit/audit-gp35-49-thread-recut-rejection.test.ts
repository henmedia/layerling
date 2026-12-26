import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupNeedsThreadRecut } from "@/lib/groupThreadRecut";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

const effect = editorSource("const threadRecutRef = useRef", "const centerSelectionOnWorkplane = useCallback");

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("audit gp35-49: threadRecutRef async IIFE catches worker rejections (gp35-29 follow-up 6)", () => {
  it("does not emit an unhandledRejection when threadRecutGroup rejects", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
    process.on("unhandledRejection", onUnhandled);
    try {
      const editor = resizeStage(effect, { groupNeedsThreadRecut, interactionHistoryTimerRef: { current: null } }, platedGroup(20));
      editor.names.threadRecutGroup = async () => { throw new Error("worker crashed"); };
      editor.names.buildGroupedShapeOffThread = () => undefined;

      editor.step("group", { width: 40 });
      await vi.advanceTimersByTimeAsync(100);
      // Let microtasks flush so any unhandled rejection fires before assertion.
      await Promise.resolve();
      await Promise.resolve();

      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});
