import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { KagitDosya } from "../../../alan/belge/sorgular";

export function kagitDosyasi(tur: DosyaTur, satir: Record<string, string>): KagitDosya {
  return {
    tur,
    kayitNo: satir.kayit ?? "",
    merci: satir.merci ?? "",
    esas: satir.esas ?? "",
    konu: satir.konu ?? "",
    muvekkil: satir.muvekkil ?? "",
    sifat: satir.sifat ?? "",
    karsi: satir.karsi ?? "",
    sorumlu: satir.sorumlu ?? "",
  };
}

export function agentDosyasi(d: KagitDosya) {
  return {
    kayitNo: d.kayitNo,
    muvekkil: d.muvekkil,
    tur: d.tur,
    karsi: d.karsi,
    mahkeme: d.merci,
    esas: d.esas,
    konu: d.konu,
    sifat: d.sifat,
  };
}
