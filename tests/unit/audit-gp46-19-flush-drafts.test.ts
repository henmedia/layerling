// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushInputDrafts } from "@/lib/blurActiveTextField";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { ProjectNameField } from "@/components/workplane/ProjectNameField";
import { CompactMeasureField, RangeProperty, TagBackFields } from "@/components/workplane/ShapeInspector";
import { PointCoordinateField } from "@/components/workplane/ViewportOverlays";

describe("Audit gp46-19: flushInputDrafts commits focused drafts without stealing focus", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function setInput(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  it("commits an unleft RangeProperty size draft on flushInputDrafts and avoids double-commit on later blur", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: 20,
        min: 1,
        max: 200,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange,
      })));
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => {
        input.focus();
      });
      act(() => {
        setInput(input, "57");
      });
      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        flushInputDrafts();
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(57);
      // Focus stays in the field (e.g. if tab only became hidden and returns later).
      expect(document.activeElement).toBe(input);

      // Blurring afterwards without further typing must not double-commit.
      act(() => {
        input.blur();
      });
      expect(onChange).toHaveBeenCalledTimes(1);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("ignores invalid/empty drafts in RangeProperty during flushInputDrafts", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: 20,
        min: 1,
        max: 200,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange,
      })));
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => { input.focus(); });
      act(() => { setInput(input, "-"); });
      act(() => { flushInputDrafts(); });
      expect(onChange).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("commits an unleft ProjectNameField, CompactMeasureField, and PointCoordinateField draft on flushInputDrafts", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const onName = vi.fn();
    const onMeasure = vi.fn();
    const onCoord = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement("div", null,
        createElement(ProjectNameField, { projectName: "Old Name", onProjectNameChange: onName }),
        createElement(CompactMeasureField, { label: "Grow", value: 2, min: 0, max: 20, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: onMeasure }),
        createElement(PointCoordinateField, { label: "X", value: 10, workspace: DEFAULT_WORKPLANE_WORKSPACE, onCommit: onCoord }),
      )));
      const [nameInput, measureInput, coordInput] = [...host.querySelectorAll<HTMLInputElement>("input")];
      act(() => { nameInput.focus(); setInput(nameInput, "New Name"); });
      expect(onName).not.toHaveBeenCalled();
      act(() => { flushInputDrafts(); });
      expect(onName).toHaveBeenCalledWith("New Name");

      act(() => { measureInput.focus(); setInput(measureInput, "4.5"); });
      expect(onMeasure).not.toHaveBeenCalled();
      act(() => { flushInputDrafts(); });
      expect(onMeasure).toHaveBeenCalledWith(4.5);

      act(() => { coordInput.focus(); setInput(coordInput, "33"); });
      expect(onCoord).not.toHaveBeenCalled();
      act(() => { flushInputDrafts(); });
      expect(onCoord).toHaveBeenCalledWith(33);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("hands on a size typed for the back of a tag, once, when the design is saved before the field is left", () => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(TagBackFields, { shapeId: "a", back: { text: "Hi", size: 5, depth: 0.6 } as never, layers: [{ height: 3 }] as never, flush: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange })));
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => input.focus());
      act(() => setInput(input, "9"));
      act(() => flushInputDrafts());
      expect(onChange.mock.calls.map(([back]) => back.size)).toEqual([9]);
      act(() => input.blur());
      act(() => { vi.advanceTimersByTime(2000); });
      expect(new Set(onChange.mock.calls.map(([back]) => back.size))).toEqual(new Set([9]));
    } finally {
      act(() => root.unmount());
      host.remove();
      vi.useRealTimers();
    }
  });

  it("writes the updated design name to localStorage synchronously in renameProject", () => {
    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const start = page.indexOf("const renameProject = (projectId: string, name: string) => {");
    const end = page.indexOf("const renameSharedProjectFile =", start);
    expect(start).toBeGreaterThan(-1);
    expect(page.slice(start, end)).toContain("storeProjectListNow();");
  });
});
