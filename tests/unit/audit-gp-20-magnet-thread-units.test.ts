// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { MAGNET_POCKET_DEFAULTS } from "@/lib/magnetPocket";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp-20: MagnetPocketPanel and ThreadInsertPanel X/Y workspace units", () => {
  const inches = { units: "Imperial", scale: "1:1 (inches)" } as const;

  it("MagnetPocketPanel shows X/Y in inches and converts typed inch values to mm", () => {
    const onCoordinates = vi.fn();
    const host = mount(
      createElement(MagnetPocketPanel, {
        targetName: "Box",
        spec: MAGNET_POCKET_DEFAULTS,
        both: false,
        partner: { state: "none" },
        partnerResult: null,
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: { x: 25.4, y: 12.7 },
        workspace: inches,
        corner: "bl",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onSpec: () => {},
        onBoth: () => {},
        onCoordinates,
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      }),
    );

    const labels = Array.from(host.querySelectorAll("label > span")).map((el) => el.textContent);
    expect(labels).toContain("X (in)");
    expect(labels).toContain("Y (in)");

    const xInput = Array.from(host.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === "X (in)")!.querySelector("input")!;
    const yInput = Array.from(host.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === "Y (in)")!.querySelector("input")!;
    expect(xInput.value).toBe("1");
    expect(yInput.value.replace(",", ".")).toBe("0.5");

    act(() => xInput.focus());
    setInput(xInput, "2");
    expect(onCoordinates).toHaveBeenLastCalledWith(50.8, 12.7);

    act(() => yInput.focus());
    setInput(yInput, "1/4");
    expect(onCoordinates).toHaveBeenLastCalledWith(25.4, 6.35);
  });

  it("ThreadInsertPanel shows X/Y in inches and converts typed inch values to mm", () => {
    const onCoordinates = vi.fn();
    const host = mount(
      createElement(ThreadInsertPanel, {
        targetName: "Box",
        preset: THREAD_INSERT_SIZES[0].name,
        customDiameter: "",
        customLength: "",
        spec: THREAD_INSERT_SIZES[0],
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: { x: 50.8, y: 6.35 },
        workspace: inches,
        corner: "bl",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onPreset: () => {},
        onCustomDiameter: () => {},
        onCustomLength: () => {},
        onCoordinates,
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      }),
    );

    const labels = Array.from(host.querySelectorAll("label > span")).map((el) => el.textContent);
    expect(labels).toContain("X (in)");
    expect(labels).toContain("Y (in)");

    const xInput = Array.from(host.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === "X (in)")!.querySelector("input")!;
    const yInput = Array.from(host.querySelectorAll("label")).find((l) => l.querySelector("span")?.textContent === "Y (in)")!.querySelector("input")!;
    expect(xInput.value).toBe("2");
    expect(yInput.value.replace(",", ".")).toBe("0.25");

    act(() => xInput.focus());
    setInput(xInput, "1.5");
    const lastCall = onCoordinates.mock.calls[onCoordinates.mock.calls.length - 1];
    expect(lastCall[0]).toBeCloseTo(38.1, 6);
    expect(lastCall[1]).toBeCloseTo(6.35, 6);
  });
});
