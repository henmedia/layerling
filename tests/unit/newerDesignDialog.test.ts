// @vitest-environment jsdom
import { act, createElement, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { NewerDesignDialog } from "@/components/NewerDesignDialog";
import { closeNewerDesignWarning, newerDesignWarnings, subscribeToNewerDesigns, warnOfNewerDesign } from "@/lib/newerDesignWarning";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * A design saved by a newer layerling: what this version does not know is lost when it saves, and the file then carries
 * this version's number. The warning was a line on the start page, gone as soon as the editor opened.
 */
function Host() {
  const designs = useSyncExternalStore(subscribeToNewerDesigns, newerDesignWarnings, newerDesignWarnings);
  return designs.length ? createElement(NewerDesignDialog, { designs, current: "1.0.0", onClose: closeNewerDesignWarning }) : null;
}

let root: Root | null = null;

function mount() {
  const place = document.createElement("div");
  document.body.append(place);
  root = createRoot(place);
  act(() => root!.render(createElement(Host)));
  return () => place.querySelector<HTMLElement>("[role=alertdialog]");
}

afterEach(() => {
  act(() => {
    closeNewerDesignWarning();
    root?.unmount();
  });
  document.body.innerHTML = "";
});

describe("the warning about a design of a newer layerling", () => {
  it("names the design and both versions and stays until it is closed", () => {
    const dialog = mount();
    expect(dialog()).toBeNull();
    act(() => warnOfNewerDesign("Gear", "99.0.0"));
    expect(dialog()?.textContent).toContain("Gear (layerling 99.0.0)");
    expect(dialog()?.textContent).toContain("layerling 1.0.0");
    expect(dialog()?.textContent).toMatch(/lost for good/);
    // A click beside the window does not close it.
    act(() => dialog()!.click());
    expect(dialog()).not.toBeNull();
    act(() => dialog()!.querySelector<HTMLElement>(".dashboard-confirm-save")!.click());
    expect(dialog()).toBeNull();
  });

  it("shares one window for several designs, each once, and leaves designs of this version alone", () => {
    const dialog = mount();
    act(() => {
      warnOfNewerDesign("Plain", undefined);
      warnOfNewerDesign("Gear", "99.0.0");
      warnOfNewerDesign("Gear", "99.0.0");
      warnOfNewerDesign("Lid", "98.0.0");
    });
    expect([...dialog()!.querySelectorAll("li")].map((item) => item.textContent)).toEqual(["Gear (layerling 99.0.0)", "Lid (layerling 98.0.0)"]);
  });

  it("is given on every way a design comes in", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
    // Opened from a file or the server, taken from the server, stored in this browser, three ways out of a backup, and what could be read of a damaged one.
    expect(page.match(/warnOfNewerDesign\(\w+\.name, \w+\.savedWithNewerVersion\)/g)).toHaveLength(7);
    expect(readFileSync("apps/web/src/lib/useCustomShapes.ts", "utf8")).toMatch(/warnOfNewerDesign\(file\.name/);
  });
});
