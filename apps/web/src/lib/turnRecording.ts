import { GifWriter, gifPaletteOf } from "@/lib/gifWriter";
import { loadProgramPart } from "@/lib/lazyPanel";
import { loadRepairing } from "@/lib/programFileRepair";

/**
 * One turn round the model as a file to send (Discussion #3031): a video or an animated GIF. The pictures are drawn one
 * by one at their exact angles, not filmed off the screen, so a slow computer gives the same smooth film, only later,
 * and the last picture leads back into the first.
 */

export type TurnFormat = "video" | "gif";
export type TurnVideoKind = "mp4" | "webm";

/** Draws the turn: one picture for each angle, always the same size. From `layerlingTurnPictures` of the view. */
export type TurnPictures = {
  width: number;
  height: number;
  /** The view turned by this many degrees, on `canvas` and as its pixels. Throws once the view is gone. */
  draw: (degrees: number) => ImageData;
  canvas: HTMLCanvasElement;
  close: () => void;
};

/** How long the film takes for the turn, how many pictures a second it shows, and how long its longer side is. */
export const TURN_VIDEO = { seconds: 12, rate: 30, side: 1920, bitrate: 4_000_000 } as const;
/** No picture has more than Full HD has: many encoders and players take no larger one, whatever its proportions. */
const MAX_PIXELS = 1920 * 1080;
/** The longer sides tried for the video, for an encoder that does not take the first. */
const VIDEO_SIDES = [TURN_VIDEO.side, 1280, 960] as const;
const VIDEO_CODECS = ["avc", "vp9", "vp8"] as const;
/** A GIF counts time in hundredths of a second: 8 is 12.5 pictures a second. */
export const TURN_GIF = { seconds: 8, delay: 8, side: 640 } as const;

/** The angles of one turn: the full 360 is left out, as it is the first picture again. The way the turntable turns. */
export function turnAngles(count: number) {
  return Array.from({ length: count }, (_, index) => (index === 0 ? 0 : (-360 * index) / count));
}

/** The view's proportions with the longer side at most `side` and no more pixels than Full HD; even numbers, as video encoders need. */
export function turnPictureSize(viewWidth: number, viewHeight: number, side: number) {
  const width = Math.max(1, viewWidth);
  const height = Math.max(1, viewHeight);
  const factor = Math.min(side / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
  const even = (value: number) => Math.max(2, 2 * Math.round((value * factor) / 2));
  return { width: even(width), height: even(height) };
}

export class TurnCancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "TurnCancelledError";
  }
}

/** Nothing in this browser writes a video of the view. */
export class TurnNoVideoError extends Error {
  constructor() {
    super("This browser cannot write a video");
    this.name = "TurnNoVideoError";
  }
}

/** The code that writes the video. A copy damaged on this computer is replaced, and a missing one offers the new version. */
const loadVideoWriter = () => loadProgramPart(() => import("mediabunny"));

let videoKind: Promise<TurnVideoKind | null | undefined> | null = null;

/**
 * The kind of video this browser can write: MP4, else WebM, else null (an old browser, or a page without https).
 * Undefined while that cannot be told, as the code for it did not load: that says nothing about the browser.
 */
export function turnVideoKind(): Promise<TurnVideoKind | null | undefined> {
  videoKind ??= (async () => {
    if (typeof VideoEncoder === "undefined") return null;
    // Asked when the presentation opens: a file that is missing then is no news to offer a new version for, only at the save.
    const { canEncodeVideo } = await loadRepairing(() => import("mediabunny"));
    // The same order as for the film itself.
    for (const codec of VIDEO_CODECS) {
      for (const side of VIDEO_SIDES) {
        if (await canEncodeVideo(codec, { ...turnPictureSize(16, 9, side), bitrate: TURN_VIDEO.bitrate })) return codec === "avc" ? "mp4" : "webm";
      }
    }
    return null;
  })().catch(() => {
    // Not loaded (offline): asked again next time.
    videoKind = null;
    return undefined;
  });
  return videoKind;
}

export type TurnRecordingOptions = {
  open: (side: number) => TurnPictures;
  signal: AbortSignal;
  /** 0 to 1. */
  onProgress: (share: number) => void;
};
export type TurnRecording = { blob: Blob; extension: TurnVideoKind | "gif"; width: number; height: number; seconds: number };

/**
 * Lets the page answer (Cancel, the progress) between two pictures; not tied to the screen's own drawing. By a message
 * and not a timer: in a window that is covered or a tab left for another, browsers let a timer run once a second and
 * later once a minute, and a film of some 20 seconds took over six minutes.
 */
const breathe = () => new Promise<void>((resolve) => {
  if (typeof MessageChannel === "undefined") {
    setTimeout(resolve, 0);
    return;
  }
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    port2.close();
    resolve();
  };
  port2.postMessage(null);
});

async function recordGif({ open, signal, onProgress }: TurnRecordingOptions): Promise<TurnRecording> {
  if (signal.aborted) throw new TurnCancelledError();
  const count = Math.round((TURN_GIF.seconds * 100) / TURN_GIF.delay);
  const angles = turnAngles(count);
  const pictures = open(TURN_GIF.side);
  try {
    // The palette comes from pictures all round the turn, so a side seen late has its colours too.
    const samples: Uint8ClampedArray[] = [];
    for (let index = 0; index < count; index += Math.max(1, Math.floor(count / 12))) {
      if (signal.aborted) throw new TurnCancelledError();
      samples.push(pictures.draw(angles[index]).data.slice());
      await breathe();
    }
    if (signal.aborted) throw new TurnCancelledError();
    const writer = new GifWriter(pictures.width, pictures.height, gifPaletteOf(samples), TURN_GIF.delay);
    for (let index = 0; index < count; index += 1) {
      if (signal.aborted) throw new TurnCancelledError();
      writer.add(pictures.draw(angles[index]).data);
      if (signal.aborted) throw new TurnCancelledError();
      onProgress((index + 1) / count);
      await breathe();
    }
    if (signal.aborted) throw new TurnCancelledError();
    return { blob: new Blob([writer.finish()], { type: "image/gif" }), extension: "gif", width: pictures.width, height: pictures.height, seconds: TURN_GIF.seconds };
  } finally {
    pictures.close();
  }
}

async function recordVideo({ open, signal, onProgress }: TurnRecordingOptions): Promise<TurnRecording> {
  if (signal.aborted) throw new TurnCancelledError();
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeVideo } = await loadVideoWriter();
  if (signal.aborted) throw new TurnCancelledError();
  const count = TURN_VIDEO.seconds * TURN_VIDEO.rate;
  const angles = turnAngles(count);
  // Asked for the very size: a tall window gives another one than the usual 16:9. A smaller MP4, as the menu says,
  // comes before a WebM, which fewer programs open.
  const chosen = async () => {
    for (const codec of VIDEO_CODECS) {
      for (const side of VIDEO_SIDES) {
        if (signal.aborted) throw new TurnCancelledError();
        const pictures = open(side);
        let taken = false;
        try {
          const supported = await canEncodeVideo(codec, { width: pictures.width, height: pictures.height, bitrate: TURN_VIDEO.bitrate });
          if (signal.aborted) throw new TurnCancelledError();
          taken = supported;
          if (taken) return { codec, pictures };
        } finally {
          if (!taken) pictures.close();
        }
      }
    }
    throw new TurnNoVideoError();
  };
  const { codec, pictures } = await chosen();
  try {
    const kind: TurnVideoKind = codec === "avc" ? "mp4" : "webm";
    const target = new BufferTarget();
    // The index of an MP4 goes to the front, so it starts at once where it is shown from the web.
    const output = new Output({ format: kind === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target });
    const source = new CanvasSource(pictures.canvas, { codec, bitrate: TURN_VIDEO.bitrate });
    output.addVideoTrack(source, { frameRate: TURN_VIDEO.rate });
    try {
      await output.start();
      for (let index = 0; index < count; index += 1) {
        if (signal.aborted) throw new TurnCancelledError();
        pictures.draw(angles[index]);
        // Waits while the encoder is behind.
        await source.add(index / TURN_VIDEO.rate, 1 / TURN_VIDEO.rate);
        if (signal.aborted) throw new TurnCancelledError();
        onProgress((index + 1) / count);
        await breathe();
      }
      if (signal.aborted) throw new TurnCancelledError();
      await output.finalize();
    } catch (error) {
      await output.cancel().catch(() => undefined);
      throw error;
    }
    if (signal.aborted) throw new TurnCancelledError();
    if (!target.buffer) throw new Error("The video came out empty");
    return { blob: new Blob([target.buffer], { type: `video/${kind}` }), extension: kind, width: pictures.width, height: pictures.height, seconds: TURN_VIDEO.seconds };
  } finally {
    pictures.close();
  }
}

export function recordTurn(format: TurnFormat, options: TurnRecordingOptions) {
  return format === "gif" ? recordGif(options) : recordVideo(options);
}
