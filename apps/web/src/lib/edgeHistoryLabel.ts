import { t } from "@/lib/i18n";
import type { EdgeTreatmentFeature } from "@/types/layerling";

/** Kept apart from EdgeModifierPanel.tsx, which loads when the tool is opened: the inspector names features with it (Antigravity round 22). */
export type EdgeHistoryOption = {
  id: string;
  label: string;
  kind: EdgeTreatmentFeature["kind"];
  amount: number;
  /** Only for a variable fillet (#687): the radius at the edge's end. */
  endAmount?: number;
  /** Only for a concave fillet (#1160). */
  concave?: boolean;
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
export function edgeHistoryLabel(option: Pick<EdgeHistoryOption, "kind" | "amount" | "endAmount" | "concave" | "edgeCount" | "faceCount">) {
  const size = option.endAmount !== undefined
    ? `${Number(option.amount.toFixed(2))}–${Number(option.endAmount.toFixed(2))}`
    : String(Number(option.amount.toFixed(2)));
  if (option.kind === "shell") return t("edge.revertShell", { size });
  if (option.kind === "offset") return t("edge.revertOffset", { size });
  if (option.kind === "surfaceTexture") return t("edge.revertSurfaceTexture", { size });
  if (option.kind === "deleteFace") {
    return option.faceCount === 1 ? t("edge.revertDeleteFaceOne") : t("edge.revertDeleteFaceMany", { count: option.faceCount ?? 0 });
  }
  if (option.kind === "fillet" && option.concave) {
    return option.edgeCount === 1 ? t("edge.revertConcaveOne", { size }) : t("edge.revertConcaveMany", { size, count: option.edgeCount });
  }
  if (option.edgeCount === 1) {
    return t(option.kind === "fillet" ? "edge.revertFilletOne" : option.kind === "chamfillet" ? "edge.revertChamfilletOne" : "edge.revertChamferOne", { size });
  }
  return t(option.kind === "fillet" ? "edge.revertFilletMany" : option.kind === "chamfillet" ? "edge.revertChamfilletMany" : "edge.revertChamferMany", { size, count: option.edgeCount });
}
