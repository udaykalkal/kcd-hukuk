import type { ListeDurumu } from "../../alan/dosya/sorgular";

export const YINELENEN = "Bu liste yalnız görüntülenebilir; yönetici dosyanın düzenini düzeltince açılır.";

/** Unread copy stays. A repeated heading was read and is read-only. */
export function bosMetin(durum: ListeDurumu, okunmamis: string): string {
  return durum.durum === "salt_okunur" ? YINELENEN : okunmamis;
}
