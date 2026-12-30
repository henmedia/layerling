"use client";

import { ChevronDown } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch, type KeyboardEvent as ReactKeyboardEvent, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { BrickUnitIcon } from "@/components/BrickUnitIcon";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { editorKeysHeld } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { UnitsSwitch } from "@/components/workplane/UnitsSwitch";
import { currentInchFormat, measurementOptionLabel, normalizeScaleForUnits } from "@/lib/measurementUnits";
import { BRICK_SNAP_STEP, customSnapGridLabel, snapGridOptions, snapGridOptionsForUnits } from "@/lib/workplaneSettings";
import type { CustomSnapGrid, GridSize } from "@/types/layerling";

type SnapGridMenuProps = {
  units: string;
  /** The workspace scale, so the unit switch in the menu title names it (Issue #2884). */
  scale?: string;
  /** The user's own snap measures, listed after the fixed steps. */
  customGrids?: CustomSnapGrid[];
  snap: GridSize;
  /** Only the 3D editor passes these: snapping to other shapes, switched in the same menu. */
  objectSnap?: boolean;
  onObjectSnapChange?: (enabled: boolean) => void;
  snapHighlight?: boolean;
  onSnapHighlightChange?: (enabled: boolean) => void;
};

/**
 * The steps of the snap menu and the switch for snapping to other shapes: the same in the menu under the snap
 * field and in the one a middle click opens at the pointer. A line parts the user's own steps from the fixed ones
 * (Discussion #2122). Only the steps scroll in a long menu; the switch below them stays in sight.
 */
export function SnapGridMenuItems({ units, scale, customGrids, snap, objectSnap, onObjectSnapChange, snapHighlight, onSnapHighlightChange, onPick }: SnapGridMenuProps & { onPick: (size: GridSize) => void }) {
  const displayWorkspace = { units, scale: normalizeScaleForUnits(units, scale ?? ""), accuracy: 2 as const, inchFormat: currentInchFormat() };
  const label = (size: GridSize) => customSnapGridLabel(size, customGrids, displayWorkspace) ?? measurementOptionLabel(size);
  const fixedCount = snapGridOptionsForUnits(units).length;
  return (
    <>
      <div className="snap-menu-steps">
        {snapGridOptions(units, customGrids).map((size, index) => (
          <Fragment key={size}>
            {index === fixedCount ? <div className="snap-menu-separator" role="separator" /> : null}
            <button type="button" data-help={t("inspector.snapGrid")} className={size === snap ? "selected" : ""} aria-pressed={size === snap} onClick={() => onPick(size)}>
              {size === "Brick" ? (
                <span className="snap-brick-step">
                  <BrickUnitIcon size={14} />
                  {label(size)} <span dir="ltr">({BRICK_SNAP_STEP} mm)</span>
                </span>
              ) : label(size)}
            </button>
          </Fragment>
        ))}
      </div>
      {onObjectSnapChange ? (
        <label className="snap-object-toggle" title={t("inspector.objectSnapHint")}>
          <input type="checkbox" checked={Boolean(objectSnap)} onChange={(event) => onObjectSnapChange(event.target.checked)} />
          <span>{t("inspector.objectSnap")}</span>
        </label>
      ) : null}
      {onObjectSnapChange && onSnapHighlightChange ? (
        <label className="snap-object-toggle" title={t("inspector.snapHighlightHint")}>
          <input type="checkbox" checked={Boolean(snapHighlight)} disabled={!objectSnap} onChange={(event) => onSnapHighlightChange(event.target.checked)} />
          <span>{t("inspector.snapHighlight")}</span>
        </label>
      ) : null}
    </>
  );
}

export function SnapGridControl({
  units,
  scale,
  customGrids,
  snap,
  snapOpen,
  onSnapChange,
  onSnapOpenChange,
  objectSnap,
  onObjectSnapChange,
  snapHighlight,
  onSnapHighlightChange,
  onUnitsChange,
  showStuds,
}: {
  units: string;
  /** The workspace scale, so the unit switch names it (Issue #2884). */
  scale?: string;
  /** Switches between the unit systems without the settings window (#422). */
  onUnitsChange?: (units: string) => void;
  /** Whether to offer the "stud" button (in addition to when `units === "Bricks"`). */
  showStuds?: boolean;
  /** The user's own snap measures, listed after the fixed steps. */
  customGrids?: CustomSnapGrid[];
  snap: GridSize;
  snapOpen: boolean;
  onSnapChange: Dispatch<SetStateAction<GridSize>>;
  onSnapOpenChange: Dispatch<SetStateAction<boolean>>;
  /** Only the 3D editor passes these: snapping to other shapes, switched in the same menu. */
  objectSnap?: boolean;
  onObjectSnapChange?: (enabled: boolean) => void;
  snapHighlight?: boolean;
  onSnapHighlightChange?: (enabled: boolean) => void;
}) {
  const displayWorkspace = { units, scale: normalizeScaleForUnits(units, scale ?? ""), accuracy: 2 as const, inchFormat: currentInchFormat() };
  const label = (size: GridSize) => customSnapGridLabel(size, customGrids, displayWorkspace) ?? measurementOptionLabel(size);
  // The menu goes onto the page itself: the corner of the 3D view lies under the toolbar and its pinned Shapes
  // panel, so no z-index within it could bring the menu over them (#616, still behind it after 1.93.0).
  const selectRef = useRef<HTMLButtonElement>(null);
  const [menuPlace, setMenuPlace] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (!snapOpen) {
      setMenuPlace(null);
      return;
    }
    const place = () => {
      const row = selectRef.current?.parentElement?.getBoundingClientRect();
      if (!row) return;
      setMenuPlace({
        position: "fixed",
        right: Math.max(4, window.innerWidth - row.right),
        bottom: window.innerHeight - row.top + 4,
        // The room above the field, and never more than 70% of the window (Discussion #2122).
        maxHeight: Math.max(120, Math.min(row.top - 12, window.innerHeight * 0.7)),
        zIndex: 75,
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [snapOpen]);
  useEffect(() => {
    if (!snapOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || event.defaultPrevented || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      markEscapeHandled(event);
      onSnapOpenChange(false);
      selectRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [snapOpen, onSnapOpenChange]);
  return (
    <div className="snap-row">
      <span>{t("inspector.snapGrid")}</span>
      <button
        ref={selectRef}
        type="button"
        className="snap-select"
        aria-label={`${t("inspector.snapGrid")}: ${label(snap)}`}
        aria-expanded={snapOpen}
        aria-haspopup="dialog"
        data-help={t("inspector.snapGrid")}
        onClick={() => onSnapOpenChange((value) => !value)}
      >
        <span className="snap-select-label">{label(snap)}</span>
        <ChevronDown size={12} fill="currentColor" aria-hidden="true" />
      </button>
      {onUnitsChange ? (
        <UnitsSwitch units={units} scale={scale} showStuds={showStuds} onUnitsChange={onUnitsChange} />
      ) : null}
      {snapOpen && menuPlace ? createPortal(
        <div className="snap-menu" role="dialog" aria-label={t("inspector.snapGrid")} style={menuPlace}>
          <SnapGridMenuItems
            units={units}
            scale={scale}
            customGrids={customGrids}
            snap={snap}
            objectSnap={objectSnap}
            onObjectSnapChange={onObjectSnapChange}
            snapHighlight={snapHighlight}
            onSnapHighlightChange={onSnapHighlightChange}
            onPick={(size) => {
              onSnapChange(size);
              onSnapOpenChange(false);
            }}
          />
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

/**
 * The snap menu at the pointer, opened by a short click with the middle mouse button on the view (Discussion #1439),
 * as AutoCAD opens its object snap menu there. It opens when the button is let go and stays open until a step is
 * picked, a press lands outside it, Escape is pressed, the wheel turns outside it or the window changes. It stays
 * inside the window, and the step in use has the focus, so the arrow keys and Enter can pick another. Its title row
 * has the same millimetre/inch switch as the snap field (Discussion #1933): switching keeps the menu open with the
 * steps of the other unit.
 */
export function SnapGridPointerMenu({ x, y, onSnapChange, onClose, onUnitsChange, showStuds, ...menu }: SnapGridMenuProps & {
  x: number;
  y: number;
  onSnapChange: Dispatch<SetStateAction<GridSize>>;
  /** Switches between millimetres and inches (and stud when working with bricks), as the switch beside the snap field does (#422). */
  onUnitsChange?: (units: string) => void;
  /** Whether to offer the "stud" button (in addition to when `units === "Bricks"`). */
  showStuds?: boolean;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  // Remember what held focus before the menu opened (captured during initial render, before useLayoutEffect moves focus inside).
  const [before] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null));

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    const margin = 8;
    const { width, height } = element.getBoundingClientRect();
    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
    });
    (element.querySelector<HTMLButtonElement>("button.selected") ?? element.querySelector<HTMLButtonElement>("button"))?.focus({ preventScroll: true });
  }, [x, y, menu.units]);

  useEffect(() => {
    const outside = (event: Event) => !menuRef.current?.contains(event.target as Node);
    const closeOutside = (event: PointerEvent) => {
      if (outside(event)) onClose();
    };
    // The wheel over the menu scrolls a long one; only the wheel elsewhere closes it.
    const closeOnWheel = (event: WheelEvent) => {
      if (outside(event)) onClose();
    };
    const closeOnKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      // The editor, which listens later, would otherwise drop the tool or the selection with the same key (round 24).
      markEscapeHandled(event);
      onClose();
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnKey, true);
    window.addEventListener("wheel", closeOnWheel, { passive: true });
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnKey, true);
      window.removeEventListener("wheel", closeOnWheel);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  useEffect(() => {
    const menu = menuRef.current;
    return () => {
      const now = document.activeElement;
      if (before?.isConnected && (!now || now === document.body || menu?.contains(now))) {
        before.focus({ preventScroll: true });
      }
    };
  }, [before]);

  const moveFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (buttons.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.nativeEvent.stopPropagation();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? (index + 1) % buttons.length : (index - 1 + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return createPortal(
    <div
      ref={menuRef}
      className="snap-menu snap-menu-at-pointer"
      role="dialog"
      aria-label={t("inspector.snapGrid")}
      style={position}
      onKeyDown={moveFocus}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="snap-menu-title">
        <span>{t("inspector.snapGrid")}</span>
        {onUnitsChange ? (
          <UnitsSwitch units={menu.units} scale={menu.scale} showStuds={showStuds} onUnitsChange={onUnitsChange} />
        ) : null}
        <GuideHelpLink section="gridAndSnapping" iconSize={14} />
      </div>
      <SnapGridMenuItems
        {...menu}
        onPick={(size) => {
          onSnapChange(size);
          onClose();
        }}
      />
    </div>,
    document.body,
  );
}
