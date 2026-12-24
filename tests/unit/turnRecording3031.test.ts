import { describe, expect, it, vi } from "vitest";
import { GifWriter, gifPaletteOf } from "@/lib/gifWriter";
import { recordTurn, TURN_GIF, TURN_VIDEO, TurnCancelledError, TurnNoVideoError, turnAngles, turnPictureSize, type TurnPictures } from "@/lib/turnRecording";

/* Discussion #3031: one turn of the presentation's turntable as a video or an animated GIF. */

/** Reads a GIF back as a viewer does: its size, how long each picture stands, and the pictures' colours. */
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
      if (bit > data.length * 8) throw new Error("the picture ends without its end code");
      if (code === clear) {
        reset();
        previous = null;
      } else if (code === clear + 1) ended = true;
      else {
        if (code > table.length || (code === table.length && !previous)) throw new Error(`unknown code ${code} of ${table.length}`);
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

const picture = (width: number, height: number, color: (x: number, y: number) => [number, number, number]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set([...color(x, y), 255], (y * width + x) * 4);
  return data;
};

/** Repeatable noise, so the code table fills up and starts over many times. */
const noise = (seed: number) => {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    return (value >> 8) & 255;
  };
};

describe("the turn's angles and size (Discussion #3031)", () => {
  it("goes round once in even steps and leaves out the full turn, which is the first picture again", () => {
    const angles = turnAngles(8);
    expect(angles).toEqual([0, -45, -90, -135, -180, -225, -270, -315]);
  });

  it("keeps the view's proportions with even sides, wide and tall", () => {
    expect(turnPictureSize(2560, 1440, 1920)).toEqual({ width: 1920, height: 1080 });
    expect(turnPictureSize(390, 844, 640)).toEqual({ width: 296, height: 640 });
    for (const [width, height] of [[1365, 767], [801, 599], [333, 1001], [3, 2000]]) {
      const size = turnPictureSize(width, height, 641);
      expect(size.width % 2).toBe(0);
      expect(size.height % 2).toBe(0);
      expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(2);
    }
  });

  it("has no more pixels than Full HD in a square or a 4:3 window", () => {
    expect(turnPictureSize(1000, 1000, 1920)).toEqual({ width: 1440, height: 1440 });
    const size = turnPictureSize(1024, 768, 1920);
    expect(size.width * size.height).toBeLessThanOrEqual(1920 * 1080 * 1.002);
    expect(size.width / size.height).toBeCloseTo(4 / 3, 2);
  });

  it("gives the GIF a whole number of pictures", () => {
    expect((TURN_GIF.seconds * 100) % TURN_GIF.delay).toBe(0);
    expect(Number.isInteger(TURN_VIDEO.seconds * TURN_VIDEO.rate)).toBe(true);
  });
});

describe("the GIF (Discussion #3031)", () => {
  it("is read back as it was written, plays without end and keeps its pace", () => {
    const random = noise(7);
    const pictures = [
      picture(67, 41, (x) => (x < 30 ? [250, 247, 240] : [200, 40, 30])),
      picture(67, 41, () => [random() & 0xf0, random() & 0xf0, 0]),
      picture(1 * 67, 41, (x, y) => [x * 3, y * 6, 128]),
    ];
    const palette = gifPaletteOf(pictures);
    const writer = new GifWriter(67, 41, palette, 8);
    pictures.forEach((data) => writer.add(data));
    const read = readGif(writer.finish());
    expect([read.width, read.height, read.loops]).toEqual([67, 41, 0]);
    expect(read.delays).toEqual([8, 8, 8]);
    read.frames.forEach((frame, index) => {
      const expected = Uint8Array.from({ length: 67 * 41 }, (_, at) => palette.indexOf(pictures[index][at * 4], pictures[index][at * 4 + 1], pictures[index][at * 4 + 2]));
      expect(frame).toEqual(expected);
    });
  });

  it("stays readable for every length round the places where the codes grow and the table starts over", () => {
    const random = noise(3);
    const source = Uint8ClampedArray.from({ length: 9000 * 4 }, () => random());
    const palette = gifPaletteOf([source]);
    const lengths = [1, 2, 3, ...Array.from({ length: 12 }, (_, index) => 250 + index), ...Array.from({ length: 12 }, (_, index) => 762 + index), ...Array.from({ length: 14 }, (_, index) => 3834 + index), 9000];
    for (const length of lengths) {
      const data = source.subarray(0, length * 4);
      const writer = new GifWriter(length, 1, palette, 8);
      writer.add(data);
      const [frame] = readGif(writer.finish()).frames;
      expect(frame.length).toBe(length);
      expect(frame[length - 1]).toBe(palette.indexOf(data[length * 4 - 4], data[length * 4 - 3], data[length * 4 - 2]));
    }
  });

  it("keeps few colours exactly, a small spot among a large one too", () => {
    const data = picture(200, 100, (x, y) => (x < 3 && y < 3 ? [220, 20, 60] : y < 50 ? [250, 247, 240] : [90, 120, 150]));
    const palette = gifPaletteOf([data]);
    expect(palette.size).toBe(3);
    for (const color of [[220, 20, 60], [250, 247, 240], [90, 120, 150]] as const) {
      const index = palette.indexOf(...color);
      expect([...palette.colors.slice(index * 3, index * 3 + 3)]).toEqual([...color]);
    }
  });
});

describe("recording the GIF (Discussion #3031)", () => {
  const source = (log: { drawn: number[]; closed: number }): TurnPictures => ({
    width: 8,
    height: 4,
    canvas: null as unknown as HTMLCanvasElement,
    draw: (degrees) => {
      log.drawn.push(degrees);
      return { data: picture(8, 4, () => [Math.round(-degrees / 2), 0, 0]) } as unknown as ImageData;
    },
    close: () => { log.closed += 1; },
  });

  it("draws every angle once for the film and closes the pictures", async () => {
    const log = { drawn: [] as number[], closed: 0 };
    let share = 0;
    const made = await recordTurn("gif", { open: () => source(log), signal: new AbortController().signal, onProgress: (value) => { share = value; } });
    const count = (TURN_GIF.seconds * 100) / TURN_GIF.delay;
    expect(log.drawn.slice(-count)).toEqual(turnAngles(count));
    expect([log.closed, share, made.extension, made.blob.type]).toEqual([1, 1, "gif", "image/gif"]);
  });

  it("gives no file when it is cancelled after the last picture", async () => {
    const log = { drawn: [] as number[], closed: 0 };
    const abort = new AbortController();
    const running = recordTurn("gif", { open: () => source(log), signal: abort.signal, onProgress: (value) => { if (value === 1) abort.abort(); } });
    await expect(running).rejects.toBeInstanceOf(TurnCancelledError);
    expect(log.closed).toBe(1);
  });

  it("ends at once when it is cancelled, and still closes the pictures", async () => {
    const log = { drawn: [] as number[], closed: 0 };
    const abort = new AbortController();
    const running = recordTurn("gif", { open: () => source(log), signal: abort.signal, onProgress: (value) => { if (value > 0.1) abort.abort(); } });
    await expect(running).rejects.toBeInstanceOf(TurnCancelledError);
    expect(log.closed).toBe(1);
    expect(log.drawn.length).toBeLessThan(40);
  });
});

const encoder = vi.hoisted(() => ({ takes: (_codec: string, _width: number): boolean => false, opened: [] as string[] }));
vi.mock("mediabunny", () => ({
  canEncodeVideo: async (codec: string, size: { width: number }) => encoder.takes(codec, size.width),
  BufferTarget: class { buffer = new ArrayBuffer(8); },
  CanvasSource: class { constructor(_canvas: unknown, options: { codec: string }) { encoder.opened.push(options.codec); } add = async () => undefined; },
  Mp4OutputFormat: class {},
  WebMOutputFormat: class {},
  Output: class { addVideoTrack() {} start = async () => undefined; finalize = async () => undefined; cancel = async () => undefined; },
}));

describe("the size and kind of the video (Discussion #3031)", () => {
  const film = async (takes: (codec: string, width: number) => boolean) => {
    encoder.takes = takes;
    const log = { opened: [] as number[], closed: 0 };
    const open = (side: number): TurnPictures => {
      log.opened.push(side);
      return { width: side, height: side / 2, canvas: null as unknown as HTMLCanvasElement, draw: () => null as unknown as ImageData, close: () => { log.closed += 1; } };
    };
    // 360 rests of a timer's 15 ms would be all this test does.
    const timer = vi.spyOn(globalThis, "setTimeout").mockImplementation(((done: () => void) => { queueMicrotask(done); return 0; }) as unknown as typeof setTimeout);
    const made = await recordTurn("video", { open, signal: new AbortController().signal, onProgress: () => undefined }).catch((error: unknown) => error);
    timer.mockRestore();
    expect(log.closed).toBe(log.opened.length);
    return made;
  };

  it("takes a smaller MP4 before a WebM, and closes the pictures it does not use", async () => {
    expect(await film((codec, width) => codec !== "avc" || width <= 1280)).toMatchObject({ extension: "mp4", width: 1280 });
    expect(await film((codec) => codec === "vp9")).toMatchObject({ extension: "webm", width: 1920 });
  });

  it("says so when no encoder takes any size", async () => {
    expect(await film(() => false)).toBeInstanceOf(TurnNoVideoError);
  });
});
