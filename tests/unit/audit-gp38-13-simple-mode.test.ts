// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { SIMPLE_MODE_BOOT_SCRIPT, SIMPLE_MODE_STORAGE_KEY, isSimpleModeFixed, setServerSimpleMode, setSimpleMode } from "@/lib/simpleMode";

const stored = () => window.localStorage.getItem(SIMPLE_MODE_STORAGE_KEY);
const shown = () => document.documentElement.dataset.simpleMode === "on";

describe("audit gp38-13: the choice of the simple mode", () => {
  afterEach(() => {
    setServerSimpleMode(null);
    setSimpleMode(false);
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("a server that fixes it leaves the browser's own choice as it was", () => {
    setSimpleMode(true);
    setServerSimpleMode("always");
    setSimpleMode(false);
    expect(isSimpleModeFixed()).toBe(true);
    expect(stored()).toBe("on");
    expect(shown()).toBe(true);
  });

  it("a server that only suggests it can be overruled, both ways and over an earlier choice", () => {
    setServerSimpleMode("on");
    expect(isSimpleModeFixed()).toBe(false);
    setSimpleMode(false);
    expect([stored(), shown()]).toEqual(["off", false]);
    setSimpleMode(true);
    expect([stored(), shown()]).toEqual(["on", true]);
    setSimpleMode(false);
    expect([stored(), shown()]).toEqual(["off", false]);
  });

  it("a link's mode is read with spaces around it before the page paints, as it is afterwards", () => {
    window.history.replaceState(null, "", "/?editor=1&mode=%20Simple%20");
    delete document.documentElement.dataset.simpleMode;
    new Function(SIMPLE_MODE_BOOT_SCRIPT)();
    expect([stored(), shown()]).toEqual(["on", true]);
    expect(window.location.search).toBe("?editor=1");
  });
});
