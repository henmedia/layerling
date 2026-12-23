// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { t } from "@/lib/i18n";
import { setSpaceMouseDriverSettings } from "@/lib/spaceMouseConnection";
import { noteSpaceMouseDriverCall, spaceMouseReportEnvironment, spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Audit gp33-42: the 3D mouse report says what is in its file, and is recorded in a design only", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    setSpaceMouseDriverSettings({ enabled: true });
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    stopSpaceMouseReport();
    setSpaceMouseDriverSettings({ enabled: false });
    vi.restoreAllMocks();
  });
  const show = (startPage?: boolean) => {
    act(() => root.render(createElement(SpaceMouseSetting, { startPage })));
    return host.querySelector<HTMLElement>(".workspace-space-mouse-report");
  };
  const buttons = (section: HTMLElement | null) => [...(section?.querySelectorAll("button") ?? [])].map((button) => button.textContent);

  // Run first: the last recording stays in the module.
  it("offers no recording on the start page, but the one begun in a design can be seen and saved there", async () => {
    expect(show(true)).toBeNull();
    expect(buttons(show())).toEqual([t("workspace.spaceMouseReportRecord")]);
    act(() => startSpaceMouseReport(10, async () => ({ way: "3dx" })));
    const running = show(true);
    expect(buttons(running)).toEqual([]);
    expect(running!.querySelector('[role="status"]')!.textContent).toBe(t("workspace.spaceMouseReportRecording", { seconds: 10 }));
    expect(running!.textContent).not.toContain(t("workspace.spaceMouseReportHint", { seconds: 10 }));
    act(() => stopSpaceMouseReport());
    await vi.waitFor(() => expect(spaceMouseReportState().result?.setup).toBeTruthy());
    expect(buttons(show(true))).toEqual([t("workspace.spaceMouseReportSave")]);
    expect(buttons(show())).toEqual([t("workspace.spaceMouseReportRecord"), t("workspace.spaceMouseReportSave")]);
  });

  it("names what the file holds beside the recording", () => {
    expect(show()!.textContent).toContain("The file also names your browser, its language, your operating system, your screen and window size, your 3D mouse and the size of the design. The design itself and the names you gave are not in it.");
    // Whoever puts more into the file has to say so there.
    expect(Object.keys(spaceMouseReportEnvironment())).toEqual(["userAgent", "platform", "brands", "language", "screen", "window"]);
    act(() => startSpaceMouseReport(10));
    noteSpaceMouseDriverCall("write", "commands.activeCommand", "selection-set:Ada's lid");
    act(() => stopSpaceMouseReport());
    expect(JSON.stringify(spaceMouseReportState().result!.data)).not.toContain("Ada");
  });

  it("is asked for by the start page's settings, and said in every language", () => {
    expect(source("apps/web/src/components/workplane/WorkspaceSettingsModal.tsx").includes("<SpaceMouseSetting startPage={forNewDesigns} />")).toBe(true);
    const texts = readdirSync(resolve(process.cwd(), "apps/web/src/lib")).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name))
      .map((name) => /"workspace\.spaceMouseReportContents": "([^"]+)"/.exec(source(`apps/web/src/lib/${name}`))?.[1] ?? "");
    expect(texts).toHaveLength(28);
    expect(new Set(texts).size).toBe(28);
    expect(texts.filter((text) => !/3D|3 มิติ|ثلاثية|תלת/.test(text))).toEqual([]);
  });
});
