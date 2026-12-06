import { describe, expect, it } from "vitest";
import { confirmTabCloseOn, normalizeConfirmTabClose } from "@/lib/confirmTabClose";
import { parseSettingsFile, readBrowserSettings } from "@/lib/settingsFile";

// Discussion #2450: "Ask before closing the tab" holds for the whole browser.
describe("confirmTabClose", () => {
  it("reads only on and off as a choice", () => {
    expect(normalizeConfirmTabClose("on")).toBe(true);
    expect(normalizeConfirmTabClose("off")).toBe(false);
    expect(normalizeConfirmTabClose(null)).toBeNull();
    expect(normalizeConfirmTabClose("yes")).toBeNull();
  });

  it("follows the browser's choice over the design's old value", () => {
    expect(confirmTabCloseOn(true, false)).toBe(true);
    expect(confirmTabCloseOn(false, true)).toBe(false);
  });

  it("follows the design's old value while the browser never chose", () => {
    expect(confirmTabCloseOn(null, true)).toBe(true);
    expect(confirmTabCloseOn(null, false)).toBe(false);
    expect(confirmTabCloseOn(null, undefined)).toBe(false);
  });

  it("goes along in the settings file only when the browser chose", () => {
    const storage = (values: Record<string, string>) => ({ getItem: (key: string) => values[key] ?? null });
    expect(readBrowserSettings(storage({ "layerling.confirmTabClose": "on" })).confirmTabClose).toBe(true);
    expect("confirmTabClose" in readBrowserSettings(storage({}))).toBe(false);
    const file = (browser: object) => JSON.stringify({ format: "layerling-settings", version: 1, workspace: {}, browser });
    expect(parseSettingsFile(file({ confirmTabClose: false }))?.browser.confirmTabClose).toBe(false);
    expect(parseSettingsFile(file({}))?.browser.confirmTabClose).toBeUndefined();
  });
});
