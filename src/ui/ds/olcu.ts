/** Phone width (below 600) uses the bottom bar. 600 and up keep the side rail. */
export function altCubuk(genislik: number): boolean {
  return genislik < 600;
}
