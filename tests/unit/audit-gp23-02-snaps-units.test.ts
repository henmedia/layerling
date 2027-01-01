// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SplitPanel, type SplitConnectorPreviewState } from "@/components/workplane/SplitPanel";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import { setPrinterPlay } from "@/lib/printerPlay";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setPrinterPlay(null);
});

function mount(
  connectors: Partial<SplitConnectorOptions>,
  workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE,
  connectorPreview: SplitConnectorPreviewState = { state: "done", tally: { placed: 2, faces: 1, tooSmall: 0, tooThin: 0 }, holes: 0, points: [] },
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(SplitPanel, {
      axis: "x",
      rotation: [0, 0],
      position: 0,
      min: -30,
      max: 30,
      targetCount: 1,
      workspace,
      busy: false,
      error: null,
      picking: false,
      connectors: { ...SPLIT_CONNECTOR_DEFAULTS, ...connectors },
      connectorPreview,
      onPickToggle: () => {},
      onAxisChange: () => {},
      onAlignToWorkplane: () => {},
      onRotationChange: () => {},
      onPositionChange: () => {},
      onConnectorsChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return container.textContent ?? "";
}

describe("audit gp23-02: grip fins raised clearance and strain formatting in non-mm units and locales", () => {
  it("never reports the 0.1 mm clearance floor as 0 in or 0 ft in Imperial workspaces", () => {
    setPrinterPlay(0.05);
    const inchFraction: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 1, inchFormat: "fraction" };
    const fracText = mount({ kind: "snaps", clearance: 0.05 }, inchFraction);
    expect(fracText).not.toContain("made with 0 in per side");
    expect(fracText).toContain("made with 0.0039 in per side");
    act(() => root?.unmount());
    container?.remove();

    const inchDecimal: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" };
    const decText = mount({ kind: "snaps", clearance: 0.05 }, inchDecimal);
    expect(decText).not.toContain("made with 0 in per side");
    expect(decText).toContain("made with 0.0039 in per side");
    act(() => root?.unmount());
    container?.remove();

    const feet: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (feet)", accuracy: 2 };
    const feetText = mount({ kind: "snaps", clearance: 0 }, feet);
    expect(feetText).not.toContain("made with 0 ft per side");
    expect(feetText).toContain("made with 0.00033 ft per side");
  });

  it("keeps metric mm, cm, and stud formatting unchanged and respects locale decimal separator", async () => {
    const mmText = mount({ kind: "snaps", clearance: 0.05 }, DEFAULT_WORKPLANE_WORKSPACE);
    expect(mmText).toContain("made with 0.1 mm per side");
    act(() => root?.unmount());
    container?.remove();

    const cmText = mount({ kind: "snaps", clearance: 0.05 }, { ...DEFAULT_WORKPLANE_WORKSPACE, scale: "1:10 (centimeters)" });
    expect(cmText).toContain("made with 0.01 cm per side");
    act(() => root?.unmount());
    container?.remove();

    await ensureLanguageLoaded("de");
    await setLanguage("de", false);
    const deText = mount({ kind: "snaps", clearance: 0.05, snapDepth: 7, snapHold: 0.4 }, DEFAULT_WORKPLANE_WORKSPACE);
    expect(deText).toContain("0,1 mm");
    expect(deText).toContain("2,5 %");
  });
});
