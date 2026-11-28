import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import { birlestirildiMi, pasifMi } from "../../sema/durumlar";
import { baglantilar, damgala, ekipUyeleri, DOSYA_TURLERI, metin, muvekkilBul, refOf, sayilar, sonrakiNo, yazAdimi, type Baglam } from "../dosya/depo";
import { adAyni, benzerMuvekkil } from "../dosya/arama";
import { epostaGecerli, katla, reddet, tcVarMi, type KomutSonuc } from "../ortak";
import type { Adim } from "../../veri/plan";
import { girdiYaz, yazimDegeri, yazimListe } from "../yazim";

const TURLER = ["Gerçek kişi", "Tüzel kişi"] as const;

export interface MuvekkilEkleGirdi {
  komutId: string;
  ad: string;
  tur?: string;
  buro?: string;
  sorumlu?: string;
  /** Not yet a client: saved as "Aday". */
  aday?: boolean;
  tel?: string;
  eposta?: string;
  adres?: string;
  vkn?: string;
  vergiDairesi?: string;
  yetkili?: string;
  iletisimNotu?: string;
  kuskuOnay?: boolean;
}

function metinler(g: Record<string, string | undefined>): string | null {
  for (const [alan, v] of Object.entries(g)) if (v && tcVarMi(v)) return alan;
  return null;
}

/** "Yeni müvekkil": a new row with the next M- number taken from the sheet read just now. */
export function muvekkilEkle(ctx: Baglam, girilen: MuvekkilEkleGirdi): KomutSonuc {
  const d = ctx.depo;
  // what was typed is stored in the one written form (docs/VERITABANI.md §8.2b)
  const yazilan = girdiYaz(girilen, "muvekkil", { ad: "ad", tel: "telefon", eposta: "eposta", yetkili: "yetkili", sorumlu: "sorumlu", tur: "tur" }, ekipUyeleri(d));
  const g: MuvekkilEkleGirdi = yazilan.buro === undefined ? yazilan : { ...yazilan, buro: yazimListe(yazilan.buro, d.burolar) };
  if (!g.ad.trim()) return reddet("zorunlu_alan", ["ad"]);
  const tur = g.tur ?? "Gerçek kişi";
  if (!TURLER.includes(tur as (typeof TURLER)[number])) return reddet("gecersiz_secim", ["tur"]);
  if (g.eposta && !epostaGecerli(g.eposta)) return reddet("gecersiz_eposta", ["eposta"]);
  if (g.vkn && tur !== "Tüzel kişi") return reddet("alan_bu_turde_yok", ["vkn"]);
  if (g.vkn && !/^\d{10}$/.test(g.vkn)) return reddet("gecersiz_vkn", ["vkn"]);
  const tc = metinler({ ad: g.ad, adres: g.adres, tel: g.tel, vergiDairesi: g.vergiDairesi, yetkili: g.yetkili, iletisimNotu: g.iletisimNotu });
  if (tc) return reddet("tc_kimlik_yasak", [tc]);
  const buro = g.buro ?? d.anaBuro;
  if (!d.burolar.some((b) => katla(b) === katla(buro))) return reddet("gecersiz_secim", ["buro"]);
  const sorumlu = g.sorumlu ?? ctx.kim;
  if (!d.ekip.some((e) => katla(e) === katla(sorumlu))) return reddet("gecersiz_secim", ["sorumlu"]);

  const ayni = benzerMuvekkil(d, { ad: g.ad }).find((x) => x.neden === "ad" || x.neden === "diger_ad");
  if (ayni && !g.kuskuOnay) return reddet("mukerrer_onay_gerekli", undefined, { kayitNo: ayni.kayitNo });

  const no = sonrakiNo("M", d);
  const degerler: Record<string, string> = { kayit: no, ad: g.ad.trim(), tur, buro, durum: g.aday ? "Aday" : "Aktif", sorumlu, derdest: "0", toplam: "0", kaynak: "uygulama" };
  if (g.tel) degerler.telefon = g.tel;
  if (g.eposta) degerler.eposta = g.eposta.trim();
  if (g.adres) degerler.adres = g.adres;
  if (g.vkn) degerler.vergi = g.vkn;
  if (g.vergiDairesi) degerler.vergiDairesi = g.vergiDairesi;
  if (g.yetkili) degerler.yetkili = g.yetkili;
  if (g.iletisimNotu) degerler.iletisim = g.iletisimNotu;
  const adimlar = damgala([{ tur: "ekle", sekme: { dosya: d.muvekkil.dosya, sekmeId: d.muvekkil.sekmeId }, kayitNo: no as KayitNo, degerler }], [d.muvekkil], ctx);
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil eklendi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar, kirli: [refOf(d.muvekkil, no)] },
    uyarilar: [],
    etkinlik: ayni ? `Müvekkil eklendi · ${no} · mükerrer olduğu onaylandı (${ayni.kayitNo} ile aynı ad)` : `Müvekkil eklendi · ${no}`,
  };
}

export interface MuvekkilDuzenleGirdi {
  komutId: string;
  m: string;
  alan: string;
  deger: string;
  kuskuOnay?: boolean;
}

/** Fields a person may edit in place, with the column each one is in. */
const DUZENLENEN: Record<string, string> = { ad: "ad", tur: "tur", buro: "buro", sorumlu: "sorumlu", tel: "telefon", eposta: "eposta", adres: "adres", vkn: "vergi", vergiDairesi: "vergiDairesi", yetkili: "yetkili", iletisimNotu: "iletisim", takma: "digerAdlar" };
const SALT_OKUNUR = ["listeNotu", "notlar", "masrafSayfasi", "derdest", "toplam", "klasor", "kaynak"];

/** Hearings of this dosya from today on: their parties and court are kept in step; past hearings are never rewritten (K-095). */
function gelecekDurusmalar(ctx: Baglam, dosyaNo: string) {
  const t = ctx.depo.durusma;
  if (!t) return [];
  return t.kayitlar.filter((k) => kayitAnahtari(metin(k, "dosya")) === kayitAnahtari(dosyaNo) && /^\d{4}-\d{2}-\d{2}$/.test(String(k.alanlar.tarih?.deger ?? "")) && String(k.alanlar.tarih?.deger) >= ctx.bugun);
}

/** One müvekkil field in place; a renamed name follows on the labels and on future hearings. */
export function muvekkilAlanDuzenle(ctx: Baglam, g: MuvekkilDuzenleGirdi): KomutSonuc {
  const d = ctx.depo;
  const m = muvekkilBul(d, g.m);
  if (!m) return reddet("kayit_yok");
  if (g.alan === "durum" || g.alan === "pasifNedeni") return reddet("durum_ayri_komut", [g.alan]);
  if (SALT_OKUNUR.includes(g.alan) || !(g.alan in DUZENLENEN)) return reddet("alan_salt_okunur", [g.alan], { alan: g.alan });
  const sutun = DUZENLENEN[g.alan] ?? g.alan;
  // the typed value is written in the one written form; the other cells of the row are not touched
  const yazilan = g.deger.trim();
  const deger = yazilan === metin(m, DUZENLENEN[g.alan] ?? g.alan) ? yazilan : g.alan === "buro" ? yazimListe(yazilan, d.burolar) : yazimDegeri("muvekkil", g.alan === "tel" ? "telefon" : g.alan, yazilan, ekipUyeleri(d));
  if (g.alan === "ad" && !deger) return reddet("zorunlu_alan", ["ad"]);
  if (g.alan === "ad") {
    const baska = d.muvekkil.kayitlar.find((k) => kayitAnahtari(k.kayitNo) !== kayitAnahtari(g.m) && !birlestirildiMi(metin(k, "durum")) && (adAyni(metin(k, "ad"), deger) || metin(k, "digerAdlar").split(/[;\n]/).some((x) => adAyni(x, deger))));
    if (baska && !g.kuskuOnay) return reddet("mukerrer_onay_gerekli", undefined, { kayitNo: baska.kayitNo });
  }
  if (g.alan === "tur") {
    if (!TURLER.includes(deger as (typeof TURLER)[number])) return reddet("gecersiz_secim", ["tur"]);
    if (deger === "Gerçek kişi" && metin(m, "vergi")) return reddet("vkn_var", ["tur"]);
  }
  if (g.alan === "eposta" && deger && !epostaGecerli(deger)) return reddet("gecersiz_eposta", ["eposta"]);
  if (g.alan === "vkn") {
    if (deger && metin(m, "tur") !== "Tüzel kişi") return reddet("alan_bu_turde_yok", ["vkn"]);
    if (deger && !/^\d{10}$/.test(deger)) return reddet("gecersiz_vkn", ["vkn"]);
  }
  if (g.alan === "buro" && deger && !d.burolar.some((b) => katla(b) === katla(deger))) return reddet("gecersiz_secim", ["buro"]);
  if (g.alan === "sorumlu" && deger && !d.ekip.some((e) => katla(e) === katla(deger))) return reddet("gecersiz_secim", ["sorumlu"]);
  if (tcVarMi(deger)) return reddet("tc_kimlik_yasak", [g.alan]);
  if (metin(m, sutun) === deger) return reddet("degisiklik_yok");

  const eskiAd = metin(m, "ad");
  const adimlar: Adim[] = [];
  const kendi: Record<string, string> = { [sutun]: deger };
  if (g.alan === "ad") {
    const var_ = metin(m, "digerAdlar").split(/[;\n]/).map((x) => katla(x.trim())).includes(katla(eskiAd));
    if (!var_ && eskiAd) kendi.digerAdlar = metin(m, "digerAdlar") ? `${metin(m, "digerAdlar")}; ${eskiAd}` : eskiAd;
  }
  const a = yazAdimi(d.muvekkil, m, kendi);
  if (a) adimlar.push(a);

  const kirli = [] as ReturnType<typeof refOf>[];
  if (g.alan === "ad") {
    // the label of every dosya of this client that still shows the old name
    for (const tur of DOSYA_TURLERI) {
      const t = d.dosyalar[tur];
      for (const k of t.kayitlar) {
        if (!baglantilar(k, "muvekkilNo").some((x) => kayitAnahtari(x) === kayitAnahtari(g.m))) continue;
        if (katla(metin(k, "muvekkil")) !== katla(eskiAd)) continue;
        const y = yazAdimi(t, k, { muvekkil: deger });
        if (y) adimlar.push(y);
        for (const h of gelecekDurusmalar(ctx, k.kayitNo)) {
          const t2 = d.durusma;
          if (!t2) continue;
          const yan: Record<string, string> = {};
          if (katla(metin(h, "davaci")) === katla(eskiAd)) yan.davaci = deger;
          if (katla(metin(h, "davali")) === katla(eskiAd)) yan.davali = deger;
          const z = yazAdimi(t2, h, yan);
          if (z) {
            adimlar.push(z);
            kirli.push(refOf(t2, h.kayitNo));
          }
        }
      }
    }
  }
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil bilgisi değişti", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [d.muvekkil, ...DOSYA_TURLERI.map((t) => d.dosyalar[t]), ...(d.durusma ? [d.durusma] : [])], ctx), kirli },
    uyarilar: [],
    etkinlik: `Müvekkil bilgisi değişti · ${g.m} · ${g.alan}`,
  };
}

export interface MuvekkilKlasorGirdi {
  komutId: string;
  kayit: string;
  /** A Drive folder link or its bare id. */
  klasor: string;
}

/** The Drive folder of a müvekkil, written into its one cell after the program opened the folder. */
export function muvekkilKlasorBagla(ctx: Baglam, g: MuvekkilKlasorGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.kayit);
  if (!m) return reddet("kayit_yok");
  const deger = g.klasor.trim();
  if (!/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/[A-Za-z0-9_-]{10,}(?:[?#/].*)?$/.test(deger) && !/^[A-Za-z0-9_-]{10,}$/.test(deger)) return reddet("klasor_gecersiz", ["klasor"]);
  const adim = yazAdimi(ctx.depo.muvekkil, m, { drive: deger });
  if (!adim) return reddet("degisiklik_yok");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil klasörü bağlandı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala([adim], [ctx.depo.muvekkil], ctx), kirli: [] },
    uyarilar: [],
    etkinlik: `Müvekkil klasörü bağlandı · ${g.kayit}`,
  };
}

export interface PasifGirdi {
  komutId: string;
  m: string;
  neden?: string;
}

/** Pasif yap: DURUM Aktif → Pasif with the reason; a warning when open dosyalar remain. */
export function muvekkilPasifYap(ctx: Baglam, g: PasifGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.m);
  if (!m) return reddet("kayit_yok");
  if (!g.neden?.trim()) return reddet("zorunlu_alan", ["neden"]);
  if (pasifMi(metin(m, "durum"))) return reddet("zaten_pasif");
  const adim = yazAdimi(ctx.depo.muvekkil, m, { durum: "Pasif", pasifNedeni: g.neden.trim() });
  if (!adim) return reddet("degisiklik_yok");
  const acik = sayilar(ctx.depo, g.m).derdest;
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil pasif yapıldı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala([adim], [ctx.depo.muvekkil], ctx), kirli: [] },
    uyarilar: acik > 0 ? [{ kod: "acik_dosya_var", p: { sayi: String(acik) } }] : [],
    etkinlik: `Müvekkil pasif yapıldı · ${g.m}`,
  };
}

/** Etkin yap: DURUM Pasif → Aktif, the reason cleared. */
export function muvekkilAktifYap(ctx: Baglam, g: PasifGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.m);
  if (!m) return reddet("kayit_yok");
  if (birlestirildiMi(metin(m, "durum"))) return reddet("birlestirildi_aktif_olmaz", undefined, { kayitNo: g.m });
  if (!pasifMi(metin(m, "durum")) && katla(metin(m, "durum")) !== katla("Aday")) return reddet("pasif_degil");
  const adim = yazAdimi(ctx.depo.muvekkil, m, { durum: "Aktif", pasifNedeni: "" });
  if (!adim) return reddet("degisiklik_yok");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil etkin yapıldı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala([adim], [ctx.depo.muvekkil], ctx), kirli: [] },
    uyarilar: [],
    etkinlik: `Müvekkil etkin yapıldı · ${g.m}`,
  };
}

/** "Aday yap": not (yet) a client. A client with open files is not turned into an enquiry. */
export function muvekkilAdayYap(ctx: Baglam, g: PasifGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.m);
  if (!m) return reddet("kayit_yok");
  if (birlestirildiMi(metin(m, "durum"))) return reddet("birlestirildi_aktif_olmaz", undefined, { kayitNo: g.m });
  const adim = yazAdimi(ctx.depo.muvekkil, m, { durum: "Aday", pasifNedeni: "" });
  if (!adim) return reddet("degisiklik_yok");
  const acik = sayilar(ctx.depo, g.m).derdest;
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkil aday yapıldı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala([adim], [ctx.depo.muvekkil], ctx), kirli: [] },
    uyarilar: acik > 0 ? [{ kod: "acik_dosya_var", p: { sayi: String(acik) } }] : [],
    etkinlik: `Müvekkil aday yapıldı · ${g.m}`,
  };
}

/** "Farklı kişiler": two look-alikes are marked as different people, on each row that does not yet say so (K-159). */
export function farkliKisiler(ctx: Baglam, g: { komutId: string; a: string; b: string }): KomutSonuc {
  const d = ctx.depo;
  const a = muvekkilBul(d, g.a);
  const b = muvekkilBul(d, g.b);
  if (!a || !b) return reddet("kayit_yok");
  if (kayitAnahtari(g.a) === kayitAnahtari(g.b)) return reddet("ayni_kayit");
  const liste = (k: typeof a) => baglantilar(k, "farkliKisiler");
  const ekle = (k: typeof a, ote: string) => (liste(k).some((x) => kayitAnahtari(x) === kayitAnahtari(ote)) ? null : yazAdimi(d.muvekkil, k, { farkliKisiler: [...liste(k), ote].join("; ") }));
  const adimlar = [ekle(a, g.b), ekle(b, g.a)].filter((x): x is Adim => x !== null);
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Farklı kişiler", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [d.muvekkil], ctx), kirli: [] },
    uyarilar: [],
    etkinlik: `Farklı kişiler olarak işaretlendi · ${g.a} · ${g.b}`,
  };
}
