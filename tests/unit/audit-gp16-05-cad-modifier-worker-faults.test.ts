import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import { cadModifierTimeoutMessage, cadModifierUserErrorMessage, cadModifierWorkerFailureMessage } from "@/lib/cadModifierRuntime";

const EDITOR_SOURCE = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

function sliceBlock(marker: string, length: number) {
  const index = EDITOR_SOURCE.indexOf(marker);
  expect(index, `marker not found: ${marker}`).toBeGreaterThan(-1);
  return EDITOR_SOURCE.slice(index, index + length);
}

describe("Audit gp16-05: cadModifier worker client fault injection & translations", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("translates all cadModifier worker failure and timeout strings in non-English languages", async () => {
    await setLanguage("de", false);
    expect(localizedError("Timed out waiting for the CAD worker; the worker was restarted")).toBe(t("status.computeTimedOut"));
    expect(localizedError("The CAD worker is not ready")).toBe(t("edge.errorWorkerFailed"));
    expect(localizedError("The CAD worker rejected the request")).toBe(t("edge.errorWorkerFailed"));
    expect(cadModifierUserErrorMessage(cadModifierTimeoutMessage("prepare"))).toBe(t("edge.errorPrepareTimeout"));
    expect(cadModifierUserErrorMessage(cadModifierTimeoutMessage("preview"))).toBe(t("edge.errorPreviewTimeout"));
    expect(cadModifierUserErrorMessage(cadModifierWorkerFailureMessage())).toBe(t("edge.errorWorkerFailed"));
  });

  it("ignores late onmessage replies from a replaced cadModifier worker", () => {
    const block = sliceBlock("worker.onmessage = (event: MessageEvent<CadModifierWorkerResponse>) => {", 260);
    expect(block).toContain("if (cadModifierWorkerRef.current !== worker) return;");
  });

  it("bumps prepare/preview request refs and translates notice in armCadModifierWatchdog timeout", () => {
    const block = sliceBlock("const armCadModifierWatchdog = useCallback(", 1100);
    expect(block).toContain("cadModifierPrepareRef.current =");
    expect(block).toContain("cadModifierLatestPreviewRef.current =");
    expect(block).toContain("setNotice(cadModifierUserErrorMessage(message) ?? message)");
  });

  it("disposes kernel gate and translates notice in reportWorkerFailure", () => {
    const block = sliceBlock("const reportWorkerFailure = (worker: Worker | null) => {", 1200);
    expect(block).toContain("cadModifierKernelGateRef.current?.dispose()");
    expect(block).toContain("setNotice(cadModifierUserErrorMessage(message) ?? message)");
  });

  it("rejects pending async requests and disposes kernel gate when postCadModifierRequest throws", () => {
    const block = sliceBlock("const postCadModifierRequest = useCallback(", 900);
    expect(block).toContain("cadModifierPendingRef.current");
    expect(block).toContain("cadModifierKernelGateRef.current?.dispose()");
  });

  it("shows a translated notice when postCadModifierRequestAsync timeout closes an open edge panel", () => {
    const block = sliceBlock("if (foreignPanel) {", 1000);
    expect(block).toContain("setNotice(cadModifierUserErrorMessage(message) ?? message)");
    // The panel is closed by then, so the notice must not ask to cancel the tool.
    expect(block).toContain('if (hadPanel) setNotice(t("status.computeTimedOut"))');
  });

  it("translates worker startup failure notices in startEdgeModifier and sendCadPreview", () => {
    const startBlock = sliceBlock("if (prepareRequestId === null) {", 350);
    expect(startBlock).toContain("setNotice(cadModifierUserErrorMessage(message) ?? message)");

    const previewBlock = sliceBlock("if (requestId === null) {", 350);
    expect(previewBlock).toContain("setNotice(cadModifierUserErrorMessage(message) ?? message)");
  });
});
