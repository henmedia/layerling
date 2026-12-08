export const BRAND_LOGO_DEFAULT = "/assets/layerling/layerling-logo.svg";
export const BRAND_LOGO_XMAS = "/assets/layerling/layerling-logo-xmas.svg";

/** True during all of December (local browser time: Dec 1 through Dec 31). */
export function isDecember(now: Date = new Date()): boolean {
  return now.getMonth() === 11;
}

export function getBrandLogoSrc(now: Date = new Date()): string {
  return isDecember(now) ? BRAND_LOGO_XMAS : BRAND_LOGO_DEFAULT;
}

/**
 * Runs at the start of <body> (once <head> has been parsed) so the browser tab
 * favicon switches to the separate December SVG at runtime, independent of the
 * static export build date and without colliding with the cached default logo.
 */
export const BRAND_LOGO_FAVICON_BOOT_SCRIPT =
  `(function(){try{if(new Date().getMonth()!==11)return;var links=document.querySelectorAll('link[rel="icon"][type="image/svg+xml"]');for(var i=0;i<links.length;i++){links[i].setAttribute("href","${BRAND_LOGO_XMAS}");}}catch(_){}})();`;
