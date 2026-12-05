import { bugun as istanbulGunu, gunMetni, tarihOku, type IsoTarih } from "../cekirdek/tarih";
import { kidemDonemi } from "../alan/hukuk/kidemTavani";
import { onayKalemleri, onayHaritasi } from "../alan/hesap/ofisOnay";
import { RESMI_TABLOLAR, resmiTablo, satirGoster, satirKontrol, type TabloTanimi } from "../alan/hukuk/tablolar";
import type { Magaza } from "../oturum/baglan";
import type { Oturum } from "../oturum/oturum";
import { depoKur } from "../oturum/komutlar";
import { OFIS_ONAY_ANAHTARI, OFIS_ONAY_GECMIS_ANAHTARI } from "./ofisOnay";
import { kayitSonucu, kendiYazilir, redKodu } from "../oturum/kayitSonucu";

/**
 * Ayarlar › Ofis › Toplu içe aktar: a file of checked figures and approvals is read, checked line by line against the
 * program's own Resmî tablolar definitions and the calculator list, shown as a dry run, and only then written, through the
 * very commands a person uses by hand (no second path). Nothing is applied while any line is wrong.
 */

export type Durum = "Yeni" | "Değişecek" | "Aynı" | "Hata";
export interface Sayac {
  yeni: number;
  degisecek: number;
  ayni: number;
  hata: number;
}
export interface RakamSatiri {
  tur: "rakam";
  sira: number;
  durum: Durum;
  /** What the lawyer reads: table · field (or the date of a date table). */
  ad: string;
  eski?: string;
  yeni?: string;
  neden: string[];
  /** For the write. */
  yazi?: { tablo: string; a: string; /** The stored name of the row this replaces, when it differs from `a` (the undated severance row). */ eskiA?: string; b: string; kaynak: string };
}
export interface OnaySatiri {
  tur: "onay";
  sira: number;
  durum: Durum;
  ad: string;
  yeni?: string;
  neden: string[];
  yazi?: { id: string; not: string };
}
export interface Onizleme {
  /** The file as a whole cannot be read (not JSON, wrong shape). */
  genelHata?: string;
  satirlar: (RakamSatiri | OnaySatiri)[];
  sayac: Sayac;
}

/** The text put in front of every note an import writes, so the history names the person who applied it. */
const dogrulayanOnEki = (ad: string, gun: string): string => `Doğrulayan: ${ad} (toplu içe aktarma, ${gun}) · `;
const NOT_SINIRI = 300;
const GECMIS_NOT_SINIRI = 100;
const PARCA = 8;

const nesne = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const sayacBos = (): Sayac => ({ yeni: 0, degisecek: 0, ayni: 0, hata: 0 });
const SAYAC_ANAHTARI: Record<Durum, keyof Sayac> = { Yeni: "yeni", Değişecek: "degisecek", Aynı: "ayni", Hata: "hata" };

const RAKAM_ANAHTARLARI = new Set(["tablo", "alan", "satir", "deger", "gecerliBas", "gecerliSon", "kaynak", "okunma", "guven", "birim"]);
const ONAY_ANAHTARLARI = new Set(["id", "not"]);
const KOD_METNI: Record<string, string> = {
  zorunlu_alan: "değer boş",
  gecersiz_tarih: "tarih okunamadı",
  oran_gecersiz: "oran okunamadı (yüzde olarak, en çok üç ondalık: binde 9,48 = 0,948)",
  deger_adi_yok: "bu tabloda böyle bir alan yok",
  tutar_gecersiz: "tutar okunamadı ya da sıfırdan büyük değil (TL olarak: 1.234,50)",
};
const TL_TAVANI = 10_000_000_000 * 100;
const YUZDE_TAVANI = 100_000;

/** The names of the unit a file may state for a figure. */
const birimAdi = (tur: "tl" | "yuzde" | "endeks"): string => (tur === "tl" ? "TL" : tur === "yuzde" ? "yüzde" : "endeks");
function birimOku(x: unknown): "tl" | "yuzde" | "endeks" | null {
  if (typeof x !== "string") return null;
  const s = x.trim().toLocaleLowerCase("tr").replace(/[%₺]/g, (c) => (c === "%" ? "yüzde" : "tl"));
  return s === "tl" ? "tl" : s === "yüzde" || s === "yuzde" ? "yuzde" : s === "endeks" ? "endeks" : null;
}
/** 'yüksek' and 'orta' are taken; 'düşük' and anything else are refused. */
function guvenOku(x: unknown): "yüksek" | "orta" | "düşük" | null {
  if (typeof x !== "string") return null;
  const s = x.trim().toLocaleLowerCase("tr");
  return s === "yüksek" || s === "yuksek" || s === "high" ? "yüksek" : s === "orta" || s === "medium" ? "orta" : s === "düşük" || s === "dusuk" || s === "low" ? "düşük" : null;
}
const degerMetni = (x: unknown): string | null => (typeof x === "string" && x.trim() !== "" ? x.trim() : typeof x === "number" && Number.isFinite(x) ? String(x).replace(".", ",") : null);
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

function rakamKontrol(h: unknown, sira: number, depo: ReturnType<typeof depoKur>, bugun: IsoTarih, goruldu: Set<string>): RakamSatiri {
  const hatalar: string[] = [];
  const bos = (ad: string): RakamSatiri => ({ tur: "rakam", sira, durum: "Hata", ad, neden: hatalar });
  if (!nesne(h)) {
    hatalar.push("kalem bir nesne olmalı");
    return bos(`Rakam ${sira}`);
  }
  for (const k of Object.keys(h)) if (!RAKAM_ANAHTARLARI.has(k)) hatalar.push(`bilinmeyen anahtar “${k}”`);
  const tabloAdi = typeof h.tablo === "string" ? h.tablo.trim() : "";
  const t: TabloTanimi | undefined = RESMI_TABLOLAR.find((x) => x.ad === tabloAdi);
  if (!t) {
    hatalar.push(tabloAdi ? `bilinmeyen tablo “${tabloAdi}”` : "tablo yazılmamış");
    return bos(`Rakam ${sira}`);
  }
  if (t.salt) hatalar.push("bu tablo salt okunur");
  let alan = "";
  const ham = h.alan !== undefined ? h.alan : h.satir;
  if (t.tur === "parametre") {
    alan = typeof ham === "string" ? ham.trim() : "";
    if (!alan) hatalar.push("alan yazılmamış");
    else if (!t.degerler?.some((v) => v.ad === alan)) hatalar.push(`“${alan}” bu tabloda yok`);
  } else if (ham !== undefined) hatalar.push("tarihli tabloda alan olmaz: kalemi geçerlilik tarihi belirler");
  // dates: the start is the row of a date table; for the others it is kept in the history line
  const bas = typeof h.gecerliBas === "string" ? tarihOku(h.gecerliBas) : null;
  if (!bas || !bas.ok) hatalar.push("geçerlilik başlangıcı (gecerliBas) yok ya da okunamadı");
  let son: string | null = null;
  if (h.gecerliSon !== undefined) {
    const s = typeof h.gecerliSon === "string" ? tarihOku(h.gecerliSon) : null;
    if (!s || !s.ok) hatalar.push("geçerlilik sonu (gecerliSon) okunamadı");
    else if (bas?.ok && s.deger < bas.deger) hatalar.push("geçerlilik sonu başlangıçtan önce");
    else son = s.deger;
  }
  const okunma = typeof h.okunma === "string" ? tarihOku(h.okunma) : null;
  if (!okunma || !okunma.ok) hatalar.push("okunma tarihi (okunma) yok ya da okunamadı");
  else if (okunma.deger > bugun) hatalar.push("okunma tarihi gelecekte");
  // a table with one value per field holds today's figure: an ended or a future period must not replace it
  // the severance ceiling is a dated table: its period is its key, so an ended or a coming period is a normal row
  const donemli = t.ad === "kidem-tavani";
  if (donemli && son === null) hatalar.push("geçerlilik sonu (gecerliSon) yazılmalı: kıdem tavanı dönemiyle birlikte saklanır");
  if (t.tur !== "oran" && !donemli) {
    if (son !== null && son < bugun) hatalar.push(`bu rakamın süresi ${trGun(son)} günü bitmiş; yeni dönemin rakamını yazın`);
    if (bas?.ok && bas.deger > bugun) hatalar.push(`bu rakam ${trGun(bas.deger)} gününde yürürlüğe girecek; o gün yazın`);
  }
  const kaynak = typeof h.kaynak === "string" ? h.kaynak.trim() : "";
  if (!/^https?:\/\/[^\s]+$/.test(kaynak)) hatalar.push("kaynak bir internet adresi olmalı (https://…)");
  const guven = guvenOku(h.guven);
  if (guven === null) hatalar.push("güven yüksek ya da orta olmalı");
  else if (guven === "düşük") hatalar.push("düşük güvenli rakam içe aktarılmaz; ofis girecek");
  const deger = degerMetni(h.deger);
  if (deger === null) hatalar.push("değer (deger) yok");
  const a = t.tur === "oran" ? (bas?.ok ? bas.deger : "") : donemli ? (bas?.ok && son ? `${bas.deger} – ${son}` : "") : alan;
  const etiket = t.tur === "oran" ? `${t.baslik} · ${bas?.ok ? trGun(bas.deger) : "?"}` : `${t.baslik} · ${alan || "?"}`;
  // the figure itself, with the app's own checks (the same ones a typed row meets)
  let yeniGoster: string | undefined;
  let b = "";
  if (hatalar.length === 0 && deger !== null) {
    const x = satirKontrol(t, { a: t.tur === "oran" ? trGun(a) : a, b: deger });
    if ("durum" in x) hatalar.push(x.durum === "reddedildi" ? (KOD_METNI[x.kod] ?? `değer geçersiz (${x.kod})`) : "değer geçersiz");
    else {
      const tur = t.tur === "oran" ? (t.birim === "endeks" ? "endeks" : "yuzde") : (t.degerler?.find((v) => v.ad === alan)?.tur ?? "tl");
      const istenen = h.birim === undefined ? null : birimOku(h.birim);
      if (h.birim !== undefined && istenen === null) hatalar.push("birim okunamadı (TL, yüzde ya da endeks)");
      else if (istenen !== null && istenen !== tur) hatalar.push(`birim uyuşmuyor: alan ${birimAdi(tur)} bekliyor, dosya ${birimAdi(istenen)} diyor`);
      else if (tur === "yuzde" && x.b > YUZDE_TAVANI) hatalar.push("oran yüzde 100'ü aşıyor; binde/onbinde değerini yüzdeye çevirdiniz mi?");
      else if (tur === "tl" && x.b > TL_TAVANI) hatalar.push("tutar çok büyük; TL olarak yazın");
      else {
        const eski = depo.ok ? resmiTablo(depo.deger, t.ad) : null;
        if (eski?.bozuk) hatalar.push("kayıtlı tablo okunamıyor");
        else {
          const anahtar = `${t.ad}\u0000${x.a}`;
          if (goruldu.has(anahtar)) hatalar.push("aynı rakam dosyada iki kez var");
          goruldu.add(anahtar);
          // the one undated row stored before the table was dated stands for its half-year: the same period is the same row
          const var_ = eski?.satirlar.find((s) => s.a === x.a) ?? (donemli ? eski?.satirlar.find((s) => { const d = kidemDonemi(s.a); return d !== null && `${d.bas} – ${d.son}` === x.a; }) : undefined);
          yeniGoster = satirGoster(t, { a: x.a, b: x.b });
          b = deger;
          if (hatalar.length === 0) {
            const yazi = { tablo: t.ad, a: t.tur === "oran" ? trGun(x.a) : x.a, ...(var_ && var_.a !== x.a ? { eskiA: var_.a } : {}), b, kaynak: `${kaynak} · geçerli ${trGun(bas?.ok ? bas.deger : "")}${son ? `–${trGun(son)}` : ""} · okunma ${trGun(okunma?.ok ? okunma.deger : "")} · güven ${guven}` };
            if (!var_) return { tur: "rakam", sira, durum: "Yeni", ad: etiket, yeni: yeniGoster, neden: [], yazi };
            if (var_.b === x.b) return { tur: "rakam", sira, durum: "Aynı", ad: etiket, eski: satirGoster(t, var_), yeni: yeniGoster, neden: [] };
            return { tur: "rakam", sira, durum: "Değişecek", ad: etiket, eski: satirGoster(t, var_), yeni: yeniGoster, neden: [], yazi };
          }
        }
      }
    }
  }
  return { tur: "rakam", sira, durum: "Hata", ad: etiket, ...(yeniGoster ? { yeni: yeniGoster } : {}), neden: hatalar };
}

/** The dry run: what the file would add, change, leave as it is, and every line that cannot be taken. Nothing is written. */
export function onizle(metin: string, m: Magaza | null, simdi: Date): Onizleme {
  const bos: Onizleme = { satirlar: [], sayac: sayacBos() };
  const genel = (s: string): Onizleme => ({ ...bos, genelHata: s });
  if (!metin.trim()) return genel("Dosya boş.");
  let j: unknown;
  try {
    j = JSON.parse(metin);
  } catch {
    return genel("Dosya okunamadı: geçerli bir JSON değil.");
  }
  if (!nesne(j)) return genel("Dosya bir nesne olmalı: { \"rakamlar\": [...], \"onaylar\": [...] }.");
  for (const k of Object.keys(j)) if (k !== "rakamlar" && k !== "onaylar") return genel(`Dosyada bilinmeyen anahtar var: “${k}”.`);
  if ((j.rakamlar !== undefined && !Array.isArray(j.rakamlar)) || (j.onaylar !== undefined && !Array.isArray(j.onaylar))) return genel("“rakamlar” ve “onaylar” birer liste olmalı.");
  const rakamlar = (j.rakamlar ?? []) as unknown[];
  const onaylar = (j.onaylar ?? []) as unknown[];
  if (rakamlar.length + onaylar.length === 0) return genel("Dosyada ne rakam ne onay var.");
  const depo = m ? depoKur(m) : ({ ok: false } as ReturnType<typeof depoKur>);
  if (!m || !depo.ok) return genel("Ofis bağlantısı okunamadı; önce bağlanın.");
  const bugun = istanbulGunu(simdi);
  const goruldu = new Set<string>();
  const satirlar: (RakamSatiri | OnaySatiri)[] = [];
  rakamlar.forEach((h, i) => satirlar.push(rakamKontrol(h, i + 1, depo, bugun, goruldu)));

  // approvals: a calculator that still needs a figure is refused unless that figure is entered or comes in the same file
  const kalemler = onayKalemleri();
  const harita = onayHaritasi(m.baglanti?.ayarlar?.[OFIS_ONAY_ANAHTARI]);
  const dosyadaki = new Set(satirlar.flatMap((s) => (s.tur === "rakam" && s.durum !== "Hata" && s.yazi ? [s.yazi.tablo] : [])));
  const mevcut = (tablo: string): boolean => (depo.ok ? (resmiTablo(depo.deger, tablo)?.satirlar.length ?? 0) > 0 : false);
  const onayGoruldu = new Set<string>();
  onaylar.forEach((h, i) => {
    const sira = i + 1;
    const hatalar: string[] = [];
    if (!nesne(h)) {
      satirlar.push({ tur: "onay", sira, durum: "Hata", ad: `Onay ${sira}`, neden: ["kalem bir nesne olmalı"] });
      return;
    }
    for (const k of Object.keys(h)) if (!ONAY_ANAHTARLARI.has(k)) hatalar.push(`bilinmeyen anahtar “${k}”`);
    const id = typeof h.id === "string" ? h.id.trim() : "";
    const k = kalemler.find((x) => x.id === id);
    if (!k) hatalar.push(id ? `bilinmeyen hesap “${id}”` : "id yazılmamış");
    const not = typeof h.not === "string" ? h.not.trim() : "";
    if (!not) hatalar.push("not yazılmamış (neyin kontrol edildiği tek satır)");
    else if (/[\r\n]/.test(not)) hatalar.push("not tek satır olmalı");
    else if (not.length > NOT_SINIRI) hatalar.push(`not ${NOT_SINIRI} karakterden uzun`);
    if (id) {
      if (onayGoruldu.has(id)) hatalar.push("aynı hesap dosyada iki kez var");
      onayGoruldu.add(id);
    }
    if (k && hatalar.length === 0 && !Object.prototype.hasOwnProperty.call(harita, id)) {
      for (const tablo of k.rakam) {
        if (!mevcut(tablo) && !dosyadaki.has(tablo)) hatalar.push(`onaylanamaz: hesap “${RESMI_TABLOLAR.find((x) => x.ad === tablo)?.baslik ?? tablo}” rakamını bekliyor; ne kayıtlı ne dosyada`);
      }
    }
    const ad = k?.ad ?? `Onay ${sira}`;
    if (hatalar.length) satirlar.push({ tur: "onay", sira, durum: "Hata", ad, neden: hatalar });
    else if (Object.prototype.hasOwnProperty.call(harita, id)) satirlar.push({ tur: "onay", sira, durum: "Aynı", ad, neden: [] });
    else satirlar.push({ tur: "onay", sira, durum: "Yeni", ad, yeni: "Onaylanacak", neden: [], yazi: { id, not } });
  });
  const sayac = sayacBos();
  for (const s of satirlar) sayac[SAYAC_ANAHTARI[s.durum]] += 1;
  return { satirlar, sayac };
}

export const uygulanabilirMi = (o: Onizleme): boolean => !o.genelHata && o.sayac.hata === 0 && o.sayac.yeni + o.sayac.degisecek > 0;

export interface UygulaSonucu {
  rakam: number;
  onay: number;
  /** R-5: written answers that clashed (nothing written: someone else changed the cell) and answers kept on the waiting list. */
  cakisma: number;
  bekliyor: number;
  /** The reason the run stopped early; what was written before stays (a second run carries on). */
  hata?: string;
  denetimYazildi: boolean;
}

/**
 * Writes the dry run. Figures go through `resmiTabloSatirEkle` / `resmiTabloSatirDuzelt` (the commands of the Resmî tablolar
 * screen) and approvals through `ayarYaz` on `ofisOnay` / `ofisOnayGecmis` (the commands of Ofis onayları), with the name of the
 * person who applied it (`kimAdi`) in the note. Stops at the first refusal. One audit line at the end.
 */
export async function uygula(islem: Oturum, o: Onizleme, kim: string, simdi: Date, kimAdi: string = kim): Promise<UygulaSonucu> {
  const s: UygulaSonucu = { rakam: 0, onay: 0, cakisma: 0, bekliyor: 0, denetimYazildi: true };
  if (!uygulanabilirMi(o)) return { ...s, hata: "Dosyada hata var ya da yazılacak bir şey yok." };
  const gun = gunMetni(istanbulGunu(simdi));
  for (const x of o.satirlar) {
    if (x.tur !== "rakam" || !x.yazi || (x.durum !== "Yeni" && x.durum !== "Değişecek")) continue;
    const y = x.durum === "Yeni"
      ? await islem.komut("resmiTabloSatirEkle", { komutId: islem.komutNo(), tablo: x.yazi.tablo, a: x.yazi.a, b: x.yazi.b, kaynak: x.yazi.kaynak })
      : await islem.komut("resmiTabloSatirDuzelt", { komutId: islem.komutNo(), tablo: x.yazi.tablo, eskiA: x.yazi.eskiA ?? x.yazi.a, a: x.yazi.a, b: x.yazi.b, kaynak: x.yazi.kaynak });
    // R-5: a figure counts as written only when it was saved; a clash stops the run, a waiting one is counted apart
    const durum = kayitSonucu(y)?.durum;
    if (durum === "reddedildi") {
      s.hata = `${x.ad}: yazılamadı (${redKodu(y)?.kod ?? "red"})`;
      return await denetle(islem, s);
    }
    if (durum === "cakisma") {
      s.cakisma += 1;
      s.hata = `${x.ad}: kayıtta başka bir değişiklik var, yazılmadı`;
      return await denetle(islem, s);
    }
    if (durum === "bekliyor") s.bekliyor += 1;
    else s.rakam += 1;
  }
  const yeniler = o.satirlar.flatMap((x) => (x.tur === "onay" && x.durum === "Yeni" && x.yazi ? [x.yazi] : []));
  const zaman = simdi.toISOString();
  for (let i = 0; i < yeniler.length; i += PARCA) {
    const parca = yeniler.slice(i, i + PARCA);
    const harita = Object.fromEntries(parca.map((p) => [p.id, { kim, zaman, not: `${dogrulayanOnEki(kimAdi, gun)}${p.not}` }]));
    const y = await islem.komut("ayarYaz", { komutId: islem.komutNo(), anahtar: OFIS_ONAY_ANAHTARI, deger: JSON.stringify(harita) });
    const onayDurumu = kayitSonucu(y)?.durum;
    if (onayDurumu === "reddedildi") {
      s.hata = `Onaylar yazılamadı (${redKodu(y)?.kod ?? "red"})`;
      return await denetle(islem, s);
    }
    if (onayDurumu === "cakisma") {
      s.cakisma += parca.length;
      s.hata = "Onaylar yazılamadı: kayıtta başka bir değişiklik var";
      return await denetle(islem, s);
    }
    if (onayDurumu === "bekliyor") s.bekliyor += parca.length;
    else s.onay += parca.length;
    const gecmis = parca.map((p) => ({ id: p.id, ne: "onay", kim, zaman, not: `${dogrulayanOnEki(kimAdi, gun)}${p.not}`.slice(0, GECMIS_NOT_SINIRI) }));
    const g = await islem.komut("ayarYaz", { komutId: islem.komutNo(), anahtar: OFIS_ONAY_GECMIS_ANAHTARI, deger: JSON.stringify(gecmis) });
    if (kayitSonucu(g)?.durum === "reddedildi") {
      s.hata = `Onay geçmişi yazılamadı (${redKodu(g)?.kod ?? "red"})`;
      return await denetle(islem, s);
    }
  }
  return await denetle(islem, s);
}

/** The one audit line, after the writes; a line that cannot be written never takes the writes back. */
async function denetle(islem: Oturum, s: UygulaSonucu): Promise<UygulaSonucu> {
  if (s.rakam + s.onay === 0) return s;
  try {
    const y = await islem.komut("topluIceAktarildi", { komutId: islem.komutNo(), rakam: s.rakam, onay: s.onay });
    s.denetimYazildi = kendiYazilir(y);
  } catch {
    s.denetimYazildi = false;
  }
  return s;
}
