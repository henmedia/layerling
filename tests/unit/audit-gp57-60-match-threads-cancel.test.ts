import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("audit gp57-60: match_threads returns a reason instead of bare Cancel when aborted", () => {
  it("does not return the common.cancel button label as the cancellation error message", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const start = editor.indexOf("const matchThreadsByIds = ");
    const end = editor.indexOf("const matchSelectedThreads = ", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = editor.slice(start, end);

    expect(body).not.toContain('message: t("common.cancel")');
    expect(body).not.toContain('runAbort.signal.aborted ? "common.cancel"');
    expect(body).toContain("Matching threads was cancelled");
  });
});
