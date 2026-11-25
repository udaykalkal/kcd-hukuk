import { baslikNorm } from "../../cekirdek/metin";
import type { Okunan } from "../../veri/deger";
import type { OkunanKayit } from "../../veri/oku";
import { TUR_TANIMI } from "../../sema/tur";
import { alanYaz, isMetni, onerilenAdlar, yazimKuralAdi, type YazimBaglami, type Yazim } from "../yazim";
import { anahtar } from "../yazim/harf";
import { bagTipla, damgaCoz, driveKimligi, listeBol, mantikTipla, muvekkilYokMu, paraBirimiTipla, paraTipla, saatTipla, sayiTipla, secimTipla, tarihSaatTipla, tarihTipla, type Tipli } from "./hucre";
import { temizAd } from "./eslesme";
import { kimlikCoz } from "./kimlik";
import type { Alan, KaynakSekme, Spec } from "./spec";
import type { AktarimBuro, AktarimEkip } from "./tip";
import type { Toplayici } from "./toplayici";

/** A link a record holds, kept to see afterwards whether it points to a record. */
export interface BagKaydi {
  alan: string;
  hedefler: string[];
  koleksiyonlar: string[];
  /** `false` where the target may rightly be gone (an activity line about a removed record). */
  kontrol: boolean;
}

export interface SatirBaglami {
  ekip: readonly AktarimEkip[];
  burolar: readonly AktarimBuro[];
  topla: Toplayici;
  /** The id a link's text points to once collisions kept their tags. */
  kimlikSon: (token: string) => string;
  /** Folded müvekkil name → the ids that carry it. */
  muvekkilAdlari: ReadonlyMap<string, readonly string[]>;
  /** The müvekkil records of each dosya, for a label that fits several müvekkiller. */
  dosyaMuvekkilleri: ReadonlyMap<string, readonly string[]>;
  /** The müvekkiller a typed name is a whole-word part of (company tail left out): the weaker match. */
  muvekkilKismi: (ad: string) => readonly { id: string; ad: string }[];
}

export interface SatirSonucu {
  alanlar: Record<string, unknown>;
  ham: Record<string, string>;
  baglar: BagKaydi[];
}

const LISTE_KURALLARI = ["dosyaDurum", "muvekkilTur", "muvekkilDurum"];
const VARSAYILAN: Alan = { i: "varsayilan" };
const LETTER_KOLEKSIYON: Readonly<Record<string, readonly string[]>> = { D: ["dosyalar"], M: ["muvekkiller"], E: ["durusmalar", "sureler"], T: ["tebligatlar", "tahsilatlar"], A: ["anlasmalar"] };

/** Text with single spaces inside each line and no empty line runs; the words are not touched. */
export const duzMetin = (s: string): string =>
  s
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[\t  ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const bosDegil = (v: unknown): boolean => v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);

/** One row of a tab becomes the fields of its record (not the id, `kaynak`, `devir`). */
export function satirCevir(spec: Spec, sekme: KaynakSekme, kayit: OkunanKayit, id: string, b: SatirBaglami): SatirSonucu {
  const tanim = TUR_TANIMI[sekme.tur];
  const alanlar: Record<string, unknown> = {};
  const ham: Record<string, string> = {};
  const baglar: BagKaydi[] = [];
  let paraVar = false;
  /** The hour found in a date cell: goes to the row's hour field when that stays empty. */
  let ekSaat: string | undefined;
  const ekip: readonly AktarimEkip[] = b.ekip.filter((e) => e.aktif);
  const yb: YazimBaglami = { ekip };
  const kol = spec.koleksiyon;

  const koy = (hedef: string, deger: unknown): void => {
    if (!bosDegil(deger)) return;
    const var_ = alanlar[hedef];
    if (Array.isArray(var_) && Array.isArray(deger)) alanlar[hedef] = [...new Set([...(var_ as unknown[]), ...deger])];
    else if (var_ === undefined) alanlar[hedef] = deger;
  };
  const degisiklik = (alan: string, eski: string, yeni: string, kural: string): void => b.topla.degisiklik(kol, id, alan, eski, yeni, kural);
  const soru = (alan: string, deger: string, s: string, oneri?: string[]): void => b.topla.soru(kol, id, alan, deger, s, oneri);

  /** A typed cell: the value, the line or count it earns, or the text kept under `ham`. */
  const tipli = <T>(t: Tipli<T>, hedef: string, alan: string, cevir: (d: T) => unknown = (d) => d): void => {
    if (t.durum === "bos") return;
    if (t.durum === "ham") {
      ham[alan] = t.ham;
      soru(alan, t.ham, t.soru);
      return;
    }
    if (t.durum === "birakildi") {
      koy(`${hedef}Metni`, t.ham);
      b.topla.birak(kol, id, hedef, t.ham, t.tur);
      return;
    }
    koy(hedef, cevir(t.deger));
    if ("saat" in t && t.saat) ekSaat = t.saat;
    if (t.degisiklik) degisiklik(hedef, t.degisiklik.eski, t.degisiklik.yeni, t.degisiklik.kural);
    else if (t.donusum) b.topla.donusum(t.donusum);
  };

  /** A text through a writing rule: the corrected form is stored; a question keeps the value as typed. */
  const yazimUygula = (r: Yazim, metin: string, hedef: string, alan: string, kural: string, ozelListe = false): void => {
    if (r.birakildi) {
      b.topla.birak(kol, id, hedef, metin, r.birakildi);
      if (ozelListe || r.birakildi === "listeDisi") ham[alan] = metin;
      else if (kural === "sorumlu") koy(`${hedef}Adi`, metin);
      else if (kural === "esas") koy(`${hedef}Metni`, metin);
      else koy(hedef, metin);
      return;
    }
    if (r.soru) {
      if (ozelListe) {
        ham[alan] = metin;
        soru(alan, metin, r.soru);
        return;
      }
      koy(hedef, metin);
      const oneri = kural === "taraf" || kural === "kisi" ? onerilenAdlar(metin) : undefined;
      soru(hedef, metin, r.soru, oneri);
      return;
    }
    if (r.deger === "") return;
    // "ve diğerleri" is not a person: the names stay, the note becomes a flag of the record
    const deger = r.veDigerleri ? r.deger.replace(/ ve diğerleri$/, "") : r.deger;
    if (r.veDigerleri) koy("veDigerleri", true);
    if (kural === "telefon" && r.parcalar && r.parcalar.length > 1) {
      koy(hedef, r.parcalar[0]);
      koy(`${hedef}2`, r.parcalar[1]);
    } else {
      koy(hedef, deger);
      // several parties in one cell are a list of their own beside the cell form
      if ((kural === "taraf" || kural === "kisi") && r.parcalar && r.parcalar.length > 1) koy(`${hedef}Listesi`, r.parcalar);
    }
    if (kural === "esas") {
      if (r.tur) koy("esasTuru", r.tur);
      if (r.eski) koy("eskiEsas", r.eski);
    }
    if (deger !== metin) degisiklik(hedef, metin, deger, kural);
  };

  const ekipKisa = (metin: string, hedef: string, liste: boolean): void => {
    const r = alanYaz("gorev", "sorumlu", metin, yb);
    if (!r) return;
    if (r.birakildi) {
      // an assignment to someone outside the team: the assignment stays empty, the text is kept
      koy(`${hedef}Adi`, metin);
      b.topla.birak(kol, id, hedef, metin, r.birakildi);
      return;
    }
    koy(hedef, liste ? r.deger.split(/\s*[,;/+]\s*/).filter(Boolean) : r.deger);
    if (r.degisti) degisiklik(hedef, metin, r.deger, "sorumlu");
  };

  /** Provenance: the team member when the rules can place it (a note in brackets is cut off into `<alan>Notu`), otherwise the text as typed in `<alan>Adi`, with no question. */
  const yazanIsle = (metin: string, hedef: string): void => {
    const not = /\s*\(([^()]*)\)\s*$/.exec(metin);
    const ad = not ? metin.slice(0, not.index).trim() : metin.trim();
    const r = ad === "" ? null : alanYaz("gorev", "sorumlu", ad, yb);
    if (r && !r.soru && !r.birakildi) {
      koy(hedef, r.deger);
      if (not?.[1]?.trim()) koy(`${hedef}Notu`, not[1].trim());
      if (r.deger !== metin) degisiklik(hedef, metin, r.deger, "sorumlu");
      return;
    }
    koy(`${hedef}Adi`, metin.trim());
    b.topla.ekipDisiYazan(metin.trim());
  };

  const bagIsle = (metin: string, ozel: Alan & { i: "bag" }, hedef: string, alan: string): void => {
    if (muvekkilYokMu(metin)) {
      alanlar.muvekkilYok = true;
      return;
    }
    const t = bagTipla(metin);
    if (t.durum !== "deger") {
      tipli(t, hedef, alan);
      return;
    }
    const idler = t.deger.map((x) => b.kimlikSon(x));
    const eskiYeni = t.degisiklik ? { ...t.degisiklik, yeni: idler.join(" ") } : undefined;
    let secilen = idler;
    if (ozel.tek && idler.length > 1) {
      secilen = [idler[0] ?? ""];
      soru(hedef, metin, "Birden çok kayıt numarası yazılmış; ilki alındı.");
    }
    koy(hedef, ozel.tek ? secilen[0] : secilen);
    baglar.push({ alan: hedef, hedefler: secilen, koleksiyonlar: [...ozel.koleksiyonlar], kontrol: true });
    if (eskiYeni) degisiklik(hedef, eskiYeni.eski, eskiYeni.yeni, eskiYeni.kural);
    else b.topla.donusum("bag");
  };

  const varsayilanIsle = (tur: string, o: Okunan, hedef: string, alan: string): void => {
    switch (tur) {
      case "tarih":
        return tipli(tarihTipla(o), hedef, alan);
      case "saat":
        return tipli(saatTipla(o), hedef, alan);
      case "tarihSaat":
        return tipli(tarihSaatTipla(o), hedef, alan);
      case "para":
        paraVar = true;
        return tipli(paraTipla(o), hedef, alan);
      case "sayi":
      case "oran":
        return tipli(sayiTipla(o), hedef, alan);
      case "evetHayir":
        return tipli(mantikTipla(o), hedef, alan);
      case "coklu": {
        const kodlar = o.ham.split("+").map((p) => p.trim()).filter(Boolean);
        const cikti: string[] = [];
        for (const k of kodlar) {
          const bur = b.burolar.find((x) => baslikNorm(x.kod) === baslikNorm(k));
          if (!bur && b.burolar.length > 0) {
            ham[alan] = o.ham;
            soru(alan, o.ham, `"${k}" büro listesinde yok.`);
            return;
          }
          cikti.push(bur ? bur.kod : k);
        }
        koy(hedef, cikti);
        if (cikti.join("+") !== o.ham) degisiklik(hedef, o.ham, cikti.join("+"), "liste");
        return;
      }
      case "json": {
        const j = o.deger;
        if (o.ok && j !== null && typeof j === "object" && !Array.isArray(j)) koy(hedef, j);
        else {
          ham[alan] = o.ham;
          soru(alan, o.ham, "Ayrıntı alanı okunamadı (JSON değil).");
        }
        return;
      }
      default: {
        const kural = spec.yazim ? yazimKuralAdi(spec.yazim, alan) : null;
        const r = spec.yazim && kural ? alanYaz(spec.yazim, alan, o.ham, yb, sekme.dosyaTuru) : null;
        if (r && kural) return yazimUygula(r, o.ham, hedef, alan, kural, LISTE_KURALLARI.includes(kural));
        const d = duzMetin(o.ham);
        koy(hedef, d);
        if (d !== o.ham) degisiklik(hedef, o.ham, d, "bosluk");
      }
    }
  };

  for (const f of tanim?.alanlar ?? []) {
    const o = kayit.alanlar[f.alan];
    const tur = f.tur ?? "metin";
    if (f.alan === spec.idAlan && spec.koleksiyon !== "taksitler") continue;
    if (tur === "turetilmis" || tur === "formul") continue;
    const ozel: Alan = sekme.alanlar?.[f.alan] ?? spec.alanlar[f.alan] ?? VARSAYILAN;
    if (ozel.i === "hic" || !o || o.ham === "") continue;
    const hedef = ozel.hedef ?? f.alan;

    if (tur === "damga") {
      const d = damgaCoz(o.ham);
      if (!d) {
        ham[f.alan] = o.ham;
        soru(f.alan, o.ham, "Son güncelleme damgası okunamadı.");
        continue;
      }
      koy("sonGuncelleme", d.zaman);
      if (d.kim) yazanIsle(d.kim, "sonGuncelleyen");
      continue;
    }

    switch (ozel.i) {
      case "varsayilan": {
        if (tur.startsWith("bag:")) {
          bagIsle(o.ham, { i: "bag", koleksiyonlar: LETTER_KOLEKSIYON[tur.slice(4)] ?? [], tek: true }, hedef, f.alan);
          break;
        }
        varsayilanIsle(tur, o, hedef, f.alan);
        break;
      }
      case "duz": {
        const d = duzMetin(o.ham);
        koy(hedef, d);
        if (d !== o.ham) degisiklik(hedef, o.ham, d, "bosluk");
        break;
      }
      case "isMetni": {
        const r = isMetni(o.ham);
        koy(hedef, r.deger);
        if (r.degisti) degisiklik(hedef, o.ham, r.deger, "metin");
        if (r.kaynak) koy("kaynakNotu", r.kaynak);
        break;
      }
      case "ekip":
        ekipKisa(o.ham, hedef, false);
        break;
      case "yazan":
        yazanIsle(o.ham, hedef);
        break;
      case "bagliDosya": {
        const parcalar = o.ham.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
        alanlar.bagliBekleyen = parcalar;
        break;
      }
      case "ekipListe":
        ekipKisa(o.ham, hedef, true);
        break;
      case "etiketler":
        koy(hedef, listeBol(o.ham));
        break;
      case "adListesi": {
        const adlar: string[] = [];
        for (const p of listeBol(o.ham)) {
          const r = alanYaz("muvekkil", "ad", p, yb);
          adlar.push(r && !r.soru ? r.deger : p);
          if (r?.soru) soru(hedef, p, r.soru);
          else if (r?.degisti) degisiklik(hedef, p, r.deger, "taraf");
        }
        koy(hedef, adlar);
        break;
      }
      case "vergiNo": {
        const rakam = o.ham.replace(/[\s.-]/g, "");
        if (/^\d{10}$|^\d{11}$/.test(rakam)) {
          koy(hedef, rakam);
          if (rakam !== o.ham) degisiklik(hedef, o.ham, rakam, "vergiNo");
        } else {
          koy(hedef, o.ham);
          soru(hedef, o.ham, "Vergi / kimlik numarası 10 ya da 11 rakam olmalı.");
        }
        break;
      }
      case "drive": {
        const d = driveKimligi(o.ham);
        if (!d) {
          ham[f.alan] = o.ham;
          soru(f.alan, o.ham, "Drive bağlantısı okunamadı.");
        } else {
          koy(hedef, d);
          degisiklik(hedef, o.ham, d, "drive");
        }
        break;
      }
      case "driveVeyaMetin": {
        const d = /[/?]/.test(o.ham) ? driveKimligi(o.ham) : null;
        koy(hedef, d ?? duzMetin(o.ham));
        if (d) degisiklik(hedef, o.ham, d, "drive");
        break;
      }
      case "paraBirimi": {
        const t = paraBirimiTipla(o.ham);
        if (hedef === "dovizBirimi" && t.durum === "deger" && t.deger === "TRY") break;
        tipli(t, hedef, f.alan);
        break;
      }
      case "secim": {
        const t = secimTipla(o.ham, ozel.liste, ozel.esanlam);
        tipli(t, hedef, f.alan);
        break;
      }
      case "odeyen": {
        const s = /^(.+?)\s*\(şahsen\)$/iu.exec(o.ham);
        if (s) {
          koy(hedef, "Şahsen");
          ekipKisa(s[1] ?? "", "odeyenKisi", false);
          break;
        }
        const liste = ["Büro", "Müvekkil", ...b.burolar.map((x) => x.kod)];
        tipli(secimTipla(o.ham, liste), hedef, f.alan);
        break;
      }
      case "bag":
        bagIsle(o.ham, ozel, hedef, f.alan);
        break;
      case "bagHerhangi": {
        const k = kimlikCoz(o.ham);
        koy(hedef, k ? b.kimlikSon(o.ham) : duzMetin(o.ham));
        break;
      }
      case "bagMuvekkilDosya": {
        const t = bagTipla(o.ham);
        if (t.durum !== "deger") {
          tipli(t, hedef, f.alan);
          break;
        }
        const id0 = b.kimlikSon(t.deger[0] ?? "");
        const muv = /^M-/i.test(id0);
        const ad = muv ? "muvekkil" : "dosya";
        koy(ad, id0);
        baglar.push({ alan: ad, hedefler: [id0], koleksiyonlar: muv ? ["muvekkiller"] : ["dosyalar"], kontrol: true });
        if (t.deger.length > 1) soru(ad, o.ham, "Birden çok kayıt numarası yazılmış; ilki alındı.");
        if (t.degisiklik) degisiklik(ad, o.ham, id0, "kayitNo");
        else b.topla.donusum("bag");
        break;
      }
      case "tembelAd":
        break;
    }
  }

  /** A name where a number should be: used only when the row has no link; looked up among the müvekkiller. */
  for (const [alan, ozel] of Object.entries({ ...spec.alanlar, ...(sekme.alanlar ?? {}) })) {
    if (ozel.i !== "tembelAd") continue;
    const o = kayit.alanlar[alan];
    const bagAlan = spec.alanlar[ozel.bag];
    const bagHedef = bagAlan?.hedef ?? ozel.bag;
    const tekMi = bagAlan && bagAlan.i === "bag" ? bagAlan.tek !== false : true;
    if (!o || o.ham === "" || alanlar[bagHedef] !== undefined || alanlar.muvekkilYok === true || ham[ozel.bag] !== undefined) continue;
    const hedef = ozel.hedef ?? alan;
    const r = alanYaz("dosya", "muvekkil", o.ham, yb);
    const ad = r && !r.birakildi ? r.deger : o.ham;
    if (r?.degisti) degisiklik(hedef, o.ham, ad, "taraf");
    const bagla = (m: { id: string; ad: string }, eslesme?: string): void => {
      koy(bagHedef, tekMi ? m.id : [m.id]);
      baglar.push({ alan: bagHedef, hedefler: [m.id], koleksiyonlar: ["muvekkiller"], kontrol: true });
      if (eslesme) {
        koy(hedef, ad);
        alanlar.muvekkilEslesme = eslesme;
      }
    };
    const tam = b.muvekkilAdlari.get(anahtar(ad)) ?? [];
    if (tam.length === 1) {
      const m = tam[0] ?? "";
      koy(bagHedef, tekMi ? m : [m]);
      baglar.push({ alan: bagHedef, hedefler: [m], koleksiyonlar: ["muvekkiller"], kontrol: true });
      degisiklik(bagHedef, ad, m, "muvekkilAdindan");
      continue;
    }
    const adaylar = b.muvekkilKismi(ad);
    // every pair of müvekkiller one label fitted is offered to a person as a possible duplicate, whatever the label is tied to
    for (let i = 0; i < adaylar.length; i++) for (let j = i + 1; j < adaylar.length; j++) b.topla.olasiCift(adaylar[i] as { id: string; ad: string }, adaylar[j] as { id: string; ad: string }, ad);
    const ayni = adaylar.filter((m) => temizAd(m.ad) === temizAd(ad));
    const dosyaId = typeof alanlar.dosya === "string" ? alanlar.dosya : "";
    const dosyaninki = adaylar.filter((m) => (b.dosyaMuvekkilleri.get(dosyaId) ?? []).includes(m.id));
    const secilen = adaylar.length === 1 ? adaylar[0] : ayni.length === 1 ? ayni[0] : dosyaninki.length === 1 ? dosyaninki[0] : undefined;
    if (secilen) {
      bagla(secilen, adaylar.length === 1 ? "kismi" : ayni.length === 1 ? "ad" : "dosya");
      if (adaylar.length === 1) b.topla.kismiEslesme(ad, secilen.id, secilen.ad);
    } else {
      // a label, not a link: no müvekkil record is made from it
      koy(hedef, ad);
      b.topla.birak(kol, id, hedef, ad, "muvekkilEtiketi");
    }
  }

  const SAAT_ALANI: Readonly<Record<string, string>> = { durusmalar: "saat", gorevler: "saat" };
  const saatHedef = SAAT_ALANI[kol];
  if (ekSaat && saatHedef && alanlar[saatHedef] === undefined && (kayit.alanlar[saatHedef]?.ham ?? "") === "") alanlar[saatHedef] = ekSaat;

  const gorevTuru = (): void => {
    if (spec.koleksiyon !== "gorevler") return;
    const t = kayit.alanlar.tur?.ham ?? "";
    const n = baslikNorm(t).toLowerCase();
    alanlar.tur = n === "toplanti" ? "Toplantı" : "Görev";
    if (t !== "" && n !== "toplanti") koy("altTur", n === "geri donus" ? "Geri dönüş" : n === "dilekce" ? "Dilekçe" : duzMetin(t));
  };
  gorevTuru();

  for (const [alan, ozel] of Object.entries(spec.alanlar)) {
    if (!("varsayilan" in ozel) || !ozel.varsayilan) continue;
    const hedef = ozel.hedef ?? alan;
    if (alanlar[hedef] === undefined && ham[alan] === undefined) {
      alanlar[hedef] = ozel.varsayilan;
      b.topla.varsayilan(`${kol}.${hedef}`);
    }
  }

  if (spec.para && paraVar) {
    if ("sabit" in spec.para) alanlar.paraBirimi = spec.para.sabit;
    else if (alanlar.paraBirimi === undefined) {
      alanlar.paraBirimi = "TRY";
      b.topla.varsayilan(`${kol}.paraBirimi`);
    }
  }
  return { alanlar, ham, baglar };
}
