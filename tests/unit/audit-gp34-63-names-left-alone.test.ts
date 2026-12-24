// @vitest-environment jsdom
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DesignDetailsDialog } from "@/components/DesignDetailsDialog";
import { ProjectNameField } from "@/components/workplane/ProjectNameField";

/*
 * A design can have a longer name than can be typed: the name of an imported file, or of a design on the server (115
 * characters). Writing its description, or only clicking into its name, cut it to 80, and its file on the server with it.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LONG = `Bracket for the ${"very ".repeat(16)}long shelf`;
let root: Root | null = null;
let host: HTMLElement;

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
});

function show(element: ReactElement) {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(element));
  return host.querySelector("input")!;
}

function type(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("saves a new description without cutting a long name, and a name that was changed", () => {
  expect(LONG.length).toBeGreaterThan(80);
  const onSave = vi.fn();
  const input = show(createElement(DesignDetailsDialog, { name: LONG, nameLimit: 80, description: "", onSave, onClose: () => {} }));
  const save = () => act(() => host.querySelector<HTMLButtonElement>(".dashboard-confirm-save")!.click());
  type(host.querySelector("textarea")!, "PETG");
  save();
  // The page takes no empty name: the design keeps the one it has.
  expect(onSave.mock.calls).toEqual([["", "PETG"]]);
  type(input, "Shelf bracket");
  save();
  expect(onSave.mock.calls[1]).toEqual(["Shelf bracket", "PETG"]);
});

it("does not rename a design whose name was only clicked into", () => {
  const onProjectNameChange = vi.fn();
  const input = show(createElement(ProjectNameField, { projectName: LONG, onProjectNameChange }));
  act(() => input.focus());
  act(() => input.blur());
  expect(onProjectNameChange).not.toHaveBeenCalled();
  expect(input.value).toBe(LONG);
  act(() => input.focus());
  type(input, "Shelf bracket ");
  act(() => input.blur());
  expect(onProjectNameChange.mock.calls).toEqual([["Shelf bracket"]]);
});
