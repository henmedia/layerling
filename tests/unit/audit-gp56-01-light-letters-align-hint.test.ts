// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LightLettersPanel } from "@/components/workplane/LightLettersPanel";
import { t } from "@/lib/i18n";
import { LIGHT_LETTERS_DEFAULTS, type LightLettersRecord } from "@/lib/lightLetters";
import { SETTING_CARD_TEXT } from "@/lib/settingHelpCard";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Audit gp56-01: LightLettersPanel multiline alignment hint", () => {
  it("uses prop.textBlockAlignHint instead of textBlock.linesHint on the alignment control", () => {
    const record: LightLettersRecord = {
      settings: { ...LIGHT_LETTERS_DEFAULTS, source: "text", text: "HELLO\nWORLD" },
    };
    act(() => {
      root.render(createElement(LightLettersPanel, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        editing: { id: "sign-1", record },
        selection: null,
        onTakeSelection: async () => ({ rings: [] }),
        onClose: () => {},
        onCreate: vi.fn(async () => "sign-1"),
      }));
    });
    const alignGroup = host.querySelector<HTMLElement>(`[role="radiogroup"][aria-label="${t("lightLetters.align")}"]`);
    expect(alignGroup).not.toBeNull();
    const labelSpan = alignGroup!.querySelector<HTMLElement>(`span[${SETTING_CARD_TEXT}]`);
    expect(labelSpan?.getAttribute(SETTING_CARD_TEXT)).toBe(t("prop.textBlockAlignHint"));
    expect(labelSpan?.getAttribute(SETTING_CARD_TEXT)).not.toContain(t("textBlock.linesHint", { max: 2 }));
  });
});
