// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { t } from "@/lib/i18n";
import { LID_DEFAULTS } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function renderLid(rooms: Parameters<typeof LidPanel>[0]["rooms"]) {
  if (!container) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Box",
      settings: { ...LID_DEFAULTS, labelSide: "outside" },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      rooms,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return container;
}

describe("Audit gp2-08c: LidPanel distinguishes measuring (undefined) from no rooms (null)", () => {
  it("shows lid.labelsMeasuring when rooms is undefined and lid.labelsNoRooms when rooms is null", () => {
    const panel = renderLid(undefined);
    expect(panel.textContent).toContain(t("lid.labelsMeasuring"));
    expect(panel.textContent).not.toContain(t("lid.labelsNoRooms"));

    renderLid(null);
    expect(panel.textContent).toContain(t("lid.labelsNoRooms"));
    expect(panel.textContent).not.toContain(t("lid.labelsMeasuring"));
  });
});
