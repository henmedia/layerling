/**
 * Lightweight constants shared with the start page and update banners without pulling the full
 * `.lyl` project packer and geometry importers into the initial client bundle.
 */
export const LYL_CREATED_WITH_VERSION = "2.1.0";
export const LYL_MEDIA_TYPE = "application/vnd.layerling.project+zip";
/** The longest side in mm a body of a design may have: a package with a larger one does not open. */
export const LYL_MAX_DIMENSION = 1e9;
export const LYL_THUMBNAIL_FILE = "thumbnail.png";
/** The picture files an import takes (pictureIcon.ts reads them); here so the start page's file dialog needs no tracer. */
export const PICTURE_FILE_ACCEPT = ".png,.jpg,.jpeg,image/png,image/jpeg";
