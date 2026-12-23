// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { edgePath, snapToEdge } from "@/lib/pictureEdgePath";
import { preparePicture, type PreparedPicture } from "@/lib/pictureTrace";
import { profileEditor, sectionEditor, type VaseEdgeLasso } from "@/lib/vase/vase-editors.mjs";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

let madeUrls: string[] = [];
let releasedUrls: string[] = [];
let loadingImages: Array<{ onload: (() => void) | null; onerror: (() => void) | null }> = [];
let nextRafId = 1;
let rafQueue = new Map<number, FrameRequestCallback>();

function makePhotoImageData(width = 40, height = 60) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inside = x >= 10 && x < 30 && y >= 10 && y < 50;
      const idx = (y * width + x) * 4;
      data[idx] = inside ? 40 : 235;
      data[idx + 1] = inside ? 70 : 230;
      data[idx + 2] = inside ? 120 : 220;
      data[idx + 3] = 255;
    }
  }
  return { width, height, data };
}

beforeEach(() => {
  madeUrls = [];
  releasedUrls = [];
  loadingImages = [];
  nextRafId = 1;
  rafQueue = new Map();
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    const url = `blob:gp33-photo-${madeUrls.length + 1}`;
    madeUrls.push(url);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url: string) => { releasedUrls.push(url); });
  vi.stubGlobal("Image", class {
    naturalWidth = 40;
    naturalHeight = 60;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) { loadingImages.push(this); }
  });
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    rafQueue.delete(id);
  });
  const pixels = makePhotoImageData(40, 60);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: () => {},
    getImageData: () => pixels,
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function pointer(type: string, target: Element, x: number, y: number, pointerId = 1) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: pointerId });
  target.dispatchEvent(event);
}

describe("Audit gp33-12: vase-editors.mjs lifecycle, async imports, photo race, and pinch zoom", () => {
  it("dispose() cancels a pending lasso.frame RAF so it never runs preparePicture(null) after nulling photoPixels", () => {
    let value = normalizeVaseSettings({});
    const prepareSpy = vi.fn((pixels: { width: number; height: number; data: Uint8ClampedArray }) => preparePicture(pixels));
    const edgeLasso: VaseEdgeLasso = {
      prepare: prepareSpy,
      snap: (photo, [x, y]) => {
        const s = snapToEdge(photo as PreparedPicture, { x, y });
        return [s.x, s.y];
      },
      path: (photo, [fx, fy], [tx, ty]) => edgePath(photo as PreparedPicture, { x: fx, y: fy }, { x: tx, y: ty }).map((p): [number, number] => [p.x, p.y]),
    };

    const board = profileEditor({
      get: () => value,
      set: (patch) => { value = { ...value, ...patch }; },
      tr: (key) => key,
      edgeLasso,
    });
    document.body.append(board.el);
    board.fit();

    // Load photo so photoPixels is populated.
    const photoInput = board.el.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]')!;
    Object.defineProperty(photoInput, "files", { value: [new File(["img"], "vase.jpg", { type: "image/jpeg" })], configurable: true });
    photoInput.dispatchEvent(new Event("change"));
    loadingImages.shift()!.onload?.();

    // Start Trace and activate magnetic lasso.
    const btn = (label: string) => [...board.el.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === label)!;
    btn("vaseDraw.trace").click();
    btn("vaseDraw.traceLasso").click();

    // Click inside the photo to lay the first lasso anchor (photo lies roughly x in [-40, 40], y in [0, 180]).
    const svg = board.el.querySelector("svg")!;
    pointer("pointerdown", svg, 0, -90);
    pointer("pointerup", svg, 0, -90);
    expect(prepareSpy).toHaveBeenCalledTimes(1);

    // Hover over the board -> schedules lasso.frame RAF.
    pointer("pointermove", svg, 5, -100);
    expect(rafQueue.size).toBeGreaterThan(0);

    // Dispose BEFORE the scheduled RAF runs!
    board.dispose();

    // Flushing queued RAFs must NOT throw TypeError at rasterTrace.ts:59 (preparePicture(null)).
    expect(() => {
      for (const cb of [...rafQueue.values()]) cb(16);
    }).not.toThrow();
    expect(prepareSpy).toHaveBeenCalledTimes(1);
  });

  it("ignores async importSvg completion after dispose()", async () => {
    let value = normalizeVaseSettings({});
    const setSpy = vi.fn((patch: Record<string, unknown>) => { value = { ...value, ...patch }; });
    const notifySpy = vi.fn();
    const board = sectionEditor({ get: () => value, set: setSpy, notify: notifySpy, tr: (key) => key });
    document.body.append(board.el);
    board.fit();

    let resolveText!: (text: string) => void;
    const svgFile = new File(["<svg/>"], "star.svg", { type: "image/svg+xml" });
    svgFile.text = () => new Promise<string>((resolve) => { resolveText = resolve; });

    const input = board.el.querySelector<HTMLInputElement>('input[type="file"][accept=".svg,image/svg+xml"]')!;
    Object.defineProperty(input, "files", { value: [svgFile], configurable: true });
    input.dispatchEvent(new Event("change"));

    board.dispose();
    resolveText('<svg xmlns="http://www.w3.org/2000/svg" width="80mm" height="80mm" viewBox="0 0 80 80"><circle cx="40" cy="40" r="35"/></svg>');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(setSpy).not.toHaveBeenCalled();
    expect(notifySpy).not.toHaveBeenCalled();
  });

  it("ignores async importMesh completion after dispose() during readMesh", async () => {
    let value = normalizeVaseSettings({});
    const setSpy = vi.fn((patch: Record<string, unknown>) => { value = { ...value, ...patch }; });
    const notifySpy = vi.fn();
    let resolveMesh!: (soup: number[]) => void;
    const readMesh = vi.fn(() => new Promise<number[]>((resolve) => { resolveMesh = resolve; }));

    const board = profileEditor({ get: () => value, set: setSpy, notify: notifySpy, tr: (key) => key, readMesh });
    document.body.append(board.el);
    board.fit();

    const meshFile = new File([new Uint8Array([1, 2, 3])], "vase.stl");
    meshFile.arrayBuffer = () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer);

    const input = board.el.querySelector<HTMLInputElement>('input[type="file"][accept=".stl,.3mf,.obj"]')!;
    Object.defineProperty(input, "files", { value: [meshFile], configurable: true });
    input.dispatchEvent(new Event("change"));

    await vi.waitFor(() => expect(readMesh).toHaveBeenCalledTimes(1));
    board.dispose();

    // Resolve with a valid cylinder soup: disposed board must NOT call set() or notify()!
    const soup: number[] = [];
    const n = 24;
    for (let k = 0; k < n; k += 1) {
      const a = (2 * Math.PI * k) / n;
      const b = (2 * Math.PI * (k + 1)) / n;
      const [ax, ay, bx, by] = [30 * Math.cos(a), 30 * Math.sin(a), 30 * Math.cos(b), 30 * Math.sin(b)];
      soup.push(ax, ay, 0, bx, by, 0, bx, by, 100, ax, ay, 0, bx, by, 100, ax, ay, 100);
    }
    resolveMesh(soup);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(setSpy).not.toHaveBeenCalled();
    expect(notifySpy).not.toHaveBeenCalled();
  });

  it("ignores a slower earlier photo finishing load after a newer photo or Photo off", () => {
    let value = normalizeVaseSettings({});
    const board = profileEditor({ get: () => value, set: (patch) => { value = { ...value, ...patch }; }, tr: (key) => key });
    document.body.append(board.el);
    board.fit();

    const pick = () => {
      const input = board.el.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]')!;
      Object.defineProperty(input, "files", { value: [new File(["img"], "p.jpg", { type: "image/jpeg" })], configurable: true });
      input.dispatchEvent(new Event("change"));
      return loadingImages.pop()!;
    };
    const shownHref = () => board.el.querySelector("svg image")?.getAttribute("href") ?? null;

    const first = pick();
    const second = pick();
    // Second photo finishes first:
    second.onload?.();
    expect(shownHref()).toBe("blob:gp33-photo-2");

    // Stale first photo finishes later: must NOT overwrite photo-2 or revoke photo-2!
    first.onload?.();
    expect(shownHref()).toBe("blob:gp33-photo-2");
    expect(releasedUrls).toEqual(["blob:gp33-photo-1"]);

    // Third photo picked, then Photo off clicked before it loads: late load must revoke and stay hidden.
    const third = pick();
    const offBtn = [...board.el.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "vaseDraw.photoOff")!;
    offBtn.click();
    expect(shownHref()).toBeNull();
    third.onload?.();
    expect(shownHref()).toBeNull();
    expect(releasedUrls).toEqual(["blob:gp33-photo-1", "blob:gp33-photo-2", "blob:gp33-photo-3"]);

    board.dispose();
    expect(releasedUrls).toEqual(["blob:gp33-photo-1", "blob:gp33-photo-2", "blob:gp33-photo-3"]);
  });

  it("starts two-finger pinch zoom when a second pointer touches the SVG during a pan", () => {
    let value = normalizeVaseSettings({});
    const board = profileEditor({ get: () => value, set: (patch) => { value = { ...value, ...patch }; }, tr: (key) => key });
    document.body.append(board.el);
    board.fit();
    const svg = board.el.querySelector("svg")!;
    const widthBefore = Number(svg.getAttribute("viewBox")!.split(" ")[2]);

    // First finger down, then second finger down, then move second finger further away (pinch out -> zoom in).
    pointer("pointerdown", svg, 100, 100, 1);
    pointer("pointerdown", svg, 140, 100, 2);
    pointer("pointermove", svg, 220, 100, 2);

    const widthAfter = Number(svg.getAttribute("viewBox")!.split(" ")[2]);
    expect(widthAfter).toBeLessThan(widthBefore * 0.8);
    board.dispose();
  });
});
