// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PlateBar } from "@/components/workplane/PlateBar";
import { setLanguage } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => setLanguage("en", false));

it("the plate bar speaks the new language at once, though it is not drawn again with the editor", async () => {
  await setLanguage("en", false);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const nothing = () => undefined;
  const element = createElement(PlateBar, {
    plates: [{ label: "Plate 1", name: "", bodies: 1, overhangs: 0 }], active: 0, selectionCount: 0, perRow: 0,
    onPerRow: nothing, onSelect: nothing, onAdd: nothing, onShowAll: nothing, onSelectBodies: nothing, onRename: nothing,
    onMove: nothing, onRemove: nothing, onArrange: nothing, onExport: nothing, onClose: nothing,
  } as unknown as Parameters<typeof PlateBar>[0]);
  act(() => root.render(element));
  const english = host.innerHTML;
  await act(async () => { await setLanguage("de", false); });
  expect(host.innerHTML).not.toBe(english);
  expect(host.textContent).toContain("Platten");
  act(() => root.unmount());
  // The chips' own names come from the hook.
  expect(readFileSync("apps/web/src/components/workplane/useBuildPlates.ts", "utf8")).toContain("[count, language, overhangs, shapes, workspace]");
});
