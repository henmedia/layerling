// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, lazy, Suspense, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeModeErrorBoundary } from "@/components/SafeModeErrorBoundary";
import { reloadableComponent } from "@/lib/lazyPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Props = { name: string };
const Editor: ComponentType<Props> = ({ name }) => createElement("p", { id: "editor" }, name);

/** The editor's chunk: the first `failures` requests are lost. */
function editorWith(failures: number) {
  const load = vi.fn(async () => {
    if (load.mock.calls.length <= failures) throw Object.assign(new Error("Loading chunk 1 failed."), { name: "ChunkLoadError" });
    return Editor;
  });
  // As next/dynamic: React.lazy, which keeps a failed load, under a Suspense of its own.
  const component = reloadableComponent<Props>(load, (ask) => {
    const Lazy = lazy(async () => ({ default: await ask() })) as unknown as ComponentType<Props>;
    return (props) => createElement(Suspense, { fallback: null }, createElement(Lazy, props));
  });
  return { load, component };
}

describe("GP33-40: a program file lost once does not keep the designs shut", () => {
  let root: Root | null = null;
  let host: HTMLElement;
  afterEach(() => {
    act(() => root?.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  /** Opens designs as the start page does: a new key each. */
  function page(component: ComponentType<Props>) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    return (name: string) => act(async () => {
      const editor = createElement(component, { name });
      root!.render(createElement(SafeModeErrorBoundary, { key: name, projectId: null, onGoToDashboard: () => {}, onNewEmptyProject: () => {}, children: editor }));
      await new Promise((done) => setTimeout(done, 20));
    });
  }

  it("asks again at once when the first request is lost", async () => {
    const { load, component } = editorWith(1);
    await page(component)("one");
    expect(host.querySelector("#editor")?.textContent).toBe("one");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("asks anew for the next design after the error page", async () => {
    const { load, component } = editorWith(2);
    const open = page(component);
    await open("one");
    expect(document.querySelector(".safe-mode-screen")).not.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
    await open("two");
    expect(document.querySelector(".safe-mode-screen")).toBeNull();
    expect(host.querySelector("#editor")?.textContent).toBe("two");
    // Loaded, it is not asked for again.
    await open("three");
    expect(host.querySelector("#editor")?.textContent).toBe("three");
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("is how the start page loads the editor", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).toMatch(/const LayerlingEditor = reloadableComponent</);
  });
});
