// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DesignDetailsDialog } from "@/components/DesignDetailsDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function open(name = "Bracket", description = "PETG\nv2") {
  const onSave = vi.fn();
  const onClose = vi.fn();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(createElement(DesignDetailsDialog, { name, nameLimit: 80, description, onSave, onClose })));
  return { onSave, onClose, input: host.querySelector("input")!, textarea: host.querySelector("textarea")!, save: host.querySelector<HTMLButtonElement>(".dashboard-confirm-save")! };
}

function type(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("a design's name and description in one window (Discussion #2998)", () => {
  it("shows both, starts in the name and saves both with one press", () => {
    const { onSave, input, textarea, save } = open();
    expect([input.value, textarea.value]).toEqual(["Bracket", "PETG\nv2"]);
    expect(document.activeElement).toBe(input);
    type(input, "Bracket v3");
    type(textarea, "PETG, printed");
    act(() => save.click());
    expect(onSave.mock.calls).toEqual([["Bracket v3", "PETG, printed"]]);
  });

  it("does not take an empty name, not with Ctrl+Enter from the description either", () => {
    const { onSave, input, textarea, save } = open();
    type(input, "   ");
    expect(save.disabled).toBe(true);
    const ctrlEnter = () => act(() => { textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true })); });
    ctrlEnter();
    expect(onSave).not.toHaveBeenCalled();
    type(input, "Hook");
    ctrlEnter();
    expect(onSave.mock.calls).toEqual([["Hook", "PETG\nv2"]]);
  });

  it("closes on Escape without saving", () => {
    const { onSave, onClose, input, textarea } = open();
    type(textarea, "gone");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("is one window for the card's menu and for the editor", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
    expect(page.match(/<DesignDetailsDialog/g)).toHaveLength(1);
    expect(page).toContain("onEditDesignDetails={setDetailsDesignId}");
    expect(page).toContain("onEditProjectDetails={() => setDetailsDesignId(activeProjectId)}");
    // It stands beside the editor, whose key is the design's id: the same key twice mixes the two up.
    expect(page).toContain("key={`details-${detailsDesign.id}`}");
    const toolbar = readFileSync("apps/web/src/components/workplane/SecondaryToolbar.tsx", "utf8");
    expect(toolbar.match(/\{detailsButton\}/g)).toHaveLength(2);
  });

  it("sends the newest text in turn with the design's saves, and says a refusal in the editor (Antigravity round 1)", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8").replace(/\r\n/g, "\n");
    const send = page.slice(page.indexOf("const sendDescriptionToServer"), page.indexOf("const saveDesignDetails"));
    const turn = send.indexOf("await queueSharedStep(");
    expect(turn).toBeGreaterThan(0);
    for (const inside of ["readDesignDescription(projectId)", "await sendServerDescription(", "setSharedBindingNow("]) expect(send.indexOf(inside)).toBeGreaterThan(turn);
    // The text here is the newest already: an older one that arrives must not be written back over it.
    expect(send).not.toContain("writeDesignDescription");
    expect(page.match(/sayServerFailure\(projectId, error, /g)).toHaveLength(2);
  });
});
