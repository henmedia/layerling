/** What houseRoof.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of houseRoof.ts. */

export type HouseRoofType = "gable" | "hip" | "halfHip" | "gambrel" | "mansard" | "shed";
export const HOUSE_ROOF_TYPES: readonly HouseRoofType[] = ["gable", "hip", "halfHip", "gambrel", "mansard", "shed"];

/** A house of 80 x 56 mm, about 7 x 4.9 m in H0, under a hip roof that reaches 4 mm over its walls. */
export const HOUSE_ROOF_DEFAULTS = {
  houseRoofType: "hip" as HouseRoofType,
  houseRoofPitch: 40,
  /** Gambrel and mansard: the pitch of the steep lower part. */
  houseRoofLowerPitch: 70,
  /** Gambrel and mansard: how far in the steep part reaches, in percent of the way from the eaves to the ridge. */
  houseRoofBreak: 25,
  /** Half-hip: how much of the gable the small end slope takes, in percent of the roof's height from the top. */
  houseRoofHip: 40,
  houseRoofOverhang: 4,
  /** The upright edge at the eaves: without one the roof would run out to a knife edge there. */
  houseRoofEdge: 1,
};

export type HouseRoofSettings = typeof HOUSE_ROOF_DEFAULTS;
export type HouseRoofNumberKey = Exclude<keyof HouseRoofSettings, "houseRoofType">;
export const HOUSE_ROOF_KEYS = Object.keys(HOUSE_ROOF_DEFAULTS) as (keyof HouseRoofSettings)[];

/** What each number may be asked for. A roof stretched by its handles can end up at a pitch beyond these. */
export const HOUSE_ROOF_LIMITS: Record<HouseRoofNumberKey, { min: number; max: number }> = {
  houseRoofPitch: { min: 1, max: 80 },
  houseRoofLowerPitch: { min: 1, max: 85 },
  houseRoofBreak: { min: 5, max: 90 },
  houseRoofHip: { min: 5, max: 95 },
  houseRoofOverhang: { min: 0, max: 200 },
  houseRoofEdge: { min: 0, max: 100 },
};
