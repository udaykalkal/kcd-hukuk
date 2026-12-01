import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { YeniOn } from "../../app/yeniBaglam";

/** One way a file can go on: the label the lawyer reads and what the new file's form starts with. */
export interface DevamYolu {
  etiket: string;
  on: YeniOn;
}

/** The side a client holds in the next kind of file; a side the old file does not record is carried as none (never guessed). */
const TARAF_DONUSUMU: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  // mediation → lawsuit
  "arabuluculuk>dava": { başvurucu: "Davacı", "karşı taraf": "Davalı", başvurulan: "Davalı", davacı: "Davacı", davalı: "Davalı" },
  // lawsuit → enforcement
  "dava>icra": { davacı: "Alacaklı", davalı: "Borçlu" },
  // enforcement → objection-annulment lawsuit
  "icra>dava": { alacaklı: "Davacı", borçlu: "Davalı" },
  // investigation → criminal case
  "sorusturma>dava": { müşteki: "Katılan", mağdur: "Katılan", "suçtan zarar gören": "Katılan", şüpheli: "Sanık" },
  // enforcement → enforcement-criminal complaint
  "icra>sorusturma": { alacaklı: "Müşteki", borçlu: "Şüpheli" },
};

const kucuk = (s: string): string => s.trim().toLocaleLowerCase("tr");

/**
 * The paths a file can go on by, by what it is: mediation → lawsuit; lawsuit → enforcement on the judgment, or the appeal stage;
 * enforcement → the objection-annulment lawsuit, or the enforcement-criminal complaint; investigation → criminal case. The person
 * picks one and may change everything in the form.
 */
const YOLLAR: Record<DosyaTur, readonly { etiket: string; tur: DosyaTur; konu: (onceki: string) => string }[]> = {
  arabuluculuk: [{ etiket: "Dava aç (arabuluculuk sonrası)", tur: "dava", konu: (k) => k }],
  dava: [
    { etiket: "İlamlı icra takibi", tur: "icra", konu: () => "İlamlı icra takibi" },
    { etiket: "İstinaf / temyiz takibi", tur: "dava", konu: (k) => (k ? `İstinaf / temyiz: ${k}` : "İstinaf / temyiz") },
  ],
  icra: [
    { etiket: "İtirazın iptali davası", tur: "dava", konu: () => "İtirazın iptali" },
    { etiket: "İcra ceza soruşturması", tur: "sorusturma", konu: () => "İcra ceza" },
  ],
  sorusturma: [{ etiket: "Ceza davası", tur: "dava", konu: (k) => k }],
};

/**
 * "Devam dosyası aç": every path of the file, each with what the new file starts with: the same client, other side and lawyer, the
 * subject, the previous court and number (for the lawyer to read; the new court is a new one), and the side the client holds now.
 */
export function devamYollari(tur: DosyaTur, satir: Readonly<Record<string, string>>, muvekkilNo: string): DevamYolu[] {
  const { karsi, sorumlu, kayit, merci, esas, konu, sifat } = satir;
  return YOLLAR[tur].map((y) => {
    const yeniKonu = y.konu((konu ?? "").trim());
    const taraf = sifat ? TARAF_DONUSUMU[`${tur}>${y.tur}`]?.[kucuk(sifat)] : undefined;
    return {
      etiket: y.etiket,
      on: {
        tur: y.tur,
        ...(muvekkilNo ? { muvekkil: muvekkilNo } : {}),
        ...(karsi ? { karsi } : {}),
        ...(sorumlu ? { sorumlu } : {}),
        devam: kayit ?? "",
        ...(yeniKonu ? { konu: yeniKonu } : {}),
        ...(merci ? { oncekiMerci: merci } : {}),
        ...(esas ? { oncekiEsas: esas } : {}),
        ...(konu ? { oncekiKonu: konu } : {}),
        ...(taraf ? { taraf } : {}),
      },
    };
  });
}

/** The first path of a file (what the one-path button used to open). */
export function devamBilgisi(tur: DosyaTur, satir: Readonly<Record<string, string>>, muvekkilNo: string): YeniOn {
  return (devamYollari(tur, satir, muvekkilNo)[0] as DevamYolu).on;
}
