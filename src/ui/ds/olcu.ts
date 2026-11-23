/** Phone width uses the bottom bar. 720 stays the side rail (kabuk.md §3, KB-1). */
export function altCubuk(genislik: number): boolean {
  return genislik < 720;
}
