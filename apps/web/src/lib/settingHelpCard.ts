import type { MessageKey } from "@/lib/messages.en";
import type { ToolCard } from "@/lib/toolCardIndex";

/**
 * Stage 3 help cards (Discussion #3140): settings in the Properties panel and options in tool windows.
 * The text comes from the control's own hint at run time (data-help-card-text), so the card and the
 * folded "i" explanation or window hint never drift apart. Pictures are shared across shapes that use
 * the same kind of setting and live in /guide/img/setting-<id>.webp (built from docs/guide/images/en).
 */
export const SETTING_CARD_TEXT = "data-help-card-text";
export const SETTING_CARD_TITLE = "data-help-card-title";
export const SETTING_CARD_PICTURE = "data-help-card-picture";
export const SETTING_PICTURE_WIDTH = 592;
export const SETTING_PICTURE_HEIGHT = 270;

export const SETTING_PICTURE_IDS = [
  "corner-fillet",
  "top-bottom-fillet",
  "box-frame",
  "cylinder-angle",
  "sides",
  "top-radius",
  "bent-tube-bend",
  "wall-thickness",
  "twist",
  "clearance",
  "gear-teeth",
  "gear-helix",
  "hirth-profile",
  "text-arc",
  "text-inward",
  "text-silhouette",
  "screw-slot",
  "screw-both-sides",
  "teardrop-tip",
  "shell-openings",
  "chamfer-vs-fillet",
  "edge-concave",
  "array-circle",
  "slope-angle",
  "torus-hollow",
  "knurl-chamfer",
] as const;

export type SettingPictureId = (typeof SETTING_PICTURE_IDS)[number];

const SETTING_PICTURE_SET: ReadonlySet<string> = new Set(SETTING_PICTURE_IDS);

export function settingPictureName(id: SettingPictureId): string {
  return `setting-${id}`;
}

export function settingPictureUrl(id: SettingPictureId): string {
  return `/guide/img/${settingPictureName(id)}.webp`;
}

/** Shared before/after picture per ShapePropertyConfig id across shapes. */
export const PROPERTY_PICTURE: Partial<Record<string, SettingPictureId>> = {
  cornerFillet: "corner-fillet",
  cornerSeparate: "corner-fillet",
  portCorner: "corner-fillet",
  hingeCornerRadius: "corner-fillet",
  vesaCorner: "corner-fillet",
  loftSectionCorner: "corner-fillet",
  topBottomFillet: "top-bottom-fillet",
  topFillet: "top-bottom-fillet",
  bottomFillet: "top-bottom-fillet",
  endsSeparate: "top-bottom-fillet",
  boxFrame: "box-frame",
  cylinderAngle: "cylinder-angle",
  sectorAngle: "cylinder-angle",
  torusRingAngle: "cylinder-angle",
  sides: "sides",
  sidesFollowSize: "sides",
  steps: "sides",
  loftSectionSides: "sides",
  topRadius: "top-radius",
  topWidth: "top-radius",
  topLength: "top-radius",
  bentTubeBendAngle: "bent-tube-bend",
  bentTubeBendRadius: "bent-tube-bend",
  bentTubeRoll: "bent-tube-bend",
  thickness: "wall-thickness",
  bentTubeWall: "wall-thickness",
  torusWall: "wall-thickness",
  pipeClampWall: "wall-thickness",
  shelfConnectorWall: "wall-thickness",
  skadisWall: "wall-thickness",
  loftTwist: "twist",
  twistAngle: "twist",
  dovetailClearance: "clearance",
  hingeClearance: "clearance",
  shelfConnectorClearance: "clearance",
  pipeClampPlay: "clearance",
  teeth: "gear-teeth",
  gearModule: "gear-teeth",
  helixAngle: "gear-helix",
  bevelHelixAngle: "gear-helix",
  ringRackHerringbone: "gear-helix",
  hirthProfile: "hirth-profile",
  hirthSteepFlank: "hirth-profile",
  textCurved: "text-arc",
  textRadius: "text-arc",
  textFullCircle: "text-arc",
  textInward: "text-inward",
  textFlipped: "text-inward",
  textSilhouette: "text-silhouette",
  sketchSilhouette: "text-silhouette",
  screwHoleSlot: "screw-slot",
  screwHoleBothSides: "screw-both-sides",
  teardropTipAngle: "teardrop-tip",
  hingeTeardrop: "teardrop-tip",
  chamfer: "chamfer-vs-fillet",
  chamferBottom: "chamfer-vs-fillet",
  slopeAngle: "slope-angle",
  wedgeAngle: "slope-angle",
  torusHollow: "torus-hollow",
  knurlChamfer: "knurl-chamfer",
};

export function settingPictureFor(propertyId: string | undefined): SettingPictureId | undefined {
  return propertyId ? PROPERTY_PICTURE[propertyId] : undefined;
}

/**
 * Fallback hint keys for ShapePropertyConfig rows that do not define a shape-specific `hint` of
 * their own. Used by ShapePropertyRows so both the small "i" and the hover card show the same text.
 */
export const DEFAULT_PROPERTY_HINT_KEYS: Partial<Record<string, MessageKey>> = {
  cornerFillet: "prop.cornerFilletHint",
  topBottomFillet: "prop.topBottomFilletHint",
  topFillet: "prop.topBottomFilletHint",
  bottomFillet: "prop.topBottomFilletHint",
  cornerSeparate: "prop.cornerSeparateHint",
  endsSeparate: "prop.endsSeparateHint",
  boxFrame: "prop.boxFrameHint",
  cylinderAngle: "prop.cylinderAngleHint",
  sectorAngle: "prop.cylinderAngleHint",
  torusRingAngle: "prop.cylinderAngleHint",
  sides: "prop.sidesHint",
  sidesFollowSize: "prop.sidesFollowSizeHint",
  quality: "prop.qualityHint",
  roundedBoxQuality: "prop.qualityHint",
  starQuality: "prop.qualityHint",
  heartQuality: "prop.qualityHint",
  crescentQuality: "prop.qualityHint",
  bentTubeQuality: "prop.qualityHint",
  gearModule: "prop.gearModuleHint",
  gearPressureAngle: "prop.gearPressureAngleHint",
  gearBacklash: "prop.gearBacklashHint",
  gearRim: "prop.gearRimHint",
  helixAngle: "prop.helixAngleHint",
  bevelHelixAngle: "prop.helixAngleHint",
  ringRackHerringbone: "prop.ringRackHerringboneHint",
  hirthSteepFlank: "prop.hirthSteepFlankHint",
  dovetailClearance: "prop.dovetailClearanceHint",
  screwHoleBothSides: "prop.screwHoleBothSidesHint",
  screwHoleSlot: "prop.screwHoleSlotHint",
  teardropTipAngle: "prop.teardropTipAngleHint",
  holeBottom: "prop.holeBottomHint",
  slopeAngle: "prop.slopeAngleHint",
  loftTwist: "prop.loftTwistHint",
  textCurved: "prop.textCurvedHint",
  textFullCircle: "prop.textFullCircleHint",
  textInward: "prop.textInwardHint",
  textKerning: "prop.textKerningHint",
  textSilhouette: "prop.textSilhouetteHint",
  sketchSilhouette: "prop.textSilhouetteHint",
  threadTaper: "prop.threadTaperHint",
  hingeClearance: "prop.hingeClearanceHint",
  bentTubeBendAngle: "prop.bentTubeBendAngleHint",
  bentTubeBendRadius: "prop.bentTubeBendRadiusHint",
  bentTubeRoll: "prop.bentTubeRollHint",
  torusHollow: "prop.torusHollowHint",
  knurlChamfer: "prop.knurlChamferHint",
};

export function defaultPropertyHintKey(propertyId: string | undefined): MessageKey | undefined {
  return propertyId ? DEFAULT_PROPERTY_HINT_KEYS[propertyId] : undefined;
}

/** Data attributes placed on the name element of a setting or tool option that has an explanation. */
export function settingHintProps(label: string, hint?: string, picture?: SettingPictureId): Record<string, string> {
  const trimmed = hint?.trim();
  if (!trimmed) return {};
  const props: Record<string, string> = {
    [SETTING_CARD_TEXT]: trimmed,
    [SETTING_CARD_TITLE]: label,
    "data-help-keep": "",
  };
  if (picture && SETTING_PICTURE_SET.has(picture)) props[SETTING_CARD_PICTURE] = picture;
  return props;
}

export type InlineSettingCard = {
  element: HTMLElement;
  title: string;
  card: ToolCard;
};

function readInlineCard(element: HTMLElement): InlineSettingCard | null {
  const text = element.getAttribute(SETTING_CARD_TEXT)?.trim();
  if (!text) return null;
  const title = element.getAttribute(SETTING_CARD_TITLE)?.trim() || element.textContent?.trim() || "";
  if (!title) return null;
  const pictureAttr = element.getAttribute(SETTING_CARD_PICTURE);
  const picture = pictureAttr && SETTING_PICTURE_SET.has(pictureAttr) ? (pictureAttr as SettingPictureId) : undefined;
  return {
    element,
    title,
    card: {
      t: text,
      u: "",
      ...(picture ? { p: settingPictureUrl(picture), w: SETTING_PICTURE_WIDTH, h: SETTING_PICTURE_HEIGHT } : {}),
    },
  };
}

/**
 * The inline help card for a hovered setting name. Only the name element itself matches (not a nested
 * reset or info button inside it, and not the input field beside it).
 */
export function settingCardOf(target: EventTarget | null): InlineSettingCard | null {
  if (!(target instanceof Element)) return null;
  const element = target.closest<HTMLElement>(`[${SETTING_CARD_TEXT}]`);
  if (!element) return null;
  const nestedControl = target.closest("button, input, select, textarea, a");
  if (nestedControl && nestedControl !== element && element.contains(nestedControl)) return null;
  return readInlineCard(element);
}

/**
 * For Interactive Help: clicking anywhere on a setting row (name or field) shows the same text and
 * picture as resting the pointer on its name.
 */
export function inlineHelpCardFor(hit: Element | null): InlineSettingCard | null {
  const direct = settingCardOf(hit);
  if (direct) return direct;
  if (!hit) return null;
  const row = hit.closest(".range-property, .select-property, .check-property, .text-property, .edge-modifier-field, .edge-modifier-check");
  if (!row) return null;
  const named = row.querySelector<HTMLElement>(`[${SETTING_CARD_TEXT}]`);
  return named ? readInlineCard(named) : null;
}
