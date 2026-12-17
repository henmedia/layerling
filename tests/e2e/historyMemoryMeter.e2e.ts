// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HistoryMemoryMeter } from "@/components/workplane/HistoryMemoryMeter";
import type { BrowserStorageUse } from "@/lib/historyMemoryMeter";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The memory bar beside the brand (Facebook, 16.12.2026): twenty steps, the figures on pointing, the steps on a click. */
const MB = 1024 * 1024;
let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function render(historyBytes: number, storage: BrowserStorageUse | null = null, onOpen: () => void = () => {}) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(createElement(HistoryMemoryMeter, { historyBytes, storage, onOpen })));
  return container.querySelector<HTMLButtonElement>("[data-testid=history-memory-meter]")!;
}

const lit = (meter: HTMLElement) => [...meter.querySelectorAll("span.lit")];

describe("the memory bar", () => {
  it("has twenty steps and lights none for an empty history", () => {
    const meter = render(0);
    expect(meter.querySelectorAll("span")).toHaveLength(20);
    expect(lit(meter)).toHaveLength(0);
    expect(meter.dataset.zone).toBe("green");
    expect(meter.title).toContain("Plenty of room");
  });

  it("lights the steps in their colours as the history grows, and is red with all of them", () => {
    const yellow = render(200 * MB);
    expect(yellow.dataset.zone).toBe("yellow");
    expect(lit(yellow)).toHaveLength(10);
    expect(lit(yellow).filter((step) => step.classList.contains("zone-green"))).toHaveLength(8);
    expect(lit(yellow).filter((step) => step.classList.contains("zone-yellow"))).toHaveLength(2);
    const full = render(400 * MB);
    expect(full.classList.contains("zone-red")).toBe(true);
    expect(lit(full)).toHaveLength(20);
    expect(full.title).toContain("Almost full");
  });

  it("tells the figures and what to do when pointed at", () => {
    const meter = render(300 * MB, { usage: 1.4 * 1024 * MB, quota: 6 * 1024 * MB });
    const lines = meter.title.split("\n");
    expect(lines[0]).toBe("Time to tidy up");
    expect(lines[1]).toBe("History: 300 MB of 400 MB");
    expect(lines[2]).toBe("Browser storage: 1.4 GB of 6.0 GB used");
    expect(lines[3]).toContain("Delete the largest steps");
    expect(lines[4]).toContain("Click");
    expect(meter.getAttribute("aria-label")).toContain("History memory");
    expect(meter.getAttribute("aria-label")).toContain("300 MB");
  });

  it("leaves the storage line out where the browser gives no figures", () => {
    const meter = render(50 * MB, null);
    expect(meter.title).not.toContain("Browser storage");
  });

  it("goes red for a full browser storage, however small the history", () => {
    const meter = render(5 * MB, { usage: 5.9 * 1024 * MB, quota: 6 * 1024 * MB });
    expect(meter.dataset.zone).toBe("red");
    expect(meter.title).toContain("Browser storage: 5.9 GB of 6.0 GB used");
  });

  it("opens the history's steps at a click", () => {
    const onOpen = vi.fn();
    const meter = render(10 * MB, null, onOpen);
    act(() => meter.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
