import type { ListeDurumu } from "../../alan/dosya/sorgular";

const YINELENEN = "Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur.";

/** Unread copy stays. A repeated heading was read and is read-only. */
export function bosMetin(durum: ListeDurumu, okunmamis: string): string {
  return durum.durum === "salt_okunur" ? YINELENEN : okunmamis;
}
