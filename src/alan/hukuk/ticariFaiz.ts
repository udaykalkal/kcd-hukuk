import { tarihOku } from "../../cekirdek/tarih";
import type { FaizSatiri } from "./faiz";

/** Article 1 as amended by 7589 m.10. Require a saved effective rate for
 * every new statutory period that intersects [bas, bit). */
export function yasalFaizDonemleri(bas: string, bit: string, rows: readonly FaizSatiri[]): { oranlar: FaizSatiri[] } | { hata: string } {
  const ilk = "2026-07-31"; // yil-izinli: first period of the current commercial-interest rule: a legal date, later periods are computed
  const basGun = tarihOku(bas);
  const bitGun = tarihOku(bit);
  if (!basGun.ok || !bitGun.ok) return { hata: "Faiz tarihlerini kontrol edin." };
  const oranlar = new Map<string, number>();
  for (const row of rows) {
    const gun = tarihOku(row.a);
    if (!gun.ok || !Number.isSafeInteger(row.b) || row.b < 0) return { hata: "Yasal faiz tablosunda geçersiz tarih veya oran var." };
    const tarih = gun.deger;
    if (tarih > ilk && !/-(01|07)-01$/.test(tarih)) continue;
    if (oranlar.has(tarih) && oranlar.get(tarih) !== row.b) return { hata: `${tarih} için çelişkili yasal faiz oranlarını kontrol edin.` };
    oranlar.set(tarih, row.b);
  }
  const basYil = Number(basGun.deger.slice(0, 4));
  const bitYil = Number(bitGun.deger.slice(0, 4));
  for (let yil = Math.max(2026, basYil); yil <= bitYil && basGun.deger < bitGun.deger; yil++) { // yil-izinli: the rule starts in that year (legal date); later years are computed
    const donemler = yil === 2026 ? [ilk] : [`${yil}-01-01`, `${yil}-07-01`]; // yil-izinli: the rule starts in that year (legal date); later years are computed
    for (const gun of donemler) {
      const son = gun.endsWith("-01-01") ? `${yil}-07-01` : `${yil + 1}-01-01`;
      if (gun < bitGun.deger && basGun.deger < son && !oranlar.has(gun)) {
        return { hata: `${gun} için 3095 m.1 yasal faiz oranı eksik. Resmî tabloları açıp dönem oranını doğrulayarak kaydedin.` };
      }
    }
  }
  return { oranlar: Array.from(oranlar, ([a, b]) => ({ a, b })) };
}

/** 3095 m.2/2. The office table contains approved effective half-year rates;
 * intervening raw TCMB announcement dates in older tables are not statutory periods.
 * Interest is calculated on [bas, bit), consistent with faizHesapla. */
export function ticariTemerrutDonemleri(bas: string, bit: string, avans: readonly FaizSatiri[], yasal: readonly FaizSatiri[]): { oranlar: FaizSatiri[] } | { hata: string } {
  if (!tarihOku(bas).ok || !tarihOku(bit).ok || bit < bas) return { hata: "Faiz tarihlerini kontrol edin." };
  if (bas < "2000-01-01") return { hata: "1 Ocak 2000 öncesi için ilgili dönemin temerrüt faizi hükmü ayrıca incelenmelidir." };
  const tablo = (rows: readonly FaizSatiri[], yariyil: boolean) => {
    const degerler = new Map<string, number>();
    for (const row of rows) {
      const gun = tarihOku(row.a);
      if (!gun.ok || !Number.isSafeInteger(row.b) || row.b < 0) return null;
      if (yariyil && !/-(01|07)-01$/.test(gun.deger)) continue;
      if (degerler.has(gun.deger) && degerler.get(gun.deger) !== row.b) return null;
      degerler.set(gun.deger, row.b);
    }
    return degerler;
  };
  const yariyillar = tablo(avans, true);
  const yasalSecim = yasalFaizDonemleri(bas, bit, yasal);
  if ("hata" in yasalSecim) return yasalSecim;
  const tabanlar = tablo(yasalSecim.oranlar, false);
  if (!yariyillar || !tabanlar) return { hata: "Faiz tablosunda geçersiz veya çelişkili satır var. Resmî tabloları kontrol edin." };
  const tarihler = new Set([bas]);
  for (const gun of tabanlar.keys()) if (bas < gun && gun < bit) tarihler.add(gun);
  for (let yil = Number(bas.slice(0, 4)); yil <= Number(bit.slice(0, 4)); yil++) {
    for (const ay of ["01", "07"]) {
      const gun = `${yil}-${ay}-01`;
      if (bas < gun && gun < bit) tarihler.add(gun);
    }
  }
  const tabanGunu = [...tabanlar.keys()].sort().reverse();
  const oranlar: FaizSatiri[] = [];
  for (const gun of [...tarihler].sort()) {
    const yariyil = gun.slice(0, 4) + (gun.slice(5, 7) < "07" ? "-01-01" : "-07-01");
    const oran = yariyillar.get(yariyil);
    if (oran === undefined) return { hata: `${yariyil} için 3095 m.2 yarıyıl oranı eksik. Resmî tablolardan doğrulanmış 1 Ocak ve 1 Temmuz satırlarını girin.` };
    const taban = tabanGunu.find((a) => a <= gun);
    if (!taban) return { hata: `${gun} için yasal faiz tablosunda geçerli oran eksik. 3095 m.1 oranını girin.` };
    const b = Math.max(oran, tabanlar.get(taban)!);
    if (oranlar.at(-1)?.b !== b) oranlar.push({ a: gun, b });
  }
  return { oranlar };
}
