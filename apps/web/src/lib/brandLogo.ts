export const BRAND_LOGO_DEFAULT = "/assets/layerling/layerling-logo.svg";
export const BRAND_LOGO_XMAS = "/assets/layerling/layerling-logo-xmas.svg";
export const BRAND_LOGO_NEWYEAR = "/assets/layerling/layerling-logo-newyear.svg";

/** True on New Year's Eve (Dec 31) and New Year's Day (Jan 1) in local browser time. */
export function isNewYear(now: Date = new Date()): boolean {
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && day === 31) || (month === 0 && day === 1);
}

/** True from Dec 1 through Dec 30 in local browser time. */
export function isChristmasSeason(now: Date = new Date()): boolean {
  return now.getMonth() === 11 && now.getDate() <= 30;
}

export function getBrandLogoSrc(now: Date = new Date()): string {
  if (isNewYear(now)) return BRAND_LOGO_NEWYEAR;
  if (isChristmasSeason(now)) return BRAND_LOGO_XMAS;
  return BRAND_LOGO_DEFAULT;
}

/**
 * Runs at the start of <body> (once <head> has been parsed) so the browser tab
 * favicon switches to the seasonal SVG at runtime (Dec 1–30 Christmas tree,
 * Dec 31–Jan 1 fireworks), independent of the static export build date and
 * without colliding with the cached default logo.
 */
export const BRAND_LOGO_FAVICON_BOOT_SCRIPT =
  `(function(){try{var n=new Date(),m=n.getMonth(),d=n.getDate(),h=(m===11&&d===31)||(m===0&&d===1)?"${BRAND_LOGO_NEWYEAR}":m===11?"${BRAND_LOGO_XMAS}":"";if(!h)return;var links=document.querySelectorAll('link[rel="icon"][type="image/svg+xml"]');for(var i=0;i<links.length;i++){links[i].setAttribute("href",h);}}catch(_){}})();`;
