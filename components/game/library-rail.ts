/** Stop shrinking the covers once the catalog fills one page. */
export const RAIL_PAGE_SIZE = 12;

/**
 * The rail and the 16:9 player share a row. A wider rail shortens the
 * player, so solve for the width that makes the covers and their gaps
 * exactly as tall as the player plus its caption, less the paging button.
 * Choose the largest covers that leave the player at least 64% of the row
 * including the gap.
 */
export function coverGrid(
  count: number,
  width: number,
  columnGap: number,
  below: number,
  gap: number,
) {
  const n = Math.min(count, RAIL_PAGE_SIZE);
  let best: { width: number; cols: number; cover: number } | undefined;
  for (let cols = 1; cols <= Math.min(n, 6); cols++) {
    const rows = Math.ceil(n / cols);
    const k = cols / rows;
    const railWidth =
      (k * ((width - columnGap) * (9 / 16) + below - (rows - 1) * gap) +
        (cols - 1) * gap) /
      (1 + k * (9 / 16));
    const cover = (railWidth - (cols - 1) * gap) / cols;
    if (railWidth > width * 0.36 || cover <= 0) continue;
    if (!best || cover > best.cover) best = { width: railWidth, cols, cover };
  }
  return best;
}
