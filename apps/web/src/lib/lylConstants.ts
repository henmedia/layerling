/**
 * Lightweight constants shared with the start page and update banners without pulling the full
 * `.lyl` project packer and geometry importers into the initial client bundle.
 */
export const LYL_CREATED_WITH_VERSION = "1.199.0";
export const LYL_MEDIA_TYPE = "application/vnd.layerling.project+zip";
export const LYL_THUMBNAIL_FILE = "thumbnail.png";
/** The picture files an import takes (pictureIcon.ts reads them); here so the start page's file dialog needs no tracer. */
export const PICTURE_FILE_ACCEPT = ".png,.jpg,.jpeg,image/png,image/jpeg";
