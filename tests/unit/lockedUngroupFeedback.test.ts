// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette, type PaletteCommand } from "@/components/workplane/CommandPalette";
import { ShapeContextMenu, type ShapeContextMenuItem } from "@/components/workplane/ShapeContextMenu";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { MESSAGES_EN } from "@/lib/messages.en";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.scrollTo = () => undefined;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("locked ungroup feedback (Discussion #2464)", () => {
  it("CommandPalette shows a disabled command's lock reason as tooltip and in the footer when tried", () => {
    const lockReason = MESSAGES_EN["editor.needs.locked"];
    const commands: PaletteCommand[] = [
      { id: "ungroup", label: "Ungroup", group: "Combine", enabled: false, reason: lockReason, run: vi.fn() },
      { id: "other", label: "Other", group: "Combine", enabled: false, run: vi.fn() },
    ];
    act(() => root.render(createElement(CommandPalette, { commands, onClose: vi.fn() })));

    const items = document.querySelectorAll<HTMLLIElement>(".command-palette-item");
    expect(items).toHaveLength(2);
    expect(items[0].getAttribute("title")).toBe(lockReason);
    expect(items[1].getAttribute("title")).toBeNull();

    act(() => {
      items[0].click();
    });
    expect(document.querySelector(".command-palette-blocked")?.textContent).toBe(lockReason);

    act(() => {
      items[1].click();
    });
    expect(document.querySelector(".command-palette-blocked")?.textContent).toBe(MESSAGES_EN["palette.disabled"]);
  });

  it("ShapeContextMenu keeps a disabled locked Ungroup visible with tooltip and fires onSelect on click", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const lockReason = MESSAGES_EN["editor.needs.locked"];
    const items: ShapeContextMenuItem[] = [
      { key: "ungroup", label: "Ungroup", shortcut: "Ctrl+Shift+G", disabled: true, title: lockReason, onSelect },
    ];
    act(() => root.render(createElement(ShapeContextMenu, { x: 10, y: 10, label: "Menu", items, onClose })));

    const button = host.querySelector<HTMLButtonElement>(".shape-context-menu button")!;
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.disabled).toBe(false);
    expect(button.classList.contains("disabled")).toBe(true);
    expect(button.getAttribute("title")).toBe(lockReason);

    act(() => {
      button.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  function makeBox(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id,
      kind: "box",
      name: id,
      color: "#3b82f6",
      width: 20,
      depth: 20,
      height: 20,
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      ...overrides,
    };
  }

  function renderInspector(shape: WorkplaneShape, handlers: { onOpenGroup: () => void; onSeparateParts: () => void }) {
    act(() =>
      root.render(
        createElement(ShapeInspector, {
          shape,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: vi.fn(),
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
          onOpenGroup: handlers.onOpenGroup,
          canSeparateParts: true,
          onSeparateParts: handlers.onSeparateParts,
        }),
      ),
    );
    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>("button.inspector-action-button"));
    const editButton = buttons.find((b) =>
      b.textContent?.includes(MESSAGES_EN["group.editBundle"]) || b.textContent?.includes(MESSAGES_EN["group.edit"]),
    )!;
    const separateButton = buttons.find((b) => b.textContent?.includes(MESSAGES_EN["inspector.separateParts"]))!;
    return { editButton, separateButton };
  }

  it("ShapeInspector leaves Edit bundle and Separate Parts enabled on an unlocked bundle with a shape-locked child", () => {
    const onOpenGroup = vi.fn();
    const onSeparateParts = vi.fn();
    const bundle = makeBox("bundle-1", {
      groupOperation: "bundle",
      groupedShapes: [makeBox("child-locked", { shapeLocked: true }), makeBox("child-free")],
    });

    const { editButton, separateButton } = renderInspector(bundle, { onOpenGroup, onSeparateParts });

    expect(editButton.getAttribute("aria-disabled")).toBeNull();
    expect(editButton.getAttribute("title")).toBeNull();
    expect(separateButton.getAttribute("aria-disabled")).toBeNull();
    expect(separateButton.getAttribute("title")).toBeNull();

    act(() => {
      editButton.click();
      separateButton.click();
    });
    expect(onOpenGroup).toHaveBeenCalledTimes(1);
    expect(onSeparateParts).toHaveBeenCalledTimes(1);
  });

  it("ShapeInspector on an unlocked union group with a shape-locked child allows Edit group and still forwards Separate Parts clicks", () => {
    const onOpenGroup = vi.fn();
    const onSeparateParts = vi.fn();
    const unionGroup = makeBox("group-1", {
      groupOperation: "union",
      groupedShapes: [makeBox("child-locked", { shapeLocked: true }), makeBox("child-free")],
    });

    const { editButton, separateButton } = renderInspector(unionGroup, { onOpenGroup, onSeparateParts });

    expect(editButton.getAttribute("aria-disabled")).toBeNull();
    expect(editButton.getAttribute("title")).toBeNull();
    expect(separateButton.getAttribute("aria-disabled")).toBe("true");
    expect(separateButton.getAttribute("title")).toBe(
      MESSAGES_EN["status.shapeLockRefusedInner"].replace("{name}", "child-locked"),
    );

    act(() => {
      editButton.click();
      separateButton.click();
    });
    expect(onOpenGroup).toHaveBeenCalledTimes(1);
    expect(onSeparateParts).toHaveBeenCalledTimes(1);
  });

  it("ShapeInspector marks Edit bundle and Separate Parts aria-disabled on a directly locked or shape-locked bundle and forwards clicks", () => {
    for (const [overrides, expectedTitle] of [
      [{ locked: true }, MESSAGES_EN["editor.needs.locked"]],
      [{ shapeLocked: true }, MESSAGES_EN["status.shapeLockRefused"]],
    ] as const) {
      const onOpenGroup = vi.fn();
      const onSeparateParts = vi.fn();
      const bundle = makeBox("bundle-held", {
        groupOperation: "bundle",
        groupedShapes: [makeBox("c1"), makeBox("c2")],
        ...overrides,
      });

      const { editButton, separateButton } = renderInspector(bundle, { onOpenGroup, onSeparateParts });

      expect(editButton.getAttribute("aria-disabled")).toBe("true");
      expect(editButton.getAttribute("title")).toBe(expectedTitle);
      expect(separateButton.getAttribute("aria-disabled")).toBe("true");
      expect(separateButton.getAttribute("title")).toBe(expectedTitle);

      act(() => {
        editButton.click();
        separateButton.click();
      });
      expect(onOpenGroup).toHaveBeenCalledTimes(1);
      expect(onSeparateParts).toHaveBeenCalledTimes(1);
    }
  });

  it("ShapeInspector lights up the shield for an inner shape-locked part and unlocks it on click (#2517)", () => {
    const onUpdate = vi.fn();
    const unionGroup = makeBox("group-1", {
      groupOperation: "union",
      groupedShapes: [makeBox("child-locked", { shapeLocked: true }), makeBox("child-free")],
    });

    act(() =>
      root.render(
        createElement(ShapeInspector, {
          shape: unionGroup,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }),
      ),
    );

    const shield = host.querySelector<HTMLButtonElement>('[data-testid="inspector-shape-lock"]')!;
    expect(shield).not.toBeNull();
    expect(shield.classList.contains("active")).toBe(true);
    expect(shield.getAttribute("aria-label")).toBe(MESSAGES_EN["contextMenu.unlockShape"]);

    act(() => shield.click());
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0]).toEqual({ shapeLocked: false });
  });
});
