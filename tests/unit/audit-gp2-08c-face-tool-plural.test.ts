// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FaceToolPanel } from "@/components/workplane/FaceToolPanel";
import { DEFAULT_FACE_TOOL } from "@/lib/faceTool";
import { ensureLanguageLoaded, getLanguage, setLanguage, tPlural } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
const originalLanguage = getLanguage();

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  void setLanguage(originalLanguage, false);
});

describe("Audit gp2-08c: FaceToolPanel uses tPlural for picked face count", () => {
  it("renders the Polish 'few' plural form for 2 picked faces", async () => {
    await ensureLanguageLoaded("pl");
    await setLanguage("pl", false);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(FaceToolPanel, {
        targetName: "Box",
        faceCount: 2,
        settings: DEFAULT_FACE_TOOL,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        thickness: 20,
        emptyCount: 0,
        busy: false,
        onChange: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      }));
    });

    const expected = tPlural(2, "deleteFace.countOne", "deleteFace.countMany");
    expect(container.textContent).toContain(expected);
  });
});
