"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel, ToolDockToggle } from "@/components/workplane/MovableToolPanel";
import { X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { ToolApply, ToolCancel, ToolSection, ToolSelection, ToolStatus } from "@/components/workplane/ToolPanelParts";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { FACE_TOOL_MAX_DEPTH, FACE_TOOL_MAX_INSET, FACE_TOOL_MAX_RADIUS, FACE_TOOL_MIN_DEPTH, type FaceToolDirection, type FaceToolSettings } from "@/lib/faceTool";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const DIRECTIONS: readonly FaceToolDirection[] = ["out", "in"];

/**
 * "Face": once flat faces of the body are picked, the body each adds (out) or the pocket each cuts
 * (in) shows while the numbers change, and "Create" groups them with the body, or leaves them as bodies of their own with the switch on (#750). What it adds stays
 * ordinary sketch bodies. A click on another face adds it, one on a picked face takes it off (Discussion #413).
 */
export function FaceToolPanel({
  targetName,
  faceCount,
  settings,
  workspace,
  thickness,
  emptyCount,
  busy,
  onChange,
  onRepick,
  onApply,
  onCancel,
}: {
  targetName: string;
  faceCount: number;
  settings: FaceToolSettings;
  workspace: WorkplaneWorkspaceSettings;
  /** How thick the body is behind the picked face it is thinnest behind; a pocket runs up to it. */
  thickness: number;
  /** How many of the picked faces the inset and the radius leave nothing of. */
  emptyCount: number;
  busy: boolean;
  onChange: (patch: Partial<FaceToolSettings>) => void;
  onRepick: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("faceTool.title");
  const ready = faceCount > 0;
  const several = faceCount > 1;
  const empty = emptyCount > 0;
  const emptyText = several ? t("faceTool.emptySome", { count: emptyCount, total: faceCount }) : t("faceTool.empty");
  const status = !ready ? t("faceTool.step.pick") : empty ? emptyText : t("faceTool.step.ready");
  const maxDepth = settings.direction === "in" ? Math.max(FACE_TOOL_MIN_DEPTH, Math.floor(thickness * 10) / 10) : FACE_TOOL_MAX_DEPTH / 2;

  return (
    <MovableToolPanel className="edge-modifier-panel" ariaLabel={title} dock="withObject" onClose={onCancel}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("faceTool.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <ToolDockToggle />
          <GuideHelpLink section="faceTool" />
          <button type="button" aria-label={t("faceTool.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <ToolSection title={t("toolSidebar.selection")}>
        <ToolSelection ready={ready} confirm text={targetName} detail={t(ready ? "faceTool.step.ready" : "faceTool.step.pick")} />
        {ready ? (
          <div className="edge-modifier-selection-help">
            {several ? t("deleteFace.countMany", { count: faceCount }) : t("deleteFace.countOne")}. {t("faceTool.pickMore")}
          </div>
        ) : null}
      </ToolSection>

      <ToolSection title={t("toolSidebar.settings")}>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("faceTool.direction")}>
          <span>{t("faceTool.direction")}</span>
          <div className="shell-opening-options">
            {DIRECTIONS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={settings.direction === option}
                className={settings.direction === option ? "active" : ""}
                onClick={() => onChange({ direction: option })}
              >
                {t(`faceTool.direction.${option}`)}
              </button>
            ))}
          </div>
        </div>

        <EdgeModifierSlider
          label={t("faceTool.inset")}
          value={settings.inset}
          min={0}
          max={FACE_TOOL_MAX_INSET / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ inset: value })}
        />
        <EdgeModifierSlider
          label={t("faceTool.radius")}
          value={settings.radius}
          min={0}
          max={FACE_TOOL_MAX_RADIUS / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ radius: value })}
        />
        <EdgeModifierSlider
          label={t("faceTool.depth")}
          primary
          value={settings.depth}
          min={FACE_TOOL_MIN_DEPTH}
          max={maxDepth}
          step={0.2}
          workspace={workspace}
          length
          onChange={(value) => onChange({ depth: value })}
        />

        <label className="edge-modifier-check" title={t("faceTool.separateHint")}>
          <input type="checkbox" checked={settings.separate} onChange={(event) => onChange({ separate: event.currentTarget.checked })} />
          <span>{t("faceTool.separate")}</span>
        </label>
      </ToolSection>

      <ToolStatus state={busy ? "working" : ready && !empty ? "ready" : "needed"} text={busy ? t("cookieCutter.working") : ready && !empty ? t("toolSidebar.ready") : ready ? status : t("toolSidebar.waiting")} />
      <div className="edge-modifier-footer">
        <ToolCancel back={ready} label={several ? t("edge.clear") : ready ? t("faceTool.repick") : undefined} onClick={ready ? onRepick : onCancel} />
        <ToolApply label={t("faceTool.apply")} disabled={!ready || empty || busy} onClick={onApply} />
      </div>
      </>)}
    </MovableToolPanel>
  );
}
