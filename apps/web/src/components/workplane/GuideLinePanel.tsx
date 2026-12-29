"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { GUIDE_LINE_EDGES, type GuideLineEdge } from "@/lib/guideLines";
import { t } from "@/lib/i18n";
import { displayToMillimeters, formatMeasurementNumber, lengthDisplayUnit, millimetersToDisplay, parseLengthInput } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

export type GuideLineSettings = {
  edges: GuideLineEdge[];
  /** Offset from each chosen edge in millimetres (positive = inwards, negative = outwards, 0 = on the edge). */
  offset: number;
};

export const DEFAULT_GUIDE_LINE_SETTINGS: GuideLineSettings = {
  edges: ["left"],
  offset: 0,
};

export function GuideLinePanel({
  targetName,
  settings,
  workspace,
  onChange,
  onApply,
  onCancel,
}: {
  targetName: string;
  settings: GuideLineSettings;
  workspace: WorkplaneWorkspaceSettings;
  onChange: (patch: Partial<GuideLineSettings>) => void;
  onApply: (offsetOverride?: number) => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("guideLine.title");
  const unitLabel = lengthDisplayUnit(workspace).label;
  const formattedOffset = formatMeasurementNumber(millimetersToDisplay(settings.offset, workspace), workspace.accuracy);
  const [draft, setDraft] = useState(() => formattedOffset);
  const [edited, setEdited] = useState(false);
  const unitKey = `${workspace.units}|${workspace.scale}|${workspace.accuracy}`;
  const prevUnitKeyRef = useRef(unitKey);
  useEffect(() => {
    if (prevUnitKeyRef.current === unitKey) return;
    prevUnitKeyRef.current = unitKey;
    setDraft(formattedOffset);
    setEdited(false);
  }, [formattedOffset, unitKey]);

  const parsedDisplay = edited ? parseLengthInput(draft, workspace) : null;
  const offsetMm = !edited
    ? settings.offset
    : parsedDisplay !== null && Number.isFinite(parsedDisplay)
      ? displayToMillimeters(parsedDisplay, workspace)
      : null;
  const canApply = settings.edges.length > 0 && offsetMm !== null;

  const toggleEdge = (edge: GuideLineEdge) => {
    const has = settings.edges.includes(edge);
    const next = has ? settings.edges.filter((entry) => entry !== edge) : [...settings.edges, edge];
    onChange({ edges: next });
  };

  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel guide-line-panel" ariaLabel={title}>
      {(handleProps) => (<>
        <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
          <div>
            <strong>{title}</strong>
            <span>{t("guideLine.subtitle")}</span>
          </div>
          <div className="panel-header-actions">
            <GuideHelpLink section="referencePoints" />
            <button type="button" aria-label={t("common.cancel")} onClick={onCancel}><X size={20} /></button>
          </div>
        </div>

        <div className="edge-modifier-target">
          <strong>{targetName}</strong>
        </div>

        <div className="edge-modifier-field shell-openings" role="group" aria-label={t("guideLine.edges")}>
          <span {...settingHintProps(t("guideLine.edges"), t("guideLine.edgesHint"))}>{t("guideLine.edges")}</span>
          <div className="shell-opening-options">
            {GUIDE_LINE_EDGES.map((edge) => {
              const active = settings.edges.includes(edge);
              return (
                <button
                  key={edge}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  className={active ? "active" : ""}
                  data-testid={`guide-line-edge-${edge}`}
                  onClick={() => toggleEdge(edge)}
                >
                  {t(`guideLine.edge.${edge}`)}
                </button>
              );
            })}
          </div>
        </div>

        <label className="edge-modifier-field guide-line-offset-field">
          <span {...settingHintProps(t("guideLine.offset"), t("guideLine.offsetHint"))}>{t("guideLine.offset")}</span>
          <div className="guide-line-offset-input">
            <input
              type="text"
              inputMode="decimal"
              data-testid="guide-line-offset"
              value={draft}
              autoFocus
              onInput={(event) => {
                const nextText = event.currentTarget.value;
                if (nextText === draft && !edited) {
                  setEdited(true);
                  const parsed = parseLengthInput(nextText, workspace);
                  if (parsed !== null && Number.isFinite(parsed)) {
                    onChange({ offset: displayToMillimeters(parsed, workspace) });
                  }
                }
              }}
              onChange={(event) => {
                const nextText = event.target.value;
                setDraft(nextText);
                setEdited(true);
                const parsed = parseLengthInput(nextText, workspace);
                if (parsed !== null && Number.isFinite(parsed)) {
                  onChange({ offset: displayToMillimeters(parsed, workspace) });
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && canApply && offsetMm !== null) {
                  event.preventDefault();
                  onApply(offsetMm);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  onCancel();
                }
              }}
            />
            <span>{unitLabel}</span>
          </div>
          <span className="guide-line-hint">{t("guideLine.offsetHint")}</span>
        </label>

        <div className="edge-modifier-footer">
          <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
          <button
            type="button"
            className="primary"
            data-testid="guide-line-apply"
            disabled={!canApply}
            onClick={() => { if (offsetMm !== null) onApply(offsetMm); }}
          >
            <Check size={17} />
            {t("guideLine.apply")}
          </button>
        </div>
      </>)}
    </MovableToolPanel>
  );
}
