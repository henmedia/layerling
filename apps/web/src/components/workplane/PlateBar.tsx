"use client";

import { memo, useEffect, useRef, useState } from "react";
import { BoxSelect, ChevronLeft, ChevronRight, Download, Eye, EyeOff, LayoutGrid, Maximize2, Pencil, Plus, Trash2, X } from "lucide-react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { MAX_BUILD_PLATES } from "@/lib/buildPlateNames";
import { isRepeatedClick } from "@/lib/repeatedClick";
import { GuideHelpLink } from "@/components/GuideHelpLink";

export type PlateBarPlate = {
  /** What the plate is called on its chip: "Plate 2" or "Plate 2: Lid". */
  label: string;
  /** Its own name, "" when it has none. */
  name: string;
  /** How many bodies stand on it. */
  bodies: number;
  /** How many of them reach past it or above the build height. */
  overhangs: number;
  /** True when the plate has at least one body and every body on it is hidden (Discussion #3339). */
  hidden: boolean;
};

/**
 * The bar of build plates (Discussion #456) at the foot of the view: one chip per plate, the active one
 * lit. A click on a chip looks at that plate and makes it the one new shapes land on; the tools beside it
 * act on the active plate. "Arrange" lays the selection, or all bodies, out on the plates.
 */
export const PlateBar = memo(function PlateBar({
  plates,
  active,
  selectionCount,
  perRow,
  disabled,
  onPerRow,
  onSelect,
  onAdd,
  onShowAll,
  onSelectBodies,
  onRename,
  onMove,
  onRemove,
  onToggleHidden,
  onArrange,
  onExport,
  onClose,
}: {
  plates: readonly PlateBarPlate[];
  active: number;
  selectionCount: number;
  /** How many plates stand in a row, 0 for all of them (Discussion #2073). */
  perRow: number;
  onPerRow: (perRow: number) => void;
  disabled?: boolean;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onShowAll: () => void;
  /** Selects every body on the active plate, to copy, cut or delete the plate's contents at once (Discussion #2133). */
  onSelectBodies: () => void;
  onRename: (index: number, name: string) => void;
  onMove: (index: number, to: number) => void;
  onRemove: (index: number) => void;
  /** Hides or shows the active plate's bodies; `others` (Shift+click) hides/restores all other plates (Discussion #3339). */
  onToggleHidden: (others: boolean) => void;
  onArrange: () => void;
  /** Writes the active plate as a 3MF file at once; `choose` opens the export window for it instead (Discussion #2073). */
  onExport: (choose: boolean) => void;
  onClose: () => void;
}) {
  // Not drawn again with the editor: another language reaches it only this way.
  useLanguage();
  const [renaming, setRenaming] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const restoreTabRef = useRef<number | null>(null);
  const renameFinishedRef = useRef(false);
  useEffect(() => {
    if (renaming !== null) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (restoreTabRef.current !== null) {
      const index = restoreTabRef.current;
      restoreTabRef.current = null;
      const now = document.activeElement;
      if (!now || now === document.body) {
        tablistRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus({ preventScroll: true });
      }
    }
  }, [renaming]);
  // A plate removed or moved away while its name was being typed: the field closes.
  useEffect(() => {
    if (renaming !== null && renaming >= plates.length) setRenaming(null);
  }, [plates.length, renaming]);

  const startRename = (index: number) => {
    renameFinishedRef.current = false;
    setDraft(plates[index]?.name ?? "");
    setRenaming(index);
  };
  const finishRename = (keep: boolean, restoreFocus = false) => {
    if (renameFinishedRef.current) return;
    renameFinishedRef.current = true;
    if (renaming !== null) {
      if (restoreFocus) restoreTabRef.current = renaming;
      if (keep) onRename(renaming, draft);
    }
    setRenaming(null);
  };
  const full = plates.length >= MAX_BUILD_PLATES;
  const activePlate = plates[active];

  return (
    <div className="plate-bar" role="toolbar" aria-label={t("plates.bar")} data-help-section="buildPlates" title={t("plates.barHint")}>
      <div ref={tablistRef} className="plate-bar-chips" role="tablist" aria-label={t("plates.bar")}>
        {plates.map((plate, index) => (
          renaming === index ? (
            <input
              key={`rename-${index}`}
              ref={inputRef}
              className="plate-bar-rename"
              value={draft}
              maxLength={60}
              placeholder={t("plates.namePlaceholder")}
              aria-label={t("plates.rename")}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onBlur={() => finishRename(true)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  finishRename(true, true);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  markEscapeHandled(event.nativeEvent);
                  finishRename(false, true);
                }
                event.stopPropagation();
              }}
            />
          ) : (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === active}
              className={`plate-bar-chip ${index === active ? "active" : ""} ${plate.overhangs > 0 ? "has-overhangs" : ""} ${plate.hidden ? "is-hidden" : ""}`}
              title={plate.hidden
                ? t("plates.chipHidden", { label: plate.label, count: plate.bodies })
                : plate.overhangs > 0
                  ? t("plates.chipOverhangs", { label: plate.label, count: plate.bodies, overhangs: plate.overhangs })
                  : t("plates.chipHint", { label: plate.label, count: plate.bodies })}
              disabled={disabled}
              onClick={() => onSelect(index)}
              onDoubleClick={() => startRename(index)}
            >
              {plate.hidden ? <EyeOff size={13} strokeWidth={2.2} className="plate-bar-chip-hidden-icon" aria-hidden="true" /> : null}
              <span className="plate-bar-chip-label">{plate.label}</span>
              <span className="plate-bar-chip-count" aria-hidden="true">{plate.bodies}</span>
            </button>
          )
        ))}
        <button
          type="button"
          className="plate-bar-icon"
          aria-label={t("plates.add")}
          title={full ? t("plates.full", { max: MAX_BUILD_PLATES }) : t("plates.addHint")}
          disabled={disabled || full}
          onClick={onAdd}
        >
          <Plus size={17} strokeWidth={2.3} aria-hidden="true" />
        </button>
      </div>
      <span className="plate-bar-separator" aria-hidden="true" />
      <div className="plate-bar-tools">
        <button type="button" className="plate-bar-icon" aria-label={t("plates.rename")} title={t("plates.rename")} disabled={disabled || !activePlate} onClick={() => startRename(active)}>
          <Pencil size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button type="button" className="plate-bar-icon" aria-label={t("plates.moveLeft")} title={t("plates.moveLeft")} disabled={disabled || active <= 0} onClick={() => onMove(active, active - 1)}>
          <ChevronLeft size={17} strokeWidth={2.3} aria-hidden="true" />
        </button>
        <button type="button" className="plate-bar-icon" aria-label={t("plates.moveRight")} title={t("plates.moveRight")} disabled={disabled || active >= plates.length - 1} onClick={() => onMove(active, active + 1)}>
          <ChevronRight size={17} strokeWidth={2.3} aria-hidden="true" />
        </button>
        <button type="button" className="plate-bar-icon" aria-label={t("plates.remove")} title={plates.length <= 1 ? t("plates.removeLast") : t("plates.remove")} disabled={disabled || plates.length <= 1} onClick={() => onRemove(active)}>
          <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`plate-bar-icon ${activePlate?.hidden ? "active-hidden" : ""}`}
          data-tool-card="view-plate-hide"
          aria-label={activePlate?.hidden ? t("plates.show") : t("plates.hide")}
          aria-pressed={Boolean(activePlate?.hidden)}
          title={!activePlate || activePlate.bodies === 0
            ? t("plates.hideEmpty")
            : t(activePlate.hidden ? "plates.showHint" : "plates.hideHint", { label: activePlate.label })}
          disabled={disabled || !activePlate || activePlate.bodies === 0}
          onClick={(event) => onToggleHidden(event.shiftKey)}
        >
          {activePlate?.hidden ? <EyeOff size={16} strokeWidth={2.2} aria-hidden="true" /> : <Eye size={16} strokeWidth={2.2} aria-hidden="true" />}
        </button>
        <span className="plate-bar-separator" aria-hidden="true" />
        <button
          type="button"
          className="plate-bar-icon"
          aria-label={t("plates.selectBodies")}
          title={t("plates.selectBodiesHint", { label: activePlate?.label ?? "" })}
          disabled={disabled || !activePlate || activePlate.bodies === 0}
          onClick={onSelectBodies}
        >
          <BoxSelect size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button type="button" className="plate-bar-icon" aria-label={t("plates.showAll")} title={t("plates.showAll")} disabled={disabled} onClick={onShowAll}>
          <Maximize2 size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="plate-bar-text"
          title={t("plates.arrangeHint")}
          disabled={disabled}
          onClick={() => onArrange()}
        >
          <LayoutGrid size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>{selectionCount > 0 ? t("plates.arrangeSelected", { count: selectionCount }) : t("plates.arrange")}</span>
        </button>
        {plates.length > 1 ? (
          <select
            className="plate-bar-per-row"
            aria-label={t("plates.perRow")}
            title={t("plates.perRowHint")}
            disabled={disabled}
            value={String(perRow)}
            onChange={(event) => onPerRow(Number(event.currentTarget.value))}
          >
            <option value="0">{t("plates.perRowAll")}</option>
            {Array.from({ length: plates.length - 1 }, (_, index) => (
              <option key={index} value={String(index + 1)}>{t("plates.perRowCount", { count: index + 1 })}</option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          className="plate-bar-icon"
          aria-label={t("plates.export")}
          title={activePlate?.hidden ? t("plates.exportHidden", { label: activePlate.label }) : t("plates.exportHint", { label: activePlate?.label ?? "" })}
          disabled={disabled || !activePlate || activePlate.bodies === 0 || activePlate.hidden}
          onClick={(event) => { if (!isRepeatedClick(event)) onExport(event.shiftKey); }}
        >
          <Download size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <GuideHelpLink section="buildPlates" className="plate-bar-help" iconSize={17} />
        <button type="button" className="plate-bar-icon" aria-label={t("plates.closeBar")} title={t("plates.closeBar")} onClick={onClose}>
          <X size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
