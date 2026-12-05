import { tarihOku } from "../../cekirdek/tarih";
import { red, tamam, type Sonuc } from "../../cekirdek/yanit";
import { KANALLAR, TARAF } from "../../sema/yazi";
import { gorunenEsas, gorunenTaraf } from "../yazim";
import type { Atif } from "./emsal";
import { metinDegistirDuz, metinDegistirKoru, type BicimAlanlari } from "./bicim";
import { sablonKalibi } from "./sablonUyum";
import { BELGE_TURLERI, belgeTuruBul, karsiTarafta, suclananSifat, type Taraflar } from "./belgeTurleri";
/** A kind's name; a draft saved before the kinds were separated may still carry one of the five old names. */
export type Sablon = "Dava dilekçesi" | "Cevap dilekçesi" | "Beyan dilekçesi" | "İtiraz dilekçesi" | "Soruşturma dilekçesi" | "İstinaf dilekçesi" | "Temyiz dilekçesi" | "Bilirkişi raporuna itiraz" | "İhtarname" | "Sözleşme" | "Boş sayfa" | "Dilekçe" | "Talep" | "Şablonsuz" | "Ofis şablonu" | "Rapor / görüş" | "Karşılaştırma" | "Delil incelemesi" | "Ek dosyası" | "Yazışma";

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
  icerik?: Pick<Taslak, "ad" | "paragraflar" | "atiflar" | "antet" | "aile" | "karsilastirma" | "inceleme" | "okunacaklar" | "ekler"> & {v?:2};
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
  oncekiBelge?: {id:string;ad:string;surum:number;driveId?:string};
  okunacaklar?: {id:string; ad:string}[];
  ekler?: {ad:string;metin:string;belge?:true}[];
  karsilastirma?: { eskiAd:string; yeniAd:string; eskiOz:string; yeniOz:string; eski:string; yeni:string; kararlar:Record<string,string> };
  inceleme?: { tur:string; tarih:string; kaynak:string; alinti:string; not:string }[];
  aile?: import("./isAkisi").BelgeAilesi;
  akis?: import("./isAkisi").AkisKaydi[];
  antet?: { tamAd:string; antet?:string };
  asil?: { id: string; tur: "docx" | "udf"; oz: string; alanlar: string[] };
  id: string;
  dosyaNo: string;
  ad: string;
  sablon: Sablon;
  talimat: string;
  paragraflar: Paragraf[];
  surumler: Surum[];
  gonderim?: Gonderim;
  oneri?: Oneri;
  /** The Asistan answer this paper was opened from (the answer's time): that answer opens this paper again, never a copy. */
  yanit?: number;
  /** The last file this draft was saved to in Drive. */
  drive?: { id?:string; oz?:string; no: number; url: string; ad: string };
  /** When the draft was last changed on this device and not yet saved to Drive (a clock text, for the status chip). */
  degisti?: string;
  /** The template this draft came from (fixed text with the open parts marked), for the "Şablona uygun" check. Absent for a draft without a şablon. */
  kalip?: { id: string; rol: Paragraf["rol"]; metin: string }[];
  /** The decisions cited in the draft, for the Atıf kontrolü. */
  atiflar?: Atif[];
}

export function bosluk(etiket: string): string {
  return `[DOLDURULACAK: ${etiket}]`;
}

function dolu(deger: string, etiket: string): string {
  const t = deger.trim();
  return t || bosluk(etiket);
}

/** The parties as the skeletons print them: `bir` is the party printed first by the court's own order, `iki` the second; our client is `iki` when we are on the other side of the court. */
export function taraflar(d: KagitDosya): Taraflar {
  const ters = karsiTarafta(d.sifat);
  const sifat = d.sifat.toLocaleLowerCase("tr");
  const sanik = /san[ıi]k/u.test(sifat);
  const suclanan = suclananSifat(d.sifat);
  const suclananAdi = sanik ? TARAF.sanik : /suça\s*sürüklenen/u.test(sifat) ? TARAF.suruklenen : /hükümlü/u.test(sifat) ? TARAF.hukumlu : TARAF.supheli;
  const katilan = /(?<![\p{L}])kat[ıi]lan/u.test(sifat);
  const biz = dolu(gorunenTaraf(d.muvekkil), "müvekkil");
  const karsi = dolu(gorunenTaraf(d.karsi), "karşı taraf");
  if (d.tur === "icra") {
    return ters
      ? { bir: TARAF.alacakli, iki: TARAF.borclu, unvan: "Borçlu vekili", adBir: karsi, adIki: biz }
      : { bir: TARAF.alacakli, iki: TARAF.borclu, unvan: "Alacaklı vekili", adBir: biz, adIki: karsi };
  }
  const unvanSuclanan = sanik ? "Sanık müdafii" : suclananAdi === TARAF.suruklenen ? "Suça sürüklenen çocuk müdafii" : suclananAdi === TARAF.hukumlu ? "Hükümlü müdafii" : "Şüpheli müdafii";
  if (d.tur === "sorusturma") {
    return ters
      ? { bir: TARAF.musteki, iki: suclananAdi, unvan: unvanSuclanan, adBir: karsi, adIki: biz }
      : { bir: TARAF.musteki, iki: suclananAdi, unvan: "Müşteki vekili", adBir: biz, adIki: karsi };
  }
  // a criminal trial is a "dava" file: the side words say so, and the two sides are the complainant and the accused
  if (d.tur === "dava" && suclanan) return { bir: TARAF.musteki, iki: suclananAdi, unvan: unvanSuclanan, adBir: karsi, adIki: biz };
  if (d.tur === "dava" && (katilan || /(?<![\p{L}])(?:müşteki|mağdur|suçtan\s*zarar)/u.test(sifat))) {
    return { bir: katilan ? TARAF.katilan : TARAF.musteki, iki: TARAF.sanik, unvan: katilan ? "Katılan vekili" : "Müşteki vekili", adBir: biz, adIki: karsi };
  }
  if (d.tur === "arabuluculuk") {
    return ters
      ? { bir: TARAF.basvuran, iki: TARAF.karsi, unvan: "Karşı taraf vekili", adBir: karsi, adIki: biz }
      : { bir: TARAF.basvuran, iki: TARAF.karsi, unvan: "Başvuran vekili", adBir: biz, adIki: karsi };
  }
  return ters
    ? { bir: TARAF.davaci, iki: TARAF.davali, unvan: "Davalı vekili", adBir: karsi, adIki: biz }
    : { bir: TARAF.davaci, iki: TARAF.davali, unvan: "Davacı vekili", adBir: biz, adIki: karsi };
}

/** The addressee line: the name in capitals with the dative suffix, which follows the last vowel ("MAHKEMESİ’NE", "BÜROSU’NA"). The apostrophe stays as the office writes it. */
export function mahkemeBasligi(d: KagitDosya): string {
  const merci = d.merci.trim();
  if (!merci) {
    const etiket = d.tur === "icra" ? "icra dairesi" : d.tur === "sorusturma" ? "savcılık" : d.tur === "arabuluculuk" ? "arabuluculuk bürosu" : "mahkeme";
    return bosluk(etiket);
  }
  const buyuk = merci.toLocaleUpperCase("tr");
  if (/['’]N[EA]$/.test(buyuk)) return buyuk;
  const sonUnlu = [...buyuk].reverse().find((c) => /[AEIİOÖUÜÂÎÛ]/.test(c)) ?? "E";
  return `${buyuk}’N${/[AIOUÂÛ]/.test(sonUnlu) ? "A" : "E"}`;
}

function baslik(talimat: string, turAdi: string): string {
  const t = talimat.trim();
  const kok = t || turAdi;
  return kok.replace(/^./u, (c) => c.toLocaleUpperCase("tr")).slice(0, 60);
}

/** The paper for one unsaved draft: the skeleton of the chosen kind. Missing facts stay as gap markers. */
export function kagitKur(id: string, dosya: KagitDosya, sablon: Sablon, talimat: string, zaman: string, kim: string): Taslak {
  const tur = belgeTuruBul(sablon) ?? BELGE_TURLERI[BELGE_TURLERI.length - 1]!;
  const d: KagitDosya = tur.zorlaTur ? { ...dosya, tur: tur.zorlaTur } : dosya;
  const paragraflar = tur.iskelet({ dosya: d, taraf: taraflar(d), mahkeme: mahkemeBasligi(d), bos: bosluk, dolu, esas: dolu(gorunenEsas(d.esas), "dosya no") });
  const taslak: Taslak = {
    id,
    dosyaNo: dosya.kayitNo,
    ad: baslik(talimat, tur.ad),
    sablon: tur.ad as Sablon,
    talimat: talimat.trim(),
    paragraflar,
    surumler: [{ no: 1, kim, ne: `İlk taslak · ${tur.ad}`, zaman }],
  };
  if (tur.kalipVar) taslak.kalip = sablonKalibi(paragraflar).map((k) => ({ id: k.id, rol: k.rol as Paragraf["rol"], metin: k.metin }));
  if (talimat.trim()) {
    const hedef = paragraflar.find((x) => x.rol === "madde") ?? paragraflar.find((x) => x.rol === "govde") ?? paragraflar[0];
    if (hedef) taslak.oneri = { paragrafId: hedef.id, eski: hedef.metin, yeni: talimat.trim(), talimat: talimat.trim() };
  }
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
