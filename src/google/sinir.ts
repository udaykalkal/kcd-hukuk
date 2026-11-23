/** AYH is the client office folder YUCEAKTAS HUKUK. The program never writes there. */
export const AYH_KLASOR = "1O28PZQTGbDKwm_mi16WGuscpx9P7owEh";

/** KCD is the only office root the program may write under. */
export const KCD_KLASOR = "1SSCQseydx7ybQDIj0tQ-t6P6y_z80Hxk";

/** True only when the parent walk reaches KCD and never meets AYH. An empty walk is not enough. */
export function klasorYazilabilir(id: string, ebeveyn: readonly string[] = []): boolean {
  if (!id) return false;
  const zincir = [id, ...ebeveyn];
  if (zincir.includes(AYH_KLASOR)) return false;
  return id === KCD_KLASOR || ebeveyn.includes(KCD_KLASOR);
}
