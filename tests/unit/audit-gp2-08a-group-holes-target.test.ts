// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GroupHolesCard, ShapeTargetContext } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function groupWithHole(id: string, holeDiameter: number): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 10,
    color: "#3b82f6",
    rotation: 0,
    groupedShapes: [
      {
        id: `${id}-base`,
        kind: "box",
        name: "Base",
        x: 0,
        z: 0,
        elevation: 0,
        size: 40,
        width: 40,
        depth: 40,
        height: 10,
        color: "#3b82f6",
        rotation: 0,
      },
      {
        id: `${id}-hole`,
        kind: "cylinder",
        name: "Hole",
        hole: true,
        x: 0,
        z: 0,
        elevation: 0,
        size: holeDiameter,
        width: holeDiameter,
        depth: holeDiameter,
        height: 12,
        color: "#ef4444",
        rotation: 0,
      },
    ],
  };
}

describe("audit gp2-08a: GroupHolesCard does not commit pending edits across shape switches", () => {
  it("drops a queued hole-diameter step when selection switches to another group before blur", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const groupA = groupWithHole("group-a", 6);
    const groupB = groupWithHole("group-b", 12);
    const onChangeA = vi.fn();
    const onChangeB = vi.fn();
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: groupA.id },
          createElement(GroupHolesCard, {
            shape: groupA,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            disabled: false,
            onChange: onChangeA,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    // Step the focused field: RangeProperty calls onChange (which GroupHolesCard queues while held).
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(onChangeA).not.toHaveBeenCalled();

    // Switch selection to groupB without blurring first: child RangeProperty's targetId effect
    // releases its hold before parent GroupHolesCard's shape.id effect runs.
    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: groupB.id },
          createElement(GroupHolesCard, {
            shape: groupB,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            disabled: false,
            onChange: onChangeB,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    expect(onChangeA).not.toHaveBeenCalled();
    expect(onChangeB).not.toHaveBeenCalled();
    expect(onHold).toHaveBeenLastCalledWith(false);
  });

  it("still commits a queued hole-diameter step on blur for the same group", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const groupA = groupWithHole("group-a", 6);
    const onChangeA = vi.fn();

    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: groupA.id },
          createElement(GroupHolesCard, {
            shape: groupA,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            disabled: false,
            onChange: onChangeA,
          }),
        ),
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(onChangeA).not.toHaveBeenCalled();

    act(() => input.blur());
    expect(onChangeA).toHaveBeenCalledTimes(1);
    expect(onChangeA.mock.calls[0][0]).toEqual({ all: expect.any(Number) });
  });
});
