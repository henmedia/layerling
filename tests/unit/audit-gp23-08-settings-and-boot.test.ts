// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { parseSettingsFile, SETTINGS_FILE_FORMAT } from "@/lib/settingsFile";
import { SIMPLE_MODE_BOOT_SCRIPT, SIMPLE_MODE_STORAGE_KEY } from "@/lib/simpleMode";

afterEach(() => {
  delete document.documentElement.dataset.simpleMode;
  delete document.documentElement.dataset.simpleModeEnlarge;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("audit gp23-08: settings file printerPlay and simpleMode boot script", () => {
  it("ignores corrupted printerPlay values instead of wiping the browser setting, while keeping valid values and explicit null", () => {
    for (const corrupt of ["not-a-number", "", "   ", -0.2, false, {}]) {
      const parsed = parseSettingsFile(JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: 1,
        workspace: {},
        browser: { printerPlay: corrupt },
      }));
      expect(parsed).not.toBeNull();
      expect("printerPlay" in parsed!.browser, String(corrupt)).toBe(false);
    }

    const cleared = parseSettingsFile(JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: 1,
      workspace: {},
      browser: { printerPlay: null },
    }));
    expect(cleared!.browser.printerPlay).toBeNull();

    const numeric = parseSettingsFile(JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: 1,
      workspace: {},
      browser: { printerPlay: 0.15 },
    }));
    expect(numeric!.browser.printerPlay).toBe(0.15);

    const text = parseSettingsFile(JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: 1,
      workspace: {},
      browser: { printerPlay: "0,2" },
    }));
    expect(text!.browser.printerPlay).toBe(0.2);
  });

  it("still applies simpleMode in SIMPLE_MODE_BOOT_SCRIPT when history.replaceState or localStorage.setItem throws", () => {
    const origReplace = window.history.replaceState;
    try {
      window.history.pushState(null, "", "/?mode=simple");
      window.history.replaceState = () => { throw new DOMException("SecurityError"); };
      new Function(SIMPLE_MODE_BOOT_SCRIPT)();
      expect(document.documentElement.dataset.simpleMode).toBe("on");
    } finally {
      window.history.replaceState = origReplace;
    }

    delete document.documentElement.dataset.simpleMode;
    window.localStorage.clear();
    const origSetItem = Storage.prototype.setItem;
    try {
      window.history.pushState(null, "", "/?mode=simple");
      Storage.prototype.setItem = () => { throw new DOMException("QuotaExceededError"); };
      new Function(SIMPLE_MODE_BOOT_SCRIPT)();
      expect(document.documentElement.dataset.simpleMode).toBe("on");
    } finally {
      Storage.prototype.setItem = origSetItem;
      window.localStorage.removeItem(SIMPLE_MODE_STORAGE_KEY);
    }
  });
});
