/** How steeply the curve of `monotoneCubic` runs at each of its points. */
export function monotoneSlopes(xs: readonly number[], ys: readonly number[]) {
  const n = xs.length;
  const h = xs.slice(1).map((x, k) => x - xs[k]);
  const delta = h.map((step, k) => (ys[k + 1] - ys[k]) / step);
  if (n === 2) return [delta[0], delta[0]];
  const slopes = new Array<number>(n).fill(0);
  for (let k = 1; k < n - 1; k += 1) {
    if (delta[k - 1] * delta[k] <= 0) continue;
    const w1 = 2 * h[k] + h[k - 1];
    const w2 = h[k] + 2 * h[k - 1];
    slopes[k] = (w1 + w2) / (w1 / delta[k - 1] + w2 / delta[k]);
  }
  // The ends: a three-point estimate, kept from turning the curve back.
  const edge = (h0: number, h1: number, d0: number, d1: number) => {
    const d = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(d) !== Math.sign(d0)) return 0;
    if (Math.sign(d0) !== Math.sign(d1) && Math.abs(d) > Math.abs(3 * d0)) return 3 * d0;
    return d;
  };
  slopes[0] = edge(h[0], h[1], delta[0], delta[1]);
  slopes[n - 1] = edge(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  return slopes;
}

/**
 * A monotone cubic through (xs, ys) (Fritsch and Carlson, as PCHIP): it passes through every point and
 * never swings past two neighbours, so a section between two smaller ones does not bulge the body out
 * beyond them. Linear for two points.
 */
export function monotoneCubic(xs: readonly number[], ys: readonly number[]) {
  const n = xs.length;
  const h = xs.slice(1).map((x, k) => x - xs[k]);
  if (n === 2) return (x: number) => ys[0] + ((ys[1] - ys[0]) / h[0]) * (x - xs[0]);
  const slopes = monotoneSlopes(xs, ys);
  return (x: number) => {
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const t = (x - xs[k]) / h[k];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * slopes[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * slopes[k + 1];
  };
}
