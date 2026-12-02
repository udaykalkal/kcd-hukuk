import { rolleriDogrula } from "./rolAyari";
import { gunuCoz } from "../temiz/baslangic";
import { fotoDegeriGecerli } from "../kisi/foto";
import { baslikNorm } from "../../cekirdek/metin";
import { kayitAnahtari, type KayitNo, type RowRef } from "../../cekirdek/kayit";
import { pasifMi } from "../../sema/durumlar";
import { kapaliDurum } from "../sure/is";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { baglantilar, damgala, kapaliMi, metin, refOf, yazAdimi, type Baglam, type Tablo } from "../dosya/depo";
import { damga, reddet, tcVarMi, type KomutSonuc } from "../ortak";

const yok = (ad: string): KomutSonuc => reddet("sekme_yok", undefined, { sekme: ad });

function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], tablolar: Tablo[], etkinlik: string, kirli: RowRef[] = []): KomutSonuc {
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli }, uyarilar: [], etkinlik };
}

const ayarTablosu = (ctx: Baglam): Tablo | undefined => ctx.depo.baglantiTablolari?.ayar;
const ekipTablosu = (ctx: Baglam): Tablo | undefined => ctx.depo.baglantiTablolari?.ekip;
const ayarSatiri = (t: Tablo, anahtar: string) => t.kayitlar.find((k) => baslikNorm(k.kayitNo) === baslikNorm(anahtar));

/** The stored JSON of a key, or undefined when there is none or it does not parse. */
export function ayarDegeri(ctx: Baglam, anahtar: string): unknown {
  const t = ayarTablosu(ctx);
  const k = t ? ayarSatiri(t, anahtar) : undefined;
  const ham = k ? metin(k, "deger").trim() : "";
  if (!ham) return undefined;
  try {
    return JSON.parse(ham) as unknown;
  } catch {
    return ham;
  }
}

const nesne = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const bool = (x: unknown) => typeof x === "boolean";

/** The shape of every known key; an unknown key is kept as it is. */
function sekilKontrol(anahtar: string, d: unknown): boolean {
  if (anahtar === "driveYerleri") return nesne(d) && Object.values(d).every((v) => typeof v === "string");
  if (/^sureKuralOnayi\./.test(anahtar)) return d === "evet" || d === "hayir";
  if (anahtar === "ofisTalimati") return nesne(d) && typeof d.guncel === "string" && Array.isArray(d.onceki);
  if (anahtar === "uslupOrnekleri") return Array.isArray(d);
  if (anahtar === "birlesmeyenCiftler") return Array.isArray(d) && d.every((x) => typeof x === "string" && /^M-\d+\|M-\d+$/i.test(x));
  if (anahtar === "temizBaslangic") return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && gunuCoz(d) !== "";
  if (/^modelYildizlari\./.test(anahtar)) return Array.isArray(d) && d.length <= 40 && d.every((x) => nesne(x) && typeof x.anahtar === "string" && typeof x.model === "string" && x.model !== "");
  if (/^vekalet\./.test(anahtar)) return Array.isArray(d) && d.length <= 20 && !tcVarMi(JSON.stringify(d)) && d.every((x) => nesne(x) && ["tarih", "noter", "yevmiye", "sonGun", "not"].every((a) => typeof x[a] === "string") && Array.isArray(x.yetkiler));
  // a file's hearing-preparation ticks: one entry per person and hearing, each a list of the three step ids
  if (/^hazirlik\./.test(anahtar)) return nesne(d) && Object.keys(d).length <= 60 && Object.values(d).every((v) => Array.isArray(v) && v.length <= 3 && v.every((x) => x === "zaman" || x === "evrak" || x === "is"));
  if (anahtar === "asamaGorevleri") return nesne(d) && Object.values(d).every((v) => Array.isArray(v) && v.every((x) => typeof x === "string"));
  if (anahtar === "sablonGizli") return Array.isArray(d) && d.every((x) => typeof x === "string" && x !== "");
  if (ONAY_HARITALARI.includes(anahtar)) return nesne(d) && Object.values(d).every((v) => nesne(v) && typeof v.kim === "string" && v.kim !== "" && typeof v.zaman === "string" && v.zaman !== "" && (v.not === undefined || typeof v.not === "string"));
  if (anahtar === "ofisOnayGecmis") return Array.isArray(d) && d.every((x) => nesne(x) && typeof x.id === "string" && x.id !== "" && (x.ne === "onay" || x.ne === "geri") && typeof x.kim === "string" && typeof x.zaman === "string" && (x.not === undefined || typeof x.not === "string"));
  if (anahtar === "eslesmeReddedilen") return Array.isArray(d) && d.every((x) => typeof x === "string");
  if (anahtar === "asistanModelleri") return rolleriDogrula(d);
  if (/^buroProfili\./.test(anahtar)) return nesne(d);
  if (/^takvimBuro\./.test(anahtar)) return typeof d === "string";
  if (anahtar === "sabahOzeti" || anahtar === "sureHatirlatma" || anahtar === "masrafCanliYaz" || anahtar === "denemeKayitlariGoster") return bool(d);
  return true;
}

/** Settings that are a map "id → who and when" (an approval): merged with the sheet's, `cikar` takes ids out. The lawyer's confirmations (20-K-13) are two more of them. */
export const ONAY_HARITALARI: readonly string[] = ["ofisOnay", "hukukiSatirOnayi", "tarifeGunuOnayi"];

const ESIK = 20000;
/** The lines the office-approval history keeps. */
const GECMIS_SINIRI = 200;

/** One AYARLAR row written as a whole: a new key is added, a present one has its DEĞER replaced. */
function ayarPlani(ctx: Baglam, komutId: string, ad: string, anahtar: string, json: string, etkinlik: string): KomutSonuc {
  const t = ayarTablosu(ctx);
  if (!t) return yok(TUR.ayar);
  const k = ayarSatiri(t, anahtar);
  if (k) {
    const adim = yazAdimi(t, k, { deger: json });
    if (!adim) return reddet("degisiklik_yok");
    return plan(ctx, komutId, ad, [adim], [t], etkinlik);
  }
  return plan(ctx, komutId, ad, [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: anahtar as KayitNo, degerler: { anahtar, deger: json } }], [t], etkinlik);
}

/** `deger` is JSON text; plain text that is not JSON is stored as a JSON string. */
function jsonOku(deger: string): unknown {
  try {
    return JSON.parse(deger) as unknown;
  } catch {
    return deger;
  }
}

/** Lists that only grow: a pair is added, never taken away. Two people adding at nearly the same time must both stay (docs/MIMARI.md §4). */
const EKLEMELI_LISTELER: ReadonlySet<string> = new Set(["birlesmeyenCiftler", "eslesmeReddedilen", "sablonGizli"]);

/**
 * `cikar` takes items out of a list that only grows (`EKLEMELI_LISTELER`): it is the one way to remove an entry, used by
 * "Geri al" right after a pair was added. It is applied after the sheet's list is merged in, so an entry another person
 * added in the meantime stays.
 */
export function ayarYaz(ctx: Baglam, g: { komutId: string; anahtar: string; deger: string; cikar?: readonly string[] }): KomutSonuc {
  const anahtar = g.anahtar.trim();
  if (!anahtar) return reddet("zorunlu_alan", ["anahtar"]);
  if (g.deger.length > ESIK) return reddet("deger_buyuk", ["deger"]);
  let d = jsonOku(g.deger.trim());
  const t = ayarTablosu(ctx);
  const k = t ? ayarSatiri(t, anahtar) : undefined;
  const hedef = k ? k.kayitNo : anahtar;
  if (!sekilKontrol(hedef, d)) return reddet("deger_gecersiz", ["deger"]);
  // the list as the sheet holds it now stays whole: what was typed is added to it (the session reads the sheet again right before)
  if (EKLEMELI_LISTELER.has(hedef) && Array.isArray(d)) {
    const mevcut = ayarDegeri(ctx, hedef);
    if (Array.isArray(mevcut)) d = [...new Set([...mevcut.filter((x): x is string => typeof x === "string"), ...(d as string[])])];
    if (g.cikar?.length) d = (d as string[]).filter((x) => !g.cikar?.includes(x));
  }
  // the office approvals: the map is merged with the sheet's (an approval given meanwhile stays), `cikar` takes ids out; the history keeps its last 200 lines
  if (ONAY_HARITALARI.includes(hedef) && nesne(d)) {
    const mevcut = ayarDegeri(ctx, hedef);
    const birlesik: Record<string, unknown> = { ...(nesne(mevcut) ? mevcut : {}), ...d };
    for (const id of g.cikar ?? []) delete birlesik[id];
    d = birlesik;
  }
  // each stage's list is saved by itself: the other stages stay as the office has them
  if ((hedef === "asamaGorevleri" || hedef.startsWith("hazirlik.")) && nesne(d)) {
    const mevcut = ayarDegeri(ctx, hedef);
    d = { ...(nesne(mevcut) ? mevcut : {}), ...d };
  }
  if (hedef === "ofisOnayGecmis" && Array.isArray(d)) {
    const mevcut = ayarDegeri(ctx, hedef);
    const eski = Array.isArray(mevcut) ? (mevcut as unknown[]) : [];
    const var_ = new Set(eski.map((x) => JSON.stringify(x)));
    d = [...eski, ...(d as unknown[]).filter((x) => !var_.has(JSON.stringify(x)))].slice(-GECMIS_SINIRI);
  }
  const json = JSON.stringify(d);
  if (k && metin(k, "deger").trim() !== "" && JSON.stringify(jsonOku(metin(k, "deger").trim())) === json) return reddet("degisiklik_yok");
  return ayarPlani(ctx, g.komutId, "Ayar kaydedildi", hedef, json, `Ayar kaydedildi · ${hedef === "asamaGorevleri" ? "aşama görevleri" : hedef.startsWith("modelYildizlari.") ? "yıldızlı modeller" : hedef.startsWith("vekalet.") ? "vekaletname" : hedef}`);
}

const ROLLER = ["Avukat", "Ortak", "Stajyer", "Sekreter"];
const PIN_GIBI = /^\d{4,6}$|\bsk-[\w-]+/i;

function ekipAlanKontrol(ctx: Baglam, alan: string, deger: string): KomutSonuc | null {
  const v = deger.trim();
  if (tcVarMi(v)) return reddet("tc_kimlik_yasak", [alan]);
  if (PIN_GIBI.test(v)) return reddet("gizli_alan", [alan]);
  if (alan === "rol" && v !== "" && !ROLLER.includes(v) && v.length >= 40) return reddet("gecersiz_secim", ["rol"]);
  if (alan === "buro" && v !== "" && !ctx.depo.burolar.includes(v)) return reddet("gecersiz_secim", ["buro"]);
  if (alan === "eposta" && v !== "" && !v.includes("@")) return reddet("eposta_gecersiz", ["eposta"]);
  return null;
}

export interface EkipEkleGirdi {
  komutId: string;
  kisaAd: string;
  ad: string;
  rol?: string;
  buro?: string;
  eposta?: string;
  gelirKisaltmasi?: string;
}

const ALAN_ESLE: Record<string, string> = { ad: "ad", rol: "rol", buro: "buro", eposta: "eposta", gelirKisaltmasi: "gelir" };

export function ekipEkle(ctx: Baglam, g: EkipEkleGirdi): KomutSonuc {
  const t = ekipTablosu(ctx);
  if (!g.kisaAd.trim() || !g.ad.trim()) return reddet("zorunlu_alan", [g.kisaAd.trim() ? "ad" : "kisaAd"]);
  for (const [alan, v] of [["kisaAd", g.kisaAd], ["ad", g.ad], ["rol", g.rol ?? ""], ["buro", g.buro ?? ""], ["eposta", g.eposta ?? ""], ["gelirKisaltmasi", g.gelirKisaltmasi ?? ""]] as const) {
    const r = ekipAlanKontrol(ctx, alan, v);
    if (r) return r;
  }
  if (!t) return yok(TUR.ekip);
  if (t.kayitlar.some((k) => baslikNorm(k.kayitNo) === baslikNorm(g.kisaAd))) return reddet("ekip_var");
  const degerler: Record<string, string> = { kisa: g.kisaAd.trim(), ad: g.ad.trim(), aktif: "E" };
  for (const [alan, v] of [["rol", g.rol], ["buro", g.buro], ["eposta", g.eposta], ["gelir", g.gelirKisaltmasi]] as const) if (v?.trim()) degerler[alan] = v.trim();
  return plan(ctx, g.komutId, "Ekibe kişi eklendi", [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: g.kisaAd.trim() as KayitNo, degerler }], [t], `Ekibe kişi eklendi · ${g.kisaAd.trim()}`);
}

const aktifMi = (k: { alanlar: Record<string, { deger: unknown; ham: string } | undefined> }): boolean => /^e/i.test((k.alanlar.aktif?.ham ?? "").trim());

export function ekipDuzenle(ctx: Baglam, g: { komutId: string; kisaAd: string; alan: string; deger: string }): KomutSonuc {
  const t = ekipTablosu(ctx);
  const k = t?.kayitlar.find((x) => baslikNorm(x.kayitNo) === baslikNorm(g.kisaAd));
  if (!t || !k) return reddet("ekip_yok");
  if (!aktifMi(k)) return reddet("ekip_pasif");
  const hedef = ALAN_ESLE[g.alan];
  if (!hedef) return reddet("gecersiz_secim", ["alan"]);
  if (g.alan === "ad" && !g.deger.trim()) return reddet("zorunlu_alan", ["ad"]);
  const r = ekipAlanKontrol(ctx, g.alan, g.deger);
  if (r) return r;
  const adim = yazAdimi(t, k, { [hedef]: g.deger.trim() });
  if (!adim) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Kişi bilgisi düzeltildi", [adim], [t], `Kişi bilgisi düzeltildi · ${k.kayitNo} · ${g.alan}`);
}

/**
 * A person's own photo (EKİP · FOTOĞRAF, an optional column): a small picture data URL, or an empty text to go back to the
 * built-in one. A person changes only their own; `yonetici` (the page proved the key store's yönetici) may also clear
 * anyone's. An older file with no such column is refused plainly, it is not written into the wrong place.
 */
export function ekipFoto(ctx: Baglam, g: { komutId: string; kisaAd: string; foto: string; yonetici?: boolean }): KomutSonuc {
  const t = ekipTablosu(ctx);
  const k = t?.kayitlar.find((x) => baslikNorm(x.kayitNo) === baslikNorm(g.kisaAd));
  if (!t || !k) return reddet("ekip_yok");
  if (!fotoDegeriGecerli(g.foto)) return reddet("foto_gecersiz", ["foto"]);
  const kendisi = baslikNorm(ctx.kim) === baslikNorm(k.kayitNo);
  if (!kendisi && !(g.yonetici === true && g.foto === "")) return reddet("foto_baskasi");
  if (t.eksik.has("foto")) return reddet("foto_sutunu_yok");
  const adim = yazAdimi(t, k, { foto: g.foto });
  if (!adim) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, g.foto === "" ? "Fotoğraf varsayılana döndü" : "Fotoğraf değiştirildi", [adim], [t], `${g.foto === "" ? "Fotoğraf varsayılana döndü" : "Fotoğraf değiştirildi"} · ${k.kayitNo}`);
}

/**
 * A person leaves the team: the open dosyalar and the open görevler they carry go to the successor, then AKTİF becomes H,
 * all in one plan. Closed dosyalar and completed görevler are not rewritten.
 */
/**
 * Open work that passes from one lawyer to another (plan D15, D19): the open tasks and deadlines `eski` holds, of the
 * files `dosyaMi` names. Finished and cancelled ones stay with whoever did them. The rows are marked for the calendar,
 * so the entries the program made follow the new person; entries typed by hand are never touched.
 */
function isleriDevret(ctx: Baglam, eski: (v: string) => boolean, yeni: string, dosyaMi: (no: string) => boolean): { adimlar: Adim[]; tablolar: Tablo[]; kirli: RowRef[] } {
  const adimlar: Adim[] = [];
  const tablolar: Tablo[] = [];
  const kirli: RowRef[] = [];
  const bitmis: Record<"gorev" | "sure", (durum: string) => boolean> = { gorev: (d) => /^(tamamland|iptal|i̇ptal|İptal)/i.test(d), sure: kapaliDurum };
  for (const tur of ["gorev", "sure"] as const) {
    const t = ctx.depo.kayitTablolari[tur];
    for (const satir of t?.kayitlar ?? []) {
      if (!t || bitmis[tur](metin(satir, "durum").trim()) || !eski(metin(satir, "sorumlu")) || !dosyaMi(baglantilar(satir, "dosyaNo")[0] ?? metin(satir, "dosyaNo"))) continue;
      adimlar.push({ tur: "yaz", ref: refOf(t, satir.kayitNo), hucreler: [{ alan: "sorumlu", once: metin(satir, "sorumlu"), sonra: yeni }] });
      kirli.push(refOf(t, satir.kayitNo));
      if (!tablolar.includes(t)) tablolar.push(t);
    }
  }
  return { adimlar, tablolar, kirli };
}

export function ekipPasifYap(ctx: Baglam, g: { komutId: string; kisaAd: string; halef: string }): KomutSonuc {
  const t = ekipTablosu(ctx);
  const k = t?.kayitlar.find((x) => baslikNorm(x.kayitNo) === baslikNorm(g.kisaAd));
  if (!t || !k) return reddet("ekip_yok");
  if (!aktifMi(k)) return reddet("ekip_pasif");
  const aktifler = t.kayitlar.filter(aktifMi);
  if (aktifler.length <= 1) return reddet("son_aktif_uye");
  const h = t.kayitlar.find((x) => baslikNorm(x.kayitNo) === baslikNorm(g.halef));
  if (!h || !aktifMi(h) || h === k) return reddet("halef_yok");
  const adimlar: Adim[] = [];
  const tablolar: Tablo[] = [t];
  const ayni = (v: string) => baslikNorm(v) === baslikNorm(k.kayitNo);
  const devret = (tablo: Tablo, satirlar: Tablo["kayitlar"]) => {
    for (const satir of satirlar) {
      adimlar.push({ tur: "yaz", ref: refOf(tablo, satir.kayitNo), hucreler: [{ alan: "sorumlu", once: metin(satir, "sorumlu"), sonra: h.kayitNo }] });
      if (!tablolar.includes(tablo)) tablolar.push(tablo);
    }
  };
  for (const d of Object.values(ctx.depo.dosyalar)) devret(d, d.kayitlar.filter((x) => !kapaliMi(x) && ayni(metin(x, "sorumlu"))));
  const m = ctx.depo.muvekkil;
  devret(m, m.kayitlar.filter((x) => !pasifMi(metin(x, "durum")) && ayni(metin(x, "sorumlu"))));
  const isler = isleriDevret(ctx, ayni, h.kayitNo, () => true);
  adimlar.push(...isler.adimlar);
  tablolar.push(...isler.tablolar.filter((x) => !tablolar.includes(x)));
  adimlar.push({ tur: "yaz", ref: refOf(t, k.kayitNo), hucreler: [{ alan: "aktif", once: metin(k, "aktif"), sonra: "H" }] });
  return plan(ctx, g.komutId, "Kişi pasif yapıldı", adimlar, tablolar, `Kişi pasif yapıldı · ${k.kayitNo} → ${h.kayitNo}`, isler.kirli);
}

export interface SorumluGirdi {
  komutId: string;
  tur: "dosya" | "muvekkil";
  no: string;
  sorumlu: string;
  /** Also move the open work the previous lawyer holds: for a file its tasks and deadlines, for a client also the files. */
  acikIsler?: boolean;
}

/** "Sorumluyu değiştir" on a file or a client (plan D15), in one plan, undone as one. */
export function sorumluDegistir(ctx: Baglam, g: SorumluGirdi): KomutSonuc {
  const yeni = ekipTablosu(ctx)?.kayitlar.find((x) => aktifMi(x) && baslikNorm(x.kayitNo) === baslikNorm(g.sorumlu))?.kayitNo;
  if (!yeni) return reddet("gecersiz_secim", ["sorumlu"]);
  const ayniNo = (a: string, b: string) => kayitAnahtari(a) === kayitAnahtari(b);
  const dosyaTablolari = Object.values(ctx.depo.dosyalar);
  const hedefTablo = g.tur === "muvekkil" ? ctx.depo.muvekkil : dosyaTablolari.find((t) => t.kayitlar.some((x) => ayniNo(x.kayitNo, g.no)));
  const hedef = hedefTablo?.kayitlar.find((x) => ayniNo(x.kayitNo, g.no));
  if (!hedefTablo || !hedef) return reddet("kayit_yok");
  const once = metin(hedef, "sorumlu");
  if (baslikNorm(once) === baslikNorm(yeni)) return reddet("degisiklik_yok");
  const eski = (v: string) => baslikNorm(v) === baslikNorm(once);
  const adimlar: Adim[] = [{ tur: "yaz", ref: refOf(hedefTablo, hedef.kayitNo), hucreler: [{ alan: "sorumlu", once, sonra: yeni }] }];
  const tablolar: Tablo[] = [hedefTablo];
  let kirli: RowRef[] = [];
  if (g.acikIsler) {
    const dosyalar = new Set<string>(g.tur === "dosya" ? [kayitAnahtari(g.no)] : []);
    if (g.tur === "muvekkil") {
      for (const t of dosyaTablolari) {
        for (const x of t.kayitlar) {
          if (kapaliMi(x) || !baglantilar(x, "muvekkilNo").some((n) => ayniNo(n, g.no))) continue;
          dosyalar.add(kayitAnahtari(x.kayitNo));
          if (!eski(metin(x, "sorumlu"))) continue;
          adimlar.push({ tur: "yaz", ref: refOf(t, x.kayitNo), hucreler: [{ alan: "sorumlu", once: metin(x, "sorumlu"), sonra: yeni }] });
          if (!tablolar.includes(t)) tablolar.push(t);
        }
      }
    }
    const isler = isleriDevret(ctx, eski, yeni, (no) => no !== "" && dosyalar.has(kayitAnahtari(no)));
    adimlar.push(...isler.adimlar);
    tablolar.push(...isler.tablolar);
    kirli = isler.kirli;
  }
  return plan(ctx, g.komutId, "Sorumlu değişti", adimlar, tablolar, `Sorumlu değişti · ${hedef.kayitNo} · ${once || "—"} → ${yeni}`, kirli);
}

export interface BuroDegistirGirdi {
  komutId: string;
  tur: "dosya" | "muvekkil";
  no: string;
  buro: string;
  /** For a client: also move their open files that stand in the office the client leaves. */
  acikDosyalar?: boolean;
}

/** "Büroyu değiştir" on a file or a client (publish 1.16), in one plan, undone as one. */
export function buroDegistir(ctx: Baglam, g: BuroDegistirGirdi): KomutSonuc {
  const yeni = ctx.depo.burolar.find((b) => baslikNorm(b) === baslikNorm(g.buro));
  if (!yeni) return reddet("gecersiz_secim", ["buro"]);
  const ayniNo = (a: string, b: string) => kayitAnahtari(a) === kayitAnahtari(b);
  const dosyaTablolari = Object.values(ctx.depo.dosyalar);
  const hedefTablo = g.tur === "muvekkil" ? ctx.depo.muvekkil : dosyaTablolari.find((t) => t.kayitlar.some((x) => ayniNo(x.kayitNo, g.no)));
  const hedef = hedefTablo?.kayitlar.find((x) => ayniNo(x.kayitNo, g.no));
  if (!hedefTablo || !hedef) return reddet("kayit_yok");
  const once = metin(hedef, "buro");
  if (baslikNorm(once) === baslikNorm(yeni)) return reddet("degisiklik_yok");
  const adimlar: Adim[] = [{ tur: "yaz", ref: refOf(hedefTablo, hedef.kayitNo), hucreler: [{ alan: "buro", once, sonra: yeni }] }];
  const tablolar: Tablo[] = [hedefTablo];
  if (g.tur === "muvekkil" && g.acikDosyalar) {
    for (const t of dosyaTablolari) {
      for (const x of t.kayitlar) {
        if (kapaliMi(x) || !baglantilar(x, "muvekkilNo").some((n) => ayniNo(n, g.no)) || baslikNorm(metin(x, "buro")) !== baslikNorm(once)) continue;
        adimlar.push({ tur: "yaz", ref: refOf(t, x.kayitNo), hucreler: [{ alan: "buro", once: metin(x, "buro"), sonra: yeni }] });
        if (!tablolar.includes(t)) tablolar.push(t);
      }
    }
  }
  return plan(ctx, g.komutId, "Büro değişti", adimlar, tablolar, `Büro değişti · ${hedef.kayitNo} · ${once || "—"} → ${yeni}`);
}

const DRIVE_ID = /^[\w-]{6,}$/;
const DRIVE_YERLERI = ["müvekkil", "dosya", "sablon", "emsal", "tebligat", "sohbet", "dosyasiz"];

export function buroProfiliKaydet(ctx: Baglam, g: { komutId: string; kod: string; tamAd?: string; vekil?: string; antet?: string; logo?: string }): KomutSonuc {
  if (!ctx.depo.burolar.includes(g.kod)) return reddet("buro_yok");
  if (g.logo !== undefined && g.logo !== "" && !DRIVE_ID.test(g.logo)) return reddet("logo_gecersiz", ["logo"]);
  const anahtar = `buroProfili.${g.kod}`;
  const onceki = ayarDegeri(ctx, anahtar);
  const eski = nesne(onceki) ? onceki : {};
  const yeni: Record<string, unknown> = { ...eski };
  for (const alan of ["tamAd", "vekil", "antet", "logo"] as const) {
    const v = g[alan];
    if (v !== undefined) yeni[alan] = v.trim();
  }
  if (JSON.stringify(yeni) === JSON.stringify(eski)) return reddet("degisiklik_yok");
  return ayarPlani(ctx, g.komutId, "Büro profili kaydedildi", anahtar, JSON.stringify(yeni), `Büro profili kaydedildi · ${g.kod}`);
}

export function driveYeriDegistir(ctx: Baglam, g: { komutId: string; yer: string; klasorId: string }): KomutSonuc {
  if (!DRIVE_YERLERI.includes(g.yer)) return reddet("gecersiz_secim", ["yer"]);
  const id = g.klasorId.trim();
  if (!id) return reddet("zorunlu_alan", ["klasorId"]);
  if (ctx.depo.yabanciKlasorler?.has(id)) return reddet("klasor_disi", ["klasorId"]);
  const onceki = ayarDegeri(ctx, "driveYerleri");
  const eski = nesne(onceki) ? onceki : {};
  if (eski[g.yer] === id) return reddet("degisiklik_yok");
  return ayarPlani(ctx, g.komutId, "Drive yeri kaydedildi", "driveYerleri", JSON.stringify({ ...eski, [g.yer]: id }), `Drive yeri kaydedildi · ${g.yer}`);
}

const TALIMAT_ESIK = 8000;
const SURUM = 5;

/** The office instruction keeps the five versions before it inside the one cell. */
export function ofisTalimatiKaydet(ctx: Baglam, g: { komutId: string; metin: string }): KomutSonuc {
  if (g.metin.length > TALIMAT_ESIK) return reddet("deger_buyuk", ["metin"]);
  const onceki = ayarDegeri(ctx, "ofisTalimati");
  const eski = nesne(onceki) && typeof onceki.guncel === "string" && Array.isArray(onceki.onceki) ? { guncel: onceki.guncel, onceki: onceki.onceki as unknown[] } : null;
  if ((eski?.guncel ?? "") === g.metin) return reddet("degisiklik_yok");
  const z = damga(ctx.simdi, "").split(" · ")[0] ?? "";
  const gecmis = eski && eski.guncel !== "" ? [{ metin: eski.guncel, kim: ctx.kim, at: z }, ...eski.onceki] : (eski?.onceki ?? []);
  return ayarPlani(ctx, g.komutId, "Ofis talimatı kaydedildi", "ofisTalimati", JSON.stringify({ guncel: g.metin, onceki: gecmis.slice(0, SURUM) }), "Ofis talimatı kaydedildi");
}

export function uslupOrnegiEkle(ctx: Baglam, g: { komutId: string; tur: string; metin: string; kaynak?: string }): KomutSonuc {
  if (!g.tur.trim() || !g.metin.trim()) return reddet("zorunlu_alan", [g.tur.trim() ? "metin" : "tur"]);
  if (tcVarMi(g.metin)) return reddet("tc_kimlik_yasak", ["metin"]);
  if (g.kaynak !== undefined && g.kaynak !== "") {
    const var_ = Object.values(ctx.depo.dosyalar).some((d) => d.kayitlar.some((k) => baslikNorm(k.kayitNo) === baslikNorm(g.kaynak ?? "")));
    if (!var_) return reddet("kayit_yok", ["kaynak"]);
  }
  const onceki = ayarDegeri(ctx, "uslupOrnekleri");
  const liste = Array.isArray(onceki) ? onceki : [];
  if (liste.some((x) => nesne(x) && x.tur === g.tur.trim() && x.metin === g.metin.trim())) return reddet("ayni_kayit");
  const z = damga(ctx.simdi, "").split(" · ")[0] ?? "";
  const yeni = { tur: g.tur.trim(), metin: g.metin.trim(), ...(g.kaynak ? { kaynak: g.kaynak } : {}), kim: ctx.kim, at: z };
  return ayarPlani(ctx, g.komutId, "Üslup örneği eklendi", "uslupOrnekleri", JSON.stringify([...liste, yeni]), "Üslup örneği eklendi");
}

/**
 * "Dışa aktarıldı": the one activity line of the Excel export (Ayarlar › Veri ve bakım). It changes no data: the plan has no step of
 * its own, the runner adds the line. The text names how many tables and rows left, never a name or an amount.
 */
export function disaAktarildi(ctx: Baglam, g: { komutId: string; tablo: number; satir: number }): KomutSonuc {
  if (!Number.isInteger(g.tablo) || !Number.isInteger(g.satir) || g.tablo < 0 || g.satir < 0) return reddet("deger_gecersiz", ["tablo"]);
  return plan(ctx, g.komutId, "disaAktarildi", [], [], `Dışa aktarıldı · ${g.tablo} tablo · ${g.satir} satır`);
}

/**
 * "Toplu içe aktarıldı": the one activity line of the bulk import (Ayarlar › Ofis › Toplu içe aktar). It changes no data: the
 * figures and approvals were written by their own commands; the runner adds the line with the two counts.
 */
export function topluIceAktarildi(ctx: Baglam, g: { komutId: string; rakam: number; onay: number }): KomutSonuc {
  if (!Number.isInteger(g.rakam) || !Number.isInteger(g.onay) || g.rakam < 0 || g.onay < 0) return reddet("deger_gecersiz", ["rakam"]);
  return plan(ctx, g.komutId, "topluIceAktarildi", [], [], `Toplu içe aktarıldı · ${g.rakam} rakam · ${g.onay} onay`);
}
