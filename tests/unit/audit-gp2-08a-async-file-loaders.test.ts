// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const { iconSourceMock, textLogoFromSvgMock } = vi.hoisted(() => ({
  iconSourceMock: vi.fn(),
  textLogoFromSvgMock: vi.fn(),
}));

vi.mock("@/lib/pictureIcon", async () => {
  const actual = await vi.importActual<typeof import("@/lib/pictureIcon")>("@/lib/pictureIcon");
  return { ...actual, iconSourceFromFile: iconSourceMock };
});

vi.mock("@/lib/editorTextTags", async () => {
  const actual = await vi.importActual<typeof import("@/lib/editorTextTags")>("@/lib/editorTextTags");
  return { ...actual, textLogoFromSvg: textLogoFromSvgMock };
});

import { NameTagLogoFields, SurfaceTextureCard, VasePatternCard } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { rememberSurfaceTexture } from "@/lib/surfaceTextureMemory";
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
  iconSourceMock.mockReset();
  textLogoFromSvgMock.mockReset();
  vi.restoreAllMocks();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function makeShape(id: string, extra?: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id,
    kind: "vase",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 80,
    width: 80,
    depth: 80,
    height: 120,
    color: "#3b82f6",
    rotation: 0,
    ...extra,
  };
}

function stubImageDecode(decodes: Array<Promise<void>>) {
  const origImage = globalThis.Image;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let callIndex = 0;
  URL.createObjectURL = vi.fn(() => `blob:test-${callIndex}`);
  URL.revokeObjectURL = vi.fn();
  const fakeContext = {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "high",
    drawImage: vi.fn(),
    getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4).fill(128),
    })),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeContext as unknown as CanvasRenderingContext2D);
  globalThis.Image = class FakeImage {
    src = "";
    naturalWidth = 4;
    naturalHeight = 4;
    decode() {
      return decodes[callIndex++] ?? Promise.resolve();
    }
  } as unknown as typeof Image;
  return () => {
    globalThis.Image = origImage;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  };
}

describe("audit gp2-08a: async file loaders ignore stale and post-unmount results", () => {
  it("NameTagLogoFields ignores a logo load that finishes after unmount", async () => {
    const pending = deferred<{ name: string; svg: string; picture?: boolean }>();
    iconSourceMock.mockReturnValue(pending.promise);
    textLogoFromSvgMock.mockResolvedValue({ name: "a.svg", svg: "<svg/>", place: "left", size: 10 });

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChange = vi.fn();

    act(() => {
      root!.render(
        createElement(NameTagLogoFields, {
          logo: undefined,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          onChange,
        }),
      );
    });

    act(() => host!.querySelector<HTMLButtonElement>(".name-tag-logo-header")!.click());
    const input = host.querySelector<HTMLInputElement>('[data-testid="name-tag-logo-file"]')!;
    chooseFile(input, new File(["<svg/>"], "a.svg", { type: "image/svg+xml" }));
    expect(iconSourceMock).toHaveBeenCalledTimes(1);

    act(() => root!.unmount());
    root = null;

    await act(async () => {
      pending.resolve({ name: "a.svg", svg: "<svg/>" });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it("VasePatternCard drops an older picture load when switching to another vase", async () => {
    const first = deferred<void>();
    const restore = stubImageDecode([first.promise]);
    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      const onUpdateA = vi.fn();
      const onUpdateB = vi.fn();

      const vaseA = makeShape("vase-a", { vase: { effect: "bild" } as WorkplaneShape["vase"] });
      const vaseB = makeShape("vase-b", { vase: { effect: "bild" } as WorkplaneShape["vase"] });

      act(() => {
        root!.render(
          createElement(VasePatternCard, {
            shape: vaseA,
            rows: [],
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            open: true,
            onOpenChange: vi.fn(),
            onUpdate: onUpdateA,
            onInteractionActiveChange: vi.fn(),
          }),
        );
      });

      const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
      chooseFile(input, new File(["x"], "a.png", { type: "image/png" }));

      // Switch to vaseB before vaseA's image finishes decoding.
      act(() => {
        root!.render(
          createElement(VasePatternCard, {
            shape: vaseB,
            rows: [],
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            open: true,
            onOpenChange: vi.fn(),
            onUpdate: onUpdateB,
            onInteractionActiveChange: vi.fn(),
          }),
        );
      });

      await act(async () => {
        first.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(onUpdateA).not.toHaveBeenCalled();
      expect(onUpdateB).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it("SurfaceTextureCard ignores a stale image error after a newer image load succeeds", async () => {
    const first = deferred<void>();
    const second = deferred<void>();
    const restore = stubImageDecode([first.promise, second.promise]);
    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "image", image: "own" }));
      const shape = makeShape("box-1", { kind: "box" });

      act(() => {
        root!.render(
          createElement(SurfaceTextureCard, {
            shape,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            disabled: false,
            open: true,
            onApply: vi.fn(),
          }),
        );
      });

      const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
      chooseFile(input, new File(["1"], "first.png", { type: "image/png" }));
      chooseFile(input, new File(["2"], "second.png", { type: "image/png" }));

      await act(async () => {
        second.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      // Older load fails later: must not display its error over the newer successful load.
      await act(async () => {
        first.reject(new Error("stale failure"));
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(host.textContent).not.toContain("stale failure");
    } finally {
      restore();
    }
  });
});
