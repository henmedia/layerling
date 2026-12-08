/**
 * The picture that travels with a design saved to the server by itself.
 *
 * It is normally taken from the view at that moment. Two things can be in the way. Behind the start page the editor
 * stays mounted but hidden, and a hidden view gives no picture (Discussion #2264): a change still waiting then was
 * tried again every 900 ms for as long as the start page stayed open, and never reached the server. And once the
 * editor is taken down for another design, the view on screen is that other design's: a picture asked for then went
 * to the server as the picture of the design just left. So the editor keeps the last picture it took of its own
 * design, and that one stands in whenever the view cannot be asked.
 */

/** A picture of a design that can be sent: a PNG data URL with something in it. */
export function isDesignPreview(picture: string | null | undefined): picture is string {
  return typeof picture === "string" && picture.startsWith("data:image/png;base64,") && picture.length > 100;
}

/** The last picture an editor took of its own design, with the design it shows. */
export type OwnDesignPreview = { projectId: string | null; picture: string };

/** The picture kept for this design, or none: one kept for another design is never used. */
export function ownDesignPreview(kept: OwnDesignPreview | null, projectId: string | null): string | null {
  return kept && kept.projectId === projectId && isDesignPreview(kept.picture) ? kept.picture : null;
}

/**
 * Which picture a save to the server takes, and whether to try again when there is none.
 *
 * `captured` is what the view gave just now ("" when it was hidden, gone, or not asked), `own` the picture kept from
 * before. Without either the save waits for the next round while the editor lives; an editor that is gone will never
 * have a view again, so it stops instead of asking for ever.
 */
export function serverSavePreview(captured: string | null | undefined, own: string | null | undefined, editorGone: boolean): { picture: string | null; retry: boolean } {
  if (isDesignPreview(captured)) return { picture: captured, retry: false };
  if (isDesignPreview(own)) return { picture: own, retry: false };
  return { picture: null, retry: !editorGone };
}
