// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WHATS_NEW_MANUAL_VERSIONS, type WhatsNewEntry } from "@/lib/whatsNew";

/* "Show earlier versions" goes away with its click and took the focus along: Escape no longer closed the window (gp33-05). */

const all = Array.from({ length: WHATS_NEW_MANUAL_VERSIONS + 2 }, (_, index) => ({
  version: `0.${index + 1}.0`, date: "2026-01-01", items: [{ title: { en: `Card ${index + 1}` }, body: { en: "Text" } }],
})) as unknown as WhatsNewEntry[];
vi.mock("@/lib/useWhatsNew", async (original) => ({ ...(await original<object>()), useWhatsNewEntries: () => ({ all, status: "ready" }) }));
const { WhatsNewWindow } = await import("@/components/workplane/WhatsNewWindow");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let unmount: (() => void) | null = null;
afterEach(() => { unmount?.(); unmount = null; });

describe("What's new after 'Show earlier versions'", () => {
  it("keeps the keys, so Escape closes the window and Delete stays in it", () => {
    const onClose = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(WhatsNewWindow, { onClose })));
    unmount = () => { act(() => root.unmount()); host.remove(); };
    const earlier = host.querySelector<HTMLButtonElement>("button.whats-new-earlier")!;
    earlier.focus();
    act(() => earlier.click());
    expect(host.querySelector("button.whats-new-earlier")).toBeNull();
    expect(host.querySelector(".whats-new-earlier-heading")).not.toBeNull();
    const seen: string[] = [];
    const onWindowKey = (event: KeyboardEvent) => void seen.push(event.key);
    window.addEventListener("keydown", onWindowKey);
    for (const key of ["Delete", "Escape"]) act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
    window.removeEventListener("keydown", onWindowKey);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([]);
  });
});
