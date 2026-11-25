import { liraMetni, type Kurus } from "../../cekirdek/para";

/** Rates are yüzde binde: 38% = 38 000. At most three decimals, so the value is an integer. */
export type Yb = number & { readonly __b: "yb" };

export type HesapKodu =
  | "tutar_gecersiz"
  | "resmi_deger_yok"
  | "oran_gecersiz"
  | "taraf_gecersiz"
  | "saat_gecersiz"
  | "ay_gecersiz"
  | "tarih_gecersiz"
  | "tarih_sirasi"
  | "oran_oncesi";

export interface HesapRed {
  ok: false;
  kod: HesapKodu;
  alanlar?: string[];
  p?: Record<string, string>;
}

export type HesapSonuc<T> = { ok: true; deger: T; adimlar: string[] } | HesapRed;

const SINIR = BigInt(Number.MAX_SAFE_INTEGER);

export function hesapRed(kod: HesapKodu, ek?: { alanlar?: string[]; p?: Record<string, string> }): HesapRed {
  if (ek?.alanlar && ek.p) return { ok: false, kod, alanlar: ek.alanlar, p: ek.p };
  if (ek?.alanlar) return { ok: false, kod, alanlar: ek.alanlar };
  if (ek?.p) return { ok: false, kod, p: ek.p };
  return { ok: false, kod };
}

/** Half away from zero. The fraction is formed exactly and rounded once. */
export function yarimUzak(pay: bigint, payda: bigint): number | null {
  if (payda <= 0n) return null;
  const negatif = pay < 0n;
  const mutlak = negatif ? -pay : pay;
  const sonuc = mutlak / payda + (mutlak % payda * 2n >= payda ? 1n : 0n);
  const isaretli = negatif ? -sonuc : sonuc;
  if (isaretli > SINIR || isaretli < -SINIR) return null;
  return Number(isaretli);
}

/** `round(k × yb / 100 000)`, once, half away from zero. */
export function yuzdeAl(k: Kurus, yb: number): Kurus | null {
  if (!Number.isSafeInteger(k) || !Number.isSafeInteger(yb)) return null;
  const sonuc = yarimUzak(BigInt(k) * BigInt(yb), 100_000n);
  return sonuc === null ? null : (sonuc as Kurus);
}

/** "%24", "%36,5", "%66,667". Trailing zeros are dropped; nothing is rounded. */
export function yuzdeMetni(yb: number): string {
  const negatif = yb < 0;
  const mutlak = Math.abs(yb);
  const tam = Math.floor(mutlak / 1000);
  const kirik = String(mutlak % 1000)
    .padStart(3, "0")
    .replace(/0+$/, "");
  return `${negatif ? "-" : ""}%${kirik ? `${tam},${kirik}` : tam}`;
}

export function tlMetni(tutar: Kurus): string {
  return `${liraMetni(tutar)} TL`;
}

function pozitifKurus(tutar: number | null): tutar is Kurus {
  return typeof tutar === "number" && Number.isSafeInteger(tutar) && tutar > 0;
}

function kurusVar(tutar: number | undefined): tutar is Kurus {
  return typeof tutar === "number" && Number.isSafeInteger(tutar) && tutar >= 0;
}

function tamSayi(n: number | null, alt: number): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= alt;
}

export interface AsgariDeger {
  fark: Kurus;
  kidemTavani: Kurus | null;
}

function saatMetni(yuzde: number): string {
  const tam = Math.floor(Math.abs(yuzde) / 100);
  const kirik = String(Math.abs(yuzde) % 100)
    .padStart(2, "0")
    .replace(/0+$/, "");
  return kirik ? `${tam},${kirik}` : String(tam);
}

/** Taban plus hours (in hundredths) times the hourly fee. */
export function bilirkisi(
  saatYuzde: number | null,
  taban: Kurus | undefined,
  saatUcreti: Kurus | undefined,
): HesapSonuc<Kurus> {
  if (!tamSayi(saatYuzde, 1)) return hesapRed("saat_gecersiz");
  if (taban === undefined || saatUcreti === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: "Bilirkişi ücreti" } });
  if (!kurusVar(taban) || !kurusVar(saatUcreti)) return hesapRed("tutar_gecersiz");
  const saatTutari = yarimUzak(BigInt(saatYuzde) * BigInt(saatUcreti), 100n);
  if (saatTutari === null) return hesapRed("tutar_gecersiz");
  const toplamSayi = taban + saatTutari;
  if (!Number.isSafeInteger(toplamSayi)) return hesapRed("tutar_gecersiz");
  const toplam = toplamSayi as Kurus;
  return {
    ok: true,
    deger: toplam,
    adimlar: [
      `Taban ücret ${tlMetni(taban)}.`,
      `${saatMetni(saatYuzde)} saat × ${tlMetni(saatUcreti)} = ${tlMetni(saatTutari as Kurus)}.`,
      `Toplam ${tlMetni(toplam)}.`,
    ],
  };
}

/** A typed gross wage against the table minimum, with the kıdem tavanı beside it when the table has one. */
export function asgariUcret(
  brut: Kurus | null,
  asgari: Kurus | undefined,
  kidemTavani?: Kurus,
): HesapSonuc<AsgariDeger> {
  if (!pozitifKurus(brut)) return hesapRed("tutar_gecersiz");
  if (asgari === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: "Asgari ücret" } });
  if (!kurusVar(asgari)) return hesapRed("tutar_gecersiz");
  if (kidemTavani !== undefined && !kurusVar(kidemTavani)) return hesapRed("tutar_gecersiz");
  const fark = (brut - asgari) as Kurus;
  const farkSatiri =
    fark >= 0
      ? `${tlMetni(fark)} üzerinde.`
      : `${tlMetni((-fark) as Kurus)} altında; yasal alt sınırın altında kalıyor.`;
  return {
    ok: true,
    deger: { fark, kidemTavani: kidemTavani ?? null },
    adimlar: [
      `Brüt ücret ${tlMetni(brut)}. Asgari ücret ${tlMetni(asgari)}. Fark ${farkSatiri}`,
      kidemTavani === undefined ? "Kıdem tazminatı tavanı tabloda yok." : `Kıdem tazminatı tavanı ${tlMetni(kidemTavani)}.`,
    ],
  };
}
