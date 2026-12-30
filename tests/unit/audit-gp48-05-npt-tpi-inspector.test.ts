// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import {
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSettings,
  threadSizeById,
  threadStandardSize,
  type ThreadShapeFields,
} from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeThreadShape(sizeId: string): WorkplaneShape {
  const spec = threadSizeById(sizeId)!;
  const fields: ThreadShapeFields = {
    threadRole: "rod",
    threadProfile: spec.profile,
    threadDiameter: spec.diameter,
    threadPitch: spec.pitch,
    threadTaper: spec.taper,
    ...(spec.depth !== undefined ? { threadDepth: spec.depth } : {}),
    ...(spec.flankAngle !== undefined ? { threadFlankAngle: spec.flankAngle } : {}),
  };
  const settings = threadSettings(fields);
  const fp = threadNaturalFootprint(settings);
  return {
    id: `thread-${sizeId}`,
    kind: "thread",
    name: sizeId,
    color: "#3b82f6",
    size: Math.max(fp.width, fp.depth),
    width: fp.width,
    depth: fp.depth,
    height: threadNaturalHeight(settings),
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    ...fields,
  };
}

function renderInspector(shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE, onUpdate = vi.fn()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace,
        onUpdate,
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
      }),
    );
  });
  return { container: host, onUpdate };
}

function findFieldById(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLLabelElement>(`label.range-property[data-property="${id}"]`);
  if (!row) throw new Error(`Field not found: ${id}`);
  const textInput = row.querySelector<HTMLInputElement>('input[type="text"]');
  if (!textInput) throw new Error(`Text input not found for: ${id}`);
  return textInput;
}

function commitText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    input.blur();
  });
}

describe("GP48-05 NPT 11.5 TPI display and input in ShapeInspector", () => {
  it("displays 11.5 (not 12) for 1\" to 2\" NPT threads across mm, cm and inch workspaces", () => {
    const workspaces: WorkplaneWorkspaceSettings[] = [
      DEFAULT_WORKPLANE_WORKSPACE,
      { ...DEFAULT_WORKPLANE_WORKSPACE, scale: "1:10 (centimeters)" },
      { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal", accuracy: 2 },
    ];
    for (const id of ['1" NPT', '1 1/4" NPT', '1 1/2" NPT', '2" NPT']) {
      for (const ws of workspaces) {
        const { container } = renderInspector(makeThreadShape(id), ws);
        const input = findFieldById(container, "threadsPerInch");
        expect(input.value, `${id} in ${ws.scale}`).toBe("11.5");
        act(() => root?.unmount());
        host?.remove();
        root = null;
        host = null;
      }
    }
  });

  it("keeps 11.5 TPI when typed into Threads per inch, while integer TPIs stay whole numbers", () => {
    const npt = makeThreadShape('1" NPT');
    // Start slightly off 11.5 (12 TPI) and type 11.5 back in.
    const modified = { ...npt, threadPitch: 25.4 / 12 };
    const { container, onUpdate } = renderInspector(modified);
    const input = findFieldById(container, "threadsPerInch");
    expect(input.value).toBe("12");

    commitText(input, "11.5");
    expect(onUpdate).toHaveBeenCalled();
    const patch = onUpdate.mock.calls.at(-1)?.[0] as Partial<WorkplaneShape>;
    expect(patch.threadPitch).toBeCloseTo(25.4 / 11.5, 9);
    expect(threadStandardSize({ diameter: npt.threadDiameter!, pitch: patch.threadPitch!, taper: true })?.id).toBe('1" NPT');

    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;

    // Integer TPI (1/4"-20 UNC) still shows "20" without decimals.
    const unc = makeThreadShape('1/4"-20 UNC');
    const uncView = renderInspector(unc);
    expect(findFieldById(uncView.container, "threadsPerInch").value).toBe("20");
  });
});
