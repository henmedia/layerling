// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useModalDialog } from "@/lib/useModalDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Audit gp19-21: useModalDialog restores focus when dialog uses autoFocus", () => {
  function AutoFocusDialog({ onEscape }: { onEscape: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    useModalDialog(ref, { onEscape, ownEscapeInside: true });
    return createElement(
      "div",
      {
        ref,
        role: "alertdialog",
        "aria-modal": "true",
        onKeyDown: (event: React.KeyboardEvent) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            onEscape();
          }
        },
      },
      createElement("button", { id: "cancel-btn", type: "button", autoFocus: true }, "Cancel"),
      createElement("button", { id: "ok-btn", type: "button" }, "OK"),
    );
  }

  it("restores focus to the opener button after closing a dialog whose child has autoFocus", () => {
    const opener = document.createElement("button");
    opener.id = "opener";
    opener.textContent = "Open";
    document.body.append(opener);
    opener.focus();
    expect(document.activeElement).toBe(opener);

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const onEscape = vi.fn(() => {
      root.render(null);
    });

    act(() => root.render(createElement(AutoFocusDialog, { onEscape })));
    // React's autoFocus moved focus into the dialog during commit.
    expect(document.activeElement?.id).toBe("cancel-btn");

    // Closing the dialog with Escape must return focus to the opener, not document.body.
    act(() => {
      document.getElementById("cancel-btn")!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);

    act(() => root.unmount());
  });
});
