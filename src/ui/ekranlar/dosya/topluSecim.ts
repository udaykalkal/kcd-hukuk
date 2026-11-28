import type { Satir } from "../../../alan/dosya/sorguListe";

/**
 * The ticked files a bulk change would alter: a file that already has every chosen value is not sent, so the button counts
 * what will really be written. With nothing chosen yet, the ticked files.
 */
export function degisecekler(kayitlar: readonly Satir[], secili: ReadonlySet<string>, sorumlu: string, durum: string): string[] {
  const secilenler = kayitlar.filter((r) => secili.has(r.kayit ?? ""));
  const degisir = (r: Satir) => (!sorumlu && !durum) || (sorumlu !== "" && (r.sorumlu ?? "") !== sorumlu) || (durum !== "" && (r.durum ?? "") !== durum);
  return secilenler.filter(degisir).map((r) => r.kayit as string);
}
