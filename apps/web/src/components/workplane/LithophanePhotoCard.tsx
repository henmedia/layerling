"use client";

import { ChevronUp, Contrast, FlipVertical2, ImageUp, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction } from "react";
import { t } from "@/lib/i18n";
import { capturePointer } from "@/lib/pointerCapture";
import { LITHOPHANE_PHOTO_SIZE, lithophanePhotoFit, photoFromPixels, type LithophanePhoto } from "@/lib/lithophane/photo";
import { lithophaneIsLamp, lithophaneMirrored, lithophaneTurned, normalizeLithophaneSettings, type LithophaneSettings } from "@/lib/lithophane/settings";
import { lithophaneGlow, lithophaneLight, lithophaneThickness, seen } from "@/lib/lithophane/thickness";
import type { WorkplaneShape } from "@/types/layerling";

/** A picture file as a lithophane's photo: upright as its camera meant it, made smaller in halves so that nothing flickers, and grey. */
export async function lithophanePhotoFromFile(file: File): Promise<LithophanePhoto> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    let source: CanvasImageSource = picture;
    // A drawing without a size of its own (an SVG) has none to go by.
    let width = picture.naturalWidth || 1024, height = picture.naturalHeight || 1024;
    const fit = lithophanePhotoFit(width, height);
    const draw = (w: number, h: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no canvas");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(source, 0, 0, w, h);
      source = canvas;
      [width, height] = [w, h];
      return context;
    };
    // The first step is made on the picture itself, which can be larger than a canvas may be.
    const maxStepSide = LITHOPHANE_PHOTO_SIZE * 4;
    while (Math.max(width / fit.width, height / fit.height) > 2.2) {
      const scale = Math.min(0.5, maxStepSide / Math.max(width, height));
      draw(Math.max(fit.width, Math.round(width * scale)), Math.max(fit.height, Math.round(height * scale)));
    }
    const photo = photoFromPixels(draw(fit.width, fit.height).getImageData(0, 0, fit.width, fit.height).data, fit.width, fit.height);
    if (!photo) throw new Error("no photo");
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const isPicture = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|gif|bmp|svg)$/i.test(file.name);

/** The plate a photo is worked into: a lithophane, or the piece of a lampshade's wall it lies on, as if that were flat. */
export type PhotoPlate = { width?: number; height?: number; size?: number; lithophane?: LithophaneSettings | null };

/** Draws one picture of the lithophane as it looks with the light on, from its thicknesses. */
export function drawLit(canvas: HTMLCanvasElement, shape: PhotoPlate) {
  const { layout: { settings, thickness }, across, up, values } = lithophaneThickness(shape);
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.width = across;
  canvas.height = up;
  // A colour for each thickness, worked out once.
  const steps = 1023, span = Math.max(1e-6, thickness - settings.thinnest);
  const colors = new Uint8Array((steps + 1) * 3);
  for (let k = 0; k <= steps; k += 1) {
    lithophaneGlow(lithophaneLight(settings.thinnest + (span * k) / steps, settings)).forEach((light, channel) => {
      colors[k * 3 + channel] = Math.round(255 * seen(light));
    });
  }
  const image = context.createImageData(across, up);
  for (let j = 0; j < up; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const k = Math.min(steps, Math.max(0, Math.round(((values[(up - 1 - j) * across + i] - settings.thinnest) / span) * steps))) * 3;
      const at = (j * across + i) * 4;
      image.data[at] = colors[k];
      image.data[at + 1] = colors[k + 1];
      image.data[at + 2] = colors[k + 2];
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

/** The highest the picture gets on the card, in pixels. */
const PREVIEW_HEIGHT = 280;

type Drag = { pointerId: number; x: number; y: number; shiftX: number; shiftY: number; perX: number; perY: number };

/**
 * A photo as it looks lit, worked out from the thicknesses at every change, with the buttons that load, turn and mirror
 * it. A file can be dropped on the picture, and dragging the picture moves the part of the photo shown. `id` names whose
 * photo it is: with another one, a photo still being read is not put in any more.
 */
export function LithophanePhotoEditor({
  id,
  plate,
  hint,
  count = 1,
  disabled,
  onChange,
  onInteractionActiveChange,
}: {
  id: string;
  plate: PhotoPlate;
  /** What is said under the picture besides what it shows. */
  hint?: string;
  /** How often the photo is there; written on the picture. */
  count?: number;
  disabled: boolean;
  onChange: (change: LithophaneSettings) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const settings = normalizeLithophaneSettings(plate.lithophane);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const drag = useRef<Drag | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  const interaction = useRef(onInteractionActiveChange);
  interaction.current = onInteractionActiveChange;
  const [failed, setFailed] = useState(false);
  const [dropping, setDropping] = useState(false);

  // Another shape selected: a photo still being read belongs to the one before, and so does a drag.
  useEffect(() => {
    setFailed(false);
    setDropping(false);
    return () => {
      request.current += 1;
      if (drag.current) {
        drag.current = null;
        interaction.current?.(false);
      }
    };
  }, [id]);
  // Locked or shown from the history meanwhile: a photo that comes now is not put in any more.
  useEffect(() => {
    if (disabled) request.current += 1;
  }, [disabled]);

  const { width, height, size, lithophane } = plate;
  useEffect(() => {
    if (canvas.current) drawLit(canvas.current, { width, height, size, lithophane });
  }, [width, height, size, lithophane]);

  const load = async (file: File | undefined) => {
    if (!file || disabled) return;
    const token = ++request.current;
    try {
      if (!isPicture(file)) throw new Error("no picture");
      const photo = await lithophanePhotoFromFile(file);
      if (request.current !== token) return;
      setFailed(false);
      // Another photo starts whole and upright; how bright and how thick it is stays as it was set.
      change.current({ photo, turn: 0, mirror: false, zoom: 100, shiftX: 0, shiftY: 0 });
    } catch {
      if (request.current === token) setFailed(true);
    }
  };

  const thickness = lithophaneThickness(plate);
  const { crop } = thickness;
  /** How many points of the photo there are left to move over on each side. */
  const spareX = settings.fit === "fill" ? (crop.photoWidth - crop.width) / 2 : 0, spareY = settings.fit === "fill" ? (crop.photoHeight - crop.height) / 2 : 0;
  const movable = !disabled && (spareX > 0.5 || spareY > 0.5);

  const startDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!movable || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    event.preventDefault();
    capturePointer(event.currentTarget, event.pointerId);
    const { panel, height: plate } = thickness.layout;
    // From pixels on the screen to shares of what there is to move over.
    const perX = spareX > 0.5 ? (100 * (panel / box.width) * (crop.width / crop.shownWidth)) / spareX : 0;
    const perY = spareY > 0.5 ? (100 * (plate / box.height) * (crop.height / crop.shownHeight)) / spareY : 0;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, shiftX: settings.shiftX, shiftY: settings.shiftY, perX, perY };
    interaction.current?.(true);
  };
  const moveDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const held = drag.current;
    if (!held || held.pointerId !== event.pointerId) return;
    const to = (from: number, by: number) => Math.round(Math.min(100, Math.max(-100, from - by)));
    const shiftX = to(held.shiftX, (event.clientX - held.x) * held.perX), shiftY = to(held.shiftY, (event.clientY - held.y) * held.perY);
    if (shiftX !== settings.shiftX || shiftY !== settings.shiftY) change.current({ shiftX, shiftY });
  };
  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    interaction.current?.(false);
  };

  return (
    <>
      <div
        className={`lithophane-preview${dropping ? " dropping" : ""}`}
        onDragOver={(event) => {
          if (disabled || !Array.from(event.dataTransfer.types).includes("Files")) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = "copy";
          setDropping(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
        }}
        onDrop={(event) => {
          if (!Array.from(event.dataTransfer.types).includes("Files")) return;
          event.preventDefault();
          event.stopPropagation();
          setDropping(false);
          void load(Array.from(event.dataTransfer.files).find(isPicture) ?? event.dataTransfer.files[0]);
        }}
      >
        <canvas
          ref={canvas}
          className={movable ? "movable" : undefined}
          // As wide as the card, but a tall picture no higher than this.
          style={{ width: `min(100%, ${Math.round((PREVIEW_HEIGHT * thickness.across) / thickness.up)}px)` }}
          role="img"
          aria-label={t("lithophane.previewHint")}
          data-testid="lithophane-preview"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        />
        {count > 1 ? <span className="lithophane-preview-count" aria-hidden="true">{count} ×</span> : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="lithophane-file"
        onChange={(event) => {
          void load(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button className="inspector-action-button" type="button" disabled={disabled} onClick={() => input.current?.click()}>
        <ImageUp size={17} strokeWidth={2.5} />
        <span>{t("lithophane.load")}</span>
      </button>
      <div className="lithophane-photo-actions">
        <button type="button" disabled={disabled} onClick={() => onChange(lithophaneTurned(settings))}>
          <RotateCw size={17} strokeWidth={2.3} aria-hidden="true" />
          <span>{t("lithophane.turn")}</span>
        </button>
        <button type="button" disabled={disabled} aria-pressed={settings.mirror} onClick={() => onChange(lithophaneMirrored(settings))}>
          <FlipVertical2 size={17} strokeWidth={2.3} aria-hidden="true" />
          <span>{t("lithophane.mirror")}</span>
        </button>
        <button type="button" disabled={disabled} aria-pressed={settings.invert} onClick={() => onChange({ invert: !settings.invert })}>
          <Contrast size={17} strokeWidth={2.3} aria-hidden="true" />
          <span>{t("lithophane.invert")}</span>
        </button>
      </div>
      {failed ? <p className="cylinder-wrap-hint lithophane-warning" role="alert">{t("lithophane.loadFailed")}</p> : null}
      <p className="cylinder-wrap-hint">{[settings.photo ? t("lithophane.previewHint") : t("lithophane.sampleHint"), movable ? t("lithophane.dragHint") : "", hint].filter(Boolean).join(" ")}</p>
    </>
  );
}

/** The photo of a lithophane on a card of its own, with the rows for how it is cut and how bright it is. */
export function LithophanePhotoCard({
  shape,
  rows,
  disabled,
  open,
  onOpenChange,
  onChange,
  onInteractionActiveChange,
}: {
  shape: WorkplaneShape;
  /** The rows of the photo's settings, drawn by the panel this card is in. */
  rows: ReactNode;
  disabled: boolean;
  open: boolean;
  onOpenChange: Dispatch<SetStateAction<boolean>>;
  onChange: (change: LithophaneSettings) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const { form, count } = normalizeLithophaneSettings(shape.lithophane);
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`} data-testid="lithophane-photo-card">
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`lithophane-photo-${shape.id}`} onClick={() => onOpenChange((current) => !current)}>
        <span>{t("lithophane.photoCard")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list" id={`lithophane-photo-${shape.id}`}>
          <LithophanePhotoEditor id={shape.id} plate={shape} count={lithophaneIsLamp(form) ? count : 1} disabled={disabled} onChange={onChange} onInteractionActiveChange={onInteractionActiveChange} />
          {rows}
        </div>
      ) : null}
    </div>
  );
}
