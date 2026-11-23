import { liraMetni, type Kurus } from "../../cekirdek/para";
import { AAUT } from "../../sema/yazi";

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

const AAUT_TABLO = AAUT;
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

function ybVar(oran: number | undefined): oran is Yb {
  return typeof oran === "number" && Number.isSafeInteger(oran);
}

function tamSayi(n: number | null, alt: number): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= alt;
}

export interface ArabuluculukDeger {
  ucret: Kurus;
  paylar: Kurus[];
}

export type GecikmeKanunu = "6183" | "VUK" | "5510";

export interface AsgariDeger {
  fark: Kurus;
  kidemTavani: Kurus | null;
}

function paylastir(ucret: Kurus, taraf: number): Kurus[] {
  const taban = Math.floor(ucret / taraf);
  const kalan = ucret - taban * taraf;
  return Array.from({ length: taraf }, (_, i) => (taban + (i < kalan ? 1 : 0)) as Kurus);
}

function saatMetni(yuzde: number): string {
  const tam = Math.floor(Math.abs(yuzde) / 100);
  const kirik = String(Math.abs(yuzde) % 100)
    .padStart(2, "0")
    .replace(/0+$/, "");
  return kirik ? `${tam},${kirik}` : String(tam);
}

function ayMetni(yuzde: number): string {
  const tam = Math.trunc(Math.abs(yuzde) / 100);
  const kirik = String(Math.abs(yuzde) % 100).padStart(2, "0");
  return `${yuzde < 0 ? "-" : ""}${tam},${kirik}`;
}

function gecikmeAdi(kanun: GecikmeKanunu): string {
  if (kanun === "6183") return "6183 aylık oran";
  if (kanun === "VUK") return "VUK aylık oran";
  return "5510 aylık oran";
}

function iliski(sol: number, sag: number): ">" | "<" | "=" {
  if (sol > sag) return ">";
  if (sol < sag) return "<";
  return "=";
}

/** The larger of the table minimum and its rate on the dava değeri. */
export function aaut(deger: Kurus | null, maktu: Kurus | undefined, oran: number | undefined): HesapSonuc<Kurus> {
  if (!pozitifKurus(deger)) return hesapRed("tutar_gecersiz", { alanlar: ["deger"] });
  if (maktu === undefined || oran === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: AAUT_TABLO } });
  if (!kurusVar(maktu)) return hesapRed("tutar_gecersiz");
  if (!ybVar(oran)) return hesapRed("oran_gecersiz");
  const nispi = yuzdeAl(deger, oran);
  if (nispi === null) return hesapRed("tutar_gecersiz");
  const sonuc = (maktu > nispi ? maktu : nispi) as Kurus;
  return {
    ok: true,
    deger: sonuc,
    adimlar: [
      `Dava değeri ${tlMetni(deger)}.`,
      `Nispi oran ${yuzdeMetni(oran)}: ${tlMetni(nispi)} ${iliski(nispi, maktu)} maktu ${tlMetni(maktu)}. Sonuç ${tlMetni(sonuc)}.`,
    ],
  };
}

/** Fee is the larger of the minimum and the rate; the parties share it, and the kuruş remainder stays. */
export function arabuluculuk(
  tutar: Kurus | null,
  taraf: number | null,
  asgari: Kurus | undefined,
  oran: number | undefined,
): HesapSonuc<ArabuluculukDeger> {
  if (!pozitifKurus(tutar)) return hesapRed("tutar_gecersiz");
  if (!tamSayi(taraf, 1)) return hesapRed("taraf_gecersiz");
  if (asgari === undefined || oran === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: "Arabuluculuk ücreti" } });
  if (!kurusVar(asgari)) return hesapRed("tutar_gecersiz");
  if (!ybVar(oran)) return hesapRed("oran_gecersiz");
  const nispi = yuzdeAl(tutar, oran);
  if (nispi === null) return hesapRed("tutar_gecersiz");
  const ucret = (asgari > nispi ? asgari : nispi) as Kurus;
  const paylar = paylastir(ucret, taraf);
  const esit = paylar.every((p) => p === paylar[0]);
  const adimlar = [
    `Uzlaşı tutarı ${tlMetni(tutar)}. Nispi oran ${yuzdeMetni(oran)}: ${tlMetni(nispi)} ${iliski(nispi, asgari)} asgari ${tlMetni(asgari)}. Ücret ${tlMetni(ucret)}.`,
    `Paylar: ${paylar.map((p) => tlMetni(p)).join(", ")}.`,
  ];
  if (!esit) adimlar.push("Kuruş artığı ilk taraflara birer kuruş yazıldı.");
  return { ok: true, deger: { ucret, paylar }, adimlar };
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

/** Monthly rate times the number of months. `kanun` names the table row. */
export function gecikmeZammi(
  ana: Kurus | null,
  ay: number | null,
  kanun: GecikmeKanunu,
  oran: number | undefined,
): HesapSonuc<Kurus> {
  if (!pozitifKurus(ana)) return hesapRed("tutar_gecersiz");
  if (!tamSayi(ay, 1)) return hesapRed("ay_gecersiz");
  const ad = gecikmeAdi(kanun);
  if (oran === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: "Gecikme zammı", deger: ad } });
  if (!ybVar(oran)) return hesapRed("oran_gecersiz");
  const bilesik = oran * ay;
  if (!Number.isSafeInteger(bilesik)) return hesapRed("tutar_gecersiz");
  const zam = yuzdeAl(ana, bilesik);
  if (zam === null) return hesapRed("tutar_gecersiz");
  return {
    ok: true,
    deger: zam,
    adimlar: [`${ad} ${yuzdeMetni(oran)}, ${ay} ay.`, `${tlMetni(ana)} üzerinden ${yuzdeMetni(bilesik)} = ${tlMetni(zam)}.`],
  };
}

/** Koşullu salıverilme, in hundredths of a month. Never rounded to a whole month. */
export function infaz(ay: number | null, oran: number | undefined): HesapSonuc<number> {
  if (!tamSayi(ay, 1)) return hesapRed("ay_gecersiz");
  if (oran === undefined) return hesapRed("resmi_deger_yok", { p: { tablo: "İnfaz · koşullu salıverilme" } });
  if (!ybVar(oran)) return hesapRed("oran_gecersiz");
  const yuzdeAy = yarimUzak(BigInt(ay) * BigInt(oran), 1_000n);
  if (yuzdeAy === null) return hesapRed("ay_gecersiz");
  return {
    ok: true,
    deger: yuzdeAy,
    adimlar: [
      `Ceza ${ay} ay. Koşullu salıverilme oranı ${yuzdeMetni(oran)}.`,
      "Oran suçun türüne bağlıdır. Denetimli serbestlik ayrıdır.",
      `Koşullu salıverilme ${ayMetni(yuzdeAy)} ay.`,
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
