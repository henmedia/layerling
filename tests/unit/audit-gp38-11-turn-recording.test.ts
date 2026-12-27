// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GifWriter, gifPaletteOf } from "@/lib/gifWriter";
import { recordTurn, TURN_GIF, TURN_VIDEO, TurnCancelledError, turnAngles, turnPictureSize, type TurnPictures } from "@/lib/turnRecording";
import type { TurnSaving } from "@/lib/useTurnRecording";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function readGif(bytes: Uint8Array) {
  const short = (at: number) => bytes[at] | (bytes[at + 1] << 8);
  expect(String.fromCharCode(...bytes.slice(0, 6))).toBe("GIF89a");
  const width = short(6);
  const height = short(8);
  const colors = bytes.slice(13, 13 + 768);
  let at = 13 + 768;
  let loops: number | null = null;
  const delays: number[] = [];
  const frames: Uint8Array[] = [];
  const blocks = () => {
    const parts: number[] = [];
    while (bytes[at]) {
      for (let index = 1; index <= bytes[at]; index += 1) parts.push(bytes[at + index]);
      at += bytes[at] + 1;
    }
    at += 1;
    return parts;
  };
  while (bytes[at] !== 0x3b) {
    if (bytes[at] === 0x21) {
      const label = bytes[at + 1];
      at += 2;
      const data = blocks();
      if (label === 0xf9) delays.push(data[1] | (data[2] << 8));
      if (label === 0xff) loops = data[12] | (data[13] << 8);
      continue;
    }
    expect(bytes[at]).toBe(0x2c);
    at += 10;
    const minimum = bytes[at];
    at += 1;
    const data = blocks();
    const clear = 1 << minimum;
    let table: number[][] = [];
    let size = minimum + 1;
    const reset = () => {
      table = Array.from({ length: clear + 2 }, (_, code) => (code < clear ? [code] : []));
      size = minimum + 1;
    };
    reset();
    const pixels: number[] = [];
    let previous: number[] | null = null;
    let bit = 0;
    let ended = false;
    while (!ended) {
      let code = 0;
      for (let index = 0; index < size; index += 1, bit += 1) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << index;
      if (bit > data.length * 8) throw new Error("truncated LZW");
      if (code === clear) {
        reset();
        previous = null;
      } else if (code === clear + 1) ended = true;
      else {
        const entry: number[] = table[code] ?? [...previous!, previous![0]];
        for (const pixel of entry) pixels.push(pixel);
        if (previous && table.length < 4096) table.push([...previous, entry[0]]);
        if (table.length === 1 << size && size < 12) size += 1;
        previous = entry;
      }
    }
    frames.push(Uint8Array.from(pixels));
  }
  return { width, height, colors, loops, delays, frames };
}

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const videoMock = vi.hoisted(() => ({
  canEncodeDelay: false,
  addDelay: false,
  onCanEncode: null as null | (() => void),
  onAdd: null as null | ((index: number) => void),
  started: 0,
  added: 0,
  finalized: 0,
  canceled: 0,
}));

vi.mock("mediabunny", () => ({
  canEncodeVideo: async () => {
    if (videoMock.canEncodeDelay) await Promise.resolve();
    videoMock.onCanEncode?.();
    return true;
  },
  BufferTarget: class { buffer = new ArrayBuffer(16); },
  CanvasSource: class {
    add = async () => {
      const index = videoMock.added;
      videoMock.added += 1;
      if (videoMock.addDelay) await Promise.resolve();
      videoMock.onAdd?.(index);
    };
  },
  Mp4OutputFormat: class {},
  WebMOutputFormat: class {},
  Output: class {
    addVideoTrack() {}
    start = async () => { videoMock.started += 1; };
    finalize = async () => { videoMock.finalized += 1; };
    cancel = async () => { videoMock.canceled += 1; };
  },
}));

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  delete (window as { layerlingTurnPictures?: unknown }).layerlingTurnPictures;
  videoMock.canEncodeDelay = false;
  videoMock.addDelay = false;
  videoMock.onCanEncode = null;
  videoMock.onAdd = null;
  videoMock.started = 0;
  videoMock.added = 0;
  videoMock.finalized = 0;
  videoMock.canceled = 0;
  vi.restoreAllMocks();
});

describe("Audit gp38-11: turntable video & animated GIF export", () => {
  it("quantizes seeded random frames within maxColors and decodes every pixel identically to palette lookup", () => {
    const rand = seeded(303101);
    for (let trial = 0; trial < 12; trial += 1) {
      const width = 4 + Math.floor(rand() * 48);
      const height = 4 + Math.floor(rand() * 36);
      const frameCount = 1 + Math.floor(rand() * 4);
      const maxColors = [1, 4, 32, 256][trial % 4];
      const frames: Uint8ClampedArray[] = [];
      for (let f = 0; f < frameCount; f += 1) {
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let at = 0; at < rgba.length; at += 4) {
          rgba[at] = Math.floor(rand() * 256);
          rgba[at + 1] = Math.floor(rand() * 256);
          rgba[at + 2] = Math.floor(rand() * 256);
          rgba[at + 3] = 255;
        }
        frames.push(rgba);
      }
      const palette = gifPaletteOf(frames, maxColors);
      expect(palette.size).toBeGreaterThanOrEqual(1);
      expect(palette.size).toBeLessThanOrEqual(maxColors);
      const writer = new GifWriter(width, height, palette, TURN_GIF.delay);
      for (const frame of frames) writer.add(frame);
      const gif = readGif(writer.finish());
      expect(gif.width).toBe(width);
      expect(gif.height).toBe(height);
      expect(gif.loops).toBe(0);
      expect(gif.delays).toEqual(Array(frameCount).fill(TURN_GIF.delay));
      expect(gif.frames).toHaveLength(frameCount);
      for (let f = 0; f < frameCount; f += 1) {
        expect(gif.frames[f].length).toBe(width * height);
        for (let p = 0; p < width * height; p += 1) {
          expect(gif.frames[f][p]).toBe(palette.indexOf(frames[f][p * 4], frames[f][p * 4 + 1], frames[f][p * 4 + 2]));
        }
      }
    }
  });

  it("keeps H.264 dimensions even, within side cap, and produces turnAngles without duplicate 0/360", () => {
    const rand = seeded(303102);
    for (let i = 0; i < 200; i += 1) {
      const vw = 2 + Math.floor(rand() * 3840);
      const vh = 2 + Math.floor(rand() * 2160);
      for (const side of [TURN_GIF.side, 960, 1280, TURN_VIDEO.side]) {
        const size = turnPictureSize(vw, vh, side);
        expect(size.width % 2).toBe(0);
        expect(size.height % 2).toBe(0);
        expect(size.width).toBeGreaterThanOrEqual(2);
        expect(size.height).toBeGreaterThanOrEqual(2);
        expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(side);
        expect(size.width * size.height).toBeLessThanOrEqual(1920 * 1080 * 1.002);
      }
    }
    const videoAngles = turnAngles(TURN_VIDEO.seconds * TURN_VIDEO.rate);
    expect(videoAngles).toHaveLength(360);
    expect(videoAngles[0]).toBe(0);
    expect(Object.is(videoAngles[0], -0)).toBe(false);
    expect(videoAngles[videoAngles.length - 1]).toBe(-359);
    expect(new Set(videoAngles).size).toBe(360);
  });

  it("finishes in a hidden tab without setTimeout and outputs turnAngles().length frames", async () => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    try {
      const timerSpy = vi.spyOn(globalThis, "setTimeout");
      const drawnVideo: number[] = [];
      let closed = 0;
      const made = await recordTurn("video", {
        open: (side): TurnPictures => ({
          width: side,
          height: 1080,
          canvas: null as unknown as HTMLCanvasElement,
          draw: (deg) => {
            drawnVideo.push(deg);
            return {} as ImageData;
          },
          close: () => { closed += 1; },
        }),
        signal: new AbortController().signal,
        onProgress: () => undefined,
      });
      expect(timerSpy).not.toHaveBeenCalled();
      expect(drawnVideo).toEqual(turnAngles(TURN_VIDEO.seconds * TURN_VIDEO.rate));
      expect(closed).toBe(1);
      expect(made.extension).toBe("mp4");
    } finally {
      delete (document as { visibilityState?: unknown }).visibilityState;
      delete (document as { hidden?: unknown }).hidden;
    }
  });

  it("cancelling video at last frame, during source.add, or during canEncodeVideo cancels Output and never finalizes or writes", async () => {
    // 1. Cancel right after the last frame via onProgress(1): must call cancel(), never finalize().
    const abortLast = new AbortController();
    let closedLast = 0;
    const progressValues: number[] = [];
    const lastRun = recordTurn("video", {
      open: (side): TurnPictures => ({
        width: side,
        height: 1080,
        canvas: null as unknown as HTMLCanvasElement,
        draw: () => ({} as ImageData),
        close: () => { closedLast += 1; },
      }),
      signal: abortLast.signal,
      onProgress: (share) => {
        progressValues.push(share);
        if (share === 1) abortLast.abort();
      },
    });
    await expect(lastRun).rejects.toBeInstanceOf(TurnCancelledError);
    expect(closedLast).toBe(1);
    expect(videoMock.finalized).toBe(0);
    expect(videoMock.canceled).toBe(1);
    expect(progressValues).toHaveLength(TURN_VIDEO.seconds * TURN_VIDEO.rate);

    // 2. Cancel while source.add is awaiting on seeded frames: stops before onProgress and cancels Output.
    const rand = seeded(44);
    for (const targetFrame of [0, 1 + Math.floor(rand() * 358), 359]) {
      videoMock.started = 0;
      videoMock.added = 0;
      videoMock.finalized = 0;
      videoMock.canceled = 0;
      videoMock.addDelay = true;
      const abort = new AbortController();
      videoMock.onAdd = (index) => { if (index === targetFrame) abort.abort(); };
      let closed = 0;
      let progressCalls = 0;
      const run = recordTurn("video", {
        open: (side): TurnPictures => ({
          width: side,
          height: 1080,
          canvas: null as unknown as HTMLCanvasElement,
          draw: () => ({} as ImageData),
          close: () => { closed += 1; },
        }),
        signal: abort.signal,
        onProgress: () => { progressCalls += 1; },
      });
      await expect(run).rejects.toBeInstanceOf(TurnCancelledError);
      expect(closed).toBe(1);
      expect(videoMock.finalized).toBe(0);
      expect(videoMock.canceled).toBe(1);
      expect(progressCalls).toBe(targetFrame);
    }

    // 3. Cancel while canEncodeVideo is awaiting: does not start Output.
    videoMock.started = 0;
    videoMock.finalized = 0;
    videoMock.canceled = 0;
    videoMock.addDelay = false;
    videoMock.onAdd = null;
    videoMock.canEncodeDelay = true;
    const abortEncode = new AbortController();
    videoMock.onCanEncode = () => abortEncode.abort();
    let closedEncode = 0;
    const encodeRun = recordTurn("video", {
      open: (side): TurnPictures => ({
        width: side,
        height: 1080,
        canvas: null as unknown as HTMLCanvasElement,
        draw: () => ({} as ImageData),
        close: () => { closedEncode += 1; },
      }),
      signal: abortEncode.signal,
      onProgress: () => undefined,
    });
    await expect(encodeRun).rejects.toBeInstanceOf(TurnCancelledError);
    expect(closedEncode).toBe(1);
    expect(videoMock.started).toBe(0);
  });

  it("useTurnRecording never calls download or leaves running state when cancelled mid-recording", async () => {
    vi.stubGlobal("VideoEncoder", class {});
    const { useTurnRecording } = await import("@/lib/useTurnRecording");
    const downloads: string[] = [];
    const abortSignalCapture: { current: TurnSaving } = { current: null as unknown as TurnSaving };
    let drawn = 0;
    window.layerlingTurnPictures = (side) => ({
      width: side,
      height: 1080,
      canvas: null as unknown as HTMLCanvasElement,
      draw: () => {
        drawn += 1;
        if (drawn === 5) abortSignalCapture.current.cancel();
        return {} as ImageData;
      },
      close: () => undefined,
    });
    function Holder() {
      abortSignalCapture.current = useTurnRecording({
        allowed: true,
        projectName: () => "Box",
        plateIds: () => undefined,
        download: async (name) => { downloads.push(name); },
      });
      return null;
    }
    root = createRoot(document.createElement("div"));
    await act(async () => { root!.render(createElement(Holder)); });
    await act(async () => {
      await expect(abortSignalCapture.current.save("video")).rejects.toThrow();
    });
    expect(downloads).toEqual([]);
    expect(abortSignalCapture.current.state).toEqual({ phase: "idle" });
    expect(videoMock.finalized).toBe(0);
    expect(videoMock.canceled).toBe(1);
  });

  it("does not open pictures or start encoder when already aborted before start", async () => {
    for (const format of ["gif", "video"] as const) {
      const abort = new AbortController();
      abort.abort();
      const open = vi.fn();
      await expect(recordTurn(format, { open, signal: abort.signal, onProgress: () => undefined })).rejects.toBeInstanceOf(TurnCancelledError);
      expect(open).not.toHaveBeenCalled();
    }
    expect(videoMock.started).toBe(0);
  });
});
