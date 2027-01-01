import { getLanguage, t, tPlural } from "@/lib/i18n";
import { formatLengthWithUnit, lengthDisplayUnit } from "@/lib/measurementUnits";
import type { EdgeTreatmentFeature, MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

type LengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] };

const DEFAULT_EDGE_HISTORY_WORKSPACE: LengthWorkspace = {
  units: "Metric (Default)",
  scale: "1:1 (millimeters)",
  accuracy: 2,
};

/** Kept apart from EdgeModifierPanel.tsx, which loads when the tool is opened: the inspector names features with it (Antigravity round 22). */
export type EdgeHistoryOption = {
  id: string;
  label: string;
  kind: EdgeTreatmentFeature["kind"];
  amount: number;
  /** Only for a variable fillet (#687): the radius at the edge's end. */
  endAmount?: number;
  /** Only for an uneven fillet (Issue #198): its reach down the side faces. */
  sideAmount?: number;
  /** Only for a concave fillet (#1160). */
  concave?: boolean;
  /** Only for an outward fillet or chamfer (Discussion #2775). */
  outward?: boolean;
  edgeCount: number;
  /** Only for a deletion of faces. */
  faceCount?: number;
  targetName: string;
  removesNewerCount: number;
  /** Opens the tool again with the value and edges it had. */
  editable: boolean;
  /** "Edit" keeps the newer fillets and chamfers: they are laid again once the changed one is applied. */
  editKeepsNewer?: boolean;
};

/**
 * Der gespeicherte Text ist englisch - fuer die Tafel wird er neu gesetzt. Also names the feature in the inspector's
 * note on a body made from a shape (Discussion #2253).
 */
export function edgeHistoryLabel(
  option: Pick<EdgeHistoryOption, "kind" | "amount" | "endAmount" | "sideAmount" | "concave" | "outward" | "edgeCount" | "faceCount">,
  workspace: LengthWorkspace = DEFAULT_EDGE_HISTORY_WORKSPACE,
) {
  const effectiveWorkspace: LengthWorkspace = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const withUnit = (value: number) => formatLengthWithUnit(value, effectiveWorkspace);
  const unitSuffix = ` ${lengthDisplayUnit(effectiveWorkspace).label}`;
  const withoutUnit = (value: number) => {
    const text = withUnit(value);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  const rtl = getLanguage() === "ar" || getLanguage() === "he";
  const pairText = option.sideAmount !== undefined
    ? `${withoutUnit(option.amount)} × ${withUnit(option.sideAmount)}`
    : "";
  const size = option.endAmount !== undefined
    ? `${withoutUnit(option.amount)}–${withUnit(option.endAmount)}`
    : option.sideAmount !== undefined
    ? (rtl ? `\u2066${pairText}\u2069` : pairText)
    : withUnit(option.amount);
  if (option.kind === "shell") return t("edge.revertShell", { size });
  if (option.kind === "offset") return t("edge.revertOffset", { size });
  if (option.kind === "surfaceTexture") return t("edge.revertSurfaceTexture", { size });
  if (option.kind === "deleteFace") {
    return tPlural(option.faceCount ?? 0, "edge.revertDeleteFaceOne", "edge.revertDeleteFaceMany");
  }
  if (option.kind === "fillet" && option.concave) {
    return tPlural(option.edgeCount, "edge.revertConcaveOne", "edge.revertConcaveMany", { size });
  }
  // A negative size, as the panel shows it (Discussion #2775).
  if (option.outward && (option.kind === "fillet" || option.kind === "chamfer")) {
    return option.kind === "fillet"
      ? tPlural(option.edgeCount, "edge.revertOutwardFilletOne", "edge.revertOutwardFilletMany", { size })
      : tPlural(option.edgeCount, "edge.revertOutwardChamferOne", "edge.revertOutwardChamferMany", { size });
  }
  const [oneKey, manyKey] = option.kind === "fillet"
    ? (["edge.revertFilletOne", "edge.revertFilletMany"] as const)
    : option.kind === "chamfillet"
      ? (["edge.revertChamfilletOne", "edge.revertChamfilletMany"] as const)
      : (["edge.revertChamferOne", "edge.revertChamferMany"] as const);
  return tPlural(option.edgeCount, oneKey, manyKey, { size });
}
