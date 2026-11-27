import type { SahteSheets } from "../google/sheets.sahte";
import type { SahteTakvim } from "../google/takvim.sahte";
import { BAGLANTI_SEKME_AD } from "../sema/baglanti";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";

const GERCEK_DURUSMA = "asil.durusma@group.calendar.example.test";
const GERCEK_GOREV = "asil.gorev@group.calendar.example.test";

/**
 * Fake build only (`?sahte=takvim`): the office's real calendars attached read-only by rows of no office, named as Google
 * would name them, with hand entries for some of the upcoming hearings, so "Takvimleri değiştir" has something to show.
 */
export function sahteTakvimKatmani(f: SahteSheets, takvim: SahteTakvim): void {
  const sekme = BAGLANTI_SEKME_AD.takvim;
  const tablo = f.hucreler(SAHTE_BAGLANTI_DOSYASI, sekme) as string[][];
  [["ASIL", "duruşma", GERCEK_DURUSMA, "YOK"], ["ASIL", "görev", GERCEK_GOREV, "YOK"]].forEach( // katman: baslik-degil
    (r, i) => r.forEach((v, j) => f.elleYaz(SAHTE_BAGLANTI_DOSYASI, sekme, tablo.length + i + 1, j + 1, v)));
  const adlar = ["Deneme takvimi", "Deneme takvimi (görev)", "Başka büro takvimi"];
  [...new Set(tablo.slice(1).map((r) => String(r[2] ?? "")))].forEach((id, i) => takvim.adVer(id, adlar[i] ?? `Takvim ${i + 1}`));
  takvim.adVer(GERCEK_DURUSMA, "Büro duruşma takvimi");
  takvim.adVer(GERCEK_GOREV, "Büro yapılacaklar");
  const g = f.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR") as string[][]; // katman: baslik-degil
  const sutun = (ad: string) => (g[0] ?? []).indexOf(ad);
  const bugun = new Date().toISOString().slice(0, 10);
  const ileri = g.slice(1).flatMap((r) => {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(r[sutun("TARİH")] ?? "")); // katman: baslik-degil
    const gun = m ? `${m[3]}-${m[2]}-${m[1]}` : "";
    return gun >= bugun ? [{ gun, saat: String(r[sutun("SAAT")] ?? "") }] : []; // katman: baslik-degil
  });
  ileri.forEach((x, i) => {
    if (i % 2) return;
    const saatli = /^\d{2}:\d{2}$/.test(x.saat);
    takvim.elleEkle(GERCEK_DURUSMA, { baslik: "Duruşma (elle girildi)", yer: "", aciklama: "", katilimcilar: [], baslangic: saatli ? `${x.gun}T${x.saat}:00` : x.gun, bitis: saatli ? `${x.gun}T23:00:00` : x.gun, tumGun: !saatli });
  });
}
