import type { FaizDonemGirdisi, ResmiGirdi } from "../../../servis/hesapla";

type ResmiHucre = Exclude<keyof ResmiGirdi, "yasalSatirlar" | "ticariSatirlar" | "ttkSatirlar">;

/** A new table object. The Hukuk screen holds the only copy. */
export function hucreYaz(tablo: ResmiGirdi, alan: ResmiHucre, deger: string): ResmiGirdi {
  return { ...tablo, [alan]: deger };
}

export function satirlarYaz(tablo: ResmiGirdi, tur: "yasal" | "ticari" | "ttk", satirlar: FaizDonemGirdisi[]): ResmiGirdi {
  const ilk = satirlar[0];
  const gun = tur === "ticari" ? "ticariGun" : tur === "ttk" ? "ttkGun" : "yasalGun";
  const oran = tur === "ticari" ? "ticariOran" : tur === "ttk" ? "ttkOran" : "yasalOran";
  const liste = tur === "ticari" ? "ticariSatirlar" : tur === "ttk" ? "ttkSatirlar" : "yasalSatirlar";
  return { ...tablo, [liste]: satirlar, [gun]: ilk?.gun ?? "", [oran]: ilk?.oran ?? "" };
}
