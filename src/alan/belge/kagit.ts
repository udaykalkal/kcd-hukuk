import { tarihOku } from "../../cekirdek/tarih";
import { red, tamam, type Sonuc } from "../../cekirdek/yanit";
import { KANALLAR, TARAF } from "../../sema/yazi";
import { gorunenEsas, gorunenTaraf } from "../yazim";
import type { Atif } from "./emsal";
import { metinDegistirDuz, metinDegistirKoru, type BicimAlanlari } from "./bicim";
import { sablonKalibi } from "./sablonUyum";

export const SABLONLAR = ["Dilekçe", "Sözleşme", "Talep", "İhtarname", "Şablonsuz"] as const;
export type Sablon = (typeof SABLONLAR)[number];

export { KANALLAR };
export type Kanal = (typeof KANALLAR)[number];

export type DosyaTuru = "dava" | "icra" | "sorusturma" | "arabuluculuk";

export interface KagitDosya {
  tur: DosyaTuru;
  kayitNo: string;
  merci: string;
  esas: string;
  konu: string;
  muvekkil: string;
  sifat: string;
  karsi: string;
  sorumlu: string;
}

export interface Paragraf extends BicimAlanlari {
  id: string;
  rol: "baslik" | "taraf" | "bolum" | "madde" | "govde" | "ek" | "imza";
  /** The plain text. When `parcalar` (inline runs) is present, the runs joined are this text. */
  metin: string;
  /** Set when the lawyer chose the style: the exported file then uses `rol` instead of guessing it from the text. */
  rolSecildi?: true;
}

export interface Surum {
  no: number;
  kim: string;
  ne: string;
  zaman: string;
}

export interface Gonderim {
  kanal: Kanal;
  tarih: string;
  /** The evrak no the lawyer noted with the mark, if any. */
  evrakNo?: string;
}

export interface Oneri {
  paragrafId: string;
  eski: string;
  yeni: string;
  talimat: string;
  /** Set when the Agent wrote the proposal: the model that answered ("" when it did not say). */
  model?: string;
}

export interface Taslak {
  id: string;
  dosyaNo: string;
  ad: string;
  sablon: Sablon;
  talimat: string;
  paragraflar: Paragraf[];
  surumler: Surum[];
  gonderim?: Gonderim;
  oneri?: Oneri;
  /** The last file this draft was saved to in Drive. */
  drive?: { no: number; url: string; ad: string };
  /** When the draft was last changed on this device and not yet saved to Drive (a clock text, for the status chip). */
  degisti?: string;
  /** The template this draft came from (fixed text with the open parts marked), for the "Şablona uygun" check. Absent for a draft without a şablon. */
  kalip?: { id: string; rol: Paragraf["rol"]; metin: string }[];
  /** The decisions cited in the draft, for the Atıf kontrolü (docs/KURULUM-VE-BAKIM.md §4i A 6). */
  atiflar?: Atif[];
}

export function bosluk(etiket: string): string {
  return `[DOLDURULACAK: ${etiket}]`;
}

function dolu(deger: string, etiket: string): string {
  const t = deger.trim();
  return t || bosluk(etiket);
}

function karsiTarafta(sifat: string): boolean {
  const s = sifat.toLocaleLowerCase("tr");
  return s.includes("davalı") || s.includes("borçlu") || s.includes("şüpheli");
}

function taraflar(d: KagitDosya): { bir: string; iki: string; unvan: string; adBir: string; adIki: string } {
  const ters = karsiTarafta(d.sifat);
  const biz = dolu(gorunenTaraf(d.muvekkil), "müvekkil");
  const karsi = dolu(gorunenTaraf(d.karsi), "karşı taraf");
  if (d.tur === "icra") {
    return ters
      ? { bir: TARAF.alacakli, iki: TARAF.borclu, unvan: "Borçlu vekili", adBir: karsi, adIki: biz }
      : { bir: TARAF.alacakli, iki: TARAF.borclu, unvan: "Alacaklı vekili", adBir: biz, adIki: karsi };
  }
  if (d.tur === "sorusturma") {
    return ters
      ? { bir: TARAF.musteki, iki: TARAF.supheli, unvan: "Şüpheli vekili", adBir: karsi, adIki: biz }
      : { bir: TARAF.musteki, iki: TARAF.supheli, unvan: "Müşteki vekili", adBir: biz, adIki: karsi };
  }
  if (d.tur === "arabuluculuk") {
    return ters
      ? { bir: TARAF.karsi, iki: TARAF.basvuran, unvan: "Karşı taraf vekili", adBir: karsi, adIki: biz }
      : { bir: TARAF.basvuran, iki: TARAF.karsi, unvan: "Başvuran vekili", adBir: biz, adIki: karsi };
  }
  return ters
    ? { bir: TARAF.davaci, iki: TARAF.davali, unvan: "Davalı vekili", adBir: karsi, adIki: biz }
    : { bir: TARAF.davaci, iki: TARAF.davali, unvan: "Davacı vekili", adBir: biz, adIki: karsi };
}

function mahkeme(d: KagitDosya): string {
  const merci = d.merci.trim();
  if (!merci) {
    const etiket = d.tur === "icra" ? "icra dairesi" : d.tur === "sorusturma" ? "savcılık" : d.tur === "arabuluculuk" ? "arabuluculuk bürosu" : "mahkeme";
    return bosluk(etiket);
  }
  const buyuk = merci.toLocaleUpperCase("tr");
  if (/['’]N[EA]$/.test(buyuk)) return buyuk;
  return buyuk + (d.tur === "sorusturma" ? "’NA" : "’NE");
}

function baslik(talimat: string): string {
  const t = talimat.trim();
  const kok = t || "Yeni belge";
  return kok.replace(/^./u, (c) => c.toLocaleUpperCase("tr")).slice(0, 60);
}

/** The paper for one unsaved draft. Missing facts stay as gap markers. */
export function kagitKur(id: string, dosya: KagitDosya, sablon: Sablon, talimat: string, zaman: string, kim: string): Taslak {
  const taraf = taraflar(dosya);
  const a1 = `1. ${bosluk("açıklama")}`;
  const paragraflar: Paragraf[] = [
    { id: "mahkeme", rol: "baslik", metin: mahkeme(dosya) },
    { id: "dosya", rol: "taraf", metin: `DOSYA NO: ${dolu(gorunenEsas(dosya.esas), "dosya no")}` },
    { id: "taraf1", rol: "taraf", metin: `${taraf.bir}: ${taraf.adBir}` },
    { id: "vekil", rol: "taraf", metin: `VEKİLİ: ${dolu(dosya.sorumlu, "vekil")}` },
    { id: "taraf2", rol: "taraf", metin: `${taraf.iki}: ${taraf.adIki}` },
    { id: "konu", rol: "taraf", metin: `KONU: ${dolu(dosya.konu, "konu")}` },
    { id: "acik", rol: "bolum", metin: TARAF.aciklamalar },
    { id: "a1", rol: "madde", metin: a1 },
    { id: "a2", rol: "madde", metin: `2. ${bosluk("açıklama")}` },
    { id: "a3", rol: "madde", metin: `3. ${bosluk("ilgili tarih")}` },
    { id: "sonuc-b", rol: "bolum", metin: TARAF.sonuc },
    { id: "sonuc", rol: "govde", metin: bosluk("sonuç ve istem") },
    { id: "imza", rol: "imza", metin: `${taraf.unvan}\n${dolu(dosya.sorumlu, "vekil")}` },
  ];
  const taslak: Taslak = {
    id,
    dosyaNo: dosya.kayitNo,
    ad: baslik(talimat),
    sablon,
    talimat: talimat.trim(),
    paragraflar,
    surumler: [{ no: 1, kim, ne: sablon === "Şablonsuz" ? "İlk taslak · şablonsuz" : `İlk taslak · ${sablon}`, zaman }],
  };
  if (sablon !== "Şablonsuz") taslak.kalip = sablonKalibi(paragraflar).map((k) => ({ id: k.id, rol: k.rol as Paragraf["rol"], metin: k.metin }));
  if (talimat.trim()) taslak.oneri = { paragrafId: "a1", eski: a1, yeni: talimat.trim(), talimat: talimat.trim() };
  return taslak;
}

export function alanlar(taslak: Taslak): string[] {
  const gorulen = new Set<string>();
  const sira: string[] = [];
  for (const p of taslak.paragraflar) {
    for (const m of p.metin.matchAll(/\[DOLDURULACAK:\s*([^\]]+)\]/g)) {
      const etiket = (m[1] ?? "").trim();
      if (!etiket || gorulen.has(etiket)) continue;
      gorulen.add(etiket);
      sira.push(etiket);
    }
  }
  return sira;
}

export function paragrafHedefi(paragraflar: readonly Paragraf[], talimat: string): string {
  const f = talimat.toLocaleLowerCase("tr");
  const maddeler = paragraflar.filter((p) => p.rol === "madde");
  if (/ilk|birinci|\b1\b/.test(f) && maddeler[0]) return maddeler[0].id;
  if (/ikinci|\b2\b/.test(f) && maddeler[1]) return maddeler[1].id;
  if (/üçüncü|ucuncu|\b3\b/.test(f) && maddeler[2]) return maddeler[2].id;
  if (/sonuç|sonuc|istem/.test(f)) return paragraflar.find((p) => p.id === "sonuc")?.id ?? maddeler[0]?.id ?? "";
  return maddeler[0]?.id ?? paragraflar[0]?.id ?? "";
}

export function oneriKoy(taslak: Taslak, talimat: string): Taslak {
  const yeni = talimat.trim();
  if (!yeni) return taslak;
  const paragrafId = paragrafHedefi(taslak.paragraflar, yeni);
  const eski = taslak.paragraflar.find((p) => p.id === paragrafId)?.metin ?? "";
  return { ...taslak, oneri: { paragrafId, eski, yeni, talimat: yeni } };
}

export function oneriSil(taslak: Taslak): Taslak {
  const { oneri, ...kalan } = taslak;
  void oneri;
  return kalan;
}

/** Uygula keeps the lawyer's sentence as the next in-memory version. */
export function uygula(taslak: Taslak, kim: string, zaman: string): Taslak {
  const oneri = taslak.oneri;
  if (!oneri) return taslak;
  const paragraflar = taslak.paragraflar.map((p) => (p.id === oneri.paragrafId ? metinDegistirDuz(p, oneri.yeni) : p));
  const no = (taslak.surumler[0]?.no ?? 0) + 1;
  const { oneri: _birak, ...kalan } = taslak;
  void _birak;
  return {
    ...kalan,
    paragraflar,
    surumler: [{ no, kim, ne: "Madde değişti", zaman }, ...taslak.surumler],
  };
}

export function alanUygula(taslak: Taslak, degerler: Readonly<Record<string, string>>, kim: string, zaman: string): Taslak {
  let n = 0;
  const paragraflar = taslak.paragraflar.map((p) =>
    metinDegistirKoru(
      p,
      p.metin.replace(/\[DOLDURULACAK:\s*([^\]]+)\]/g, (tum, etiket: string) => {
        const deger = (degerler[etiket.trim()] ?? "").trim();
        if (!deger) return tum;
        n += 1;
        return deger;
      }),
    ),
  );
  if (!n) return taslak;
  const no = (taslak.surumler[0]?.no ?? 0) + 1;
  return { ...taslak, paragraflar, surumler: [{ no, kim, ne: `${n} alan dolduruldu`, zaman }, ...taslak.surumler] };
}

/** A lawyer's mark. Nothing is filed or sent. */
export function gonderildiIsaretle(taslak: Taslak, kanal: string, tarih: string, bugunIso: string, kim: string): Sonuc<Taslak> {
  if (!(KANALLAR as readonly string[]).includes(kanal)) return red("gecersiz_secim", { alan: "kanal" });
  const t = tarihOku(tarih);
  if (!t.ok) return t;
  if (t.deger > bugunIso) return red("gecersiz_tarih", { alan: "tarih" });
  const no = (taslak.surumler[0]?.no ?? 0) + 1;
  return tamam({
    ...taslak,
    gonderim: { kanal: kanal as Kanal, tarih: t.deger },
    surumler: [{ no, kim, ne: `İşaret · ${kanal} · ${t.deger}`, zaman: bugunIso }, ...taslak.surumler],
  });
}
