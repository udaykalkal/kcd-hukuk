import { baslikNorm } from "../cekirdek/metin";
import { numaraParcala } from "../cekirdek/kayit";
import { TUR } from "../sema/tur";
import { bugun } from "../cekirdek/tarih";
import type { HataKodu } from "../cekirdek/hata";
import type { Sonuc, Yanit } from "../cekirdek/yanit";
import type { SheetsPlug } from "../google/sheets";
import type { PasifKayit } from "../alan/dosya/depo";
import type { Plan } from "../veri/plan";
import { dosyaAnahtari, geriPlan } from "../veri/yurutucu";
import type { Deger } from "../cekirdek/kayit";
import { baglantiyiYenile, dosyaOku, tabloKur, type DosyaIcerik, type Magaza } from "./baglan";
import { etkinlikAdimi } from "./etkinlik";
import { depoKur, komutPlanla, numaraCakismasi } from "./komutlar";

/** What a command answered: the executor's answer, the warnings that travel with it, and its one activity line. */
export interface KomutYaniti {
  yanit: Yanit;
  uyarilar: { kod: HataKodu; p?: Record<string, string> }[];
  etkinlik: string | null;
  /** The written plan has an inverse: "Geri al" is offered. A removal has none yet. */
  geriAlinabilir: boolean;
}

/** What the runner needs from the session. */
export interface KosuBaglami {
  magaza(): Magaza | null;
  magazaYaz(m: Magaza): void;
  sheets(): Promise<SheetsPlug | null>;
  /** The plug with the request budget on it. */
  onbellekli(s: SheetsPlug): SheetsPlug;
  kim(): string;
  simdi(): Date;
  /** Records whose row vanished since they were read. */
  pasif(): readonly PasifKayit[];
  /** The short tag this device puts at the end of the numbers it makes. */
  cihazEki(): string;
  /** Ids that waiting plans already hold (every `ekle` of every queued item): no new command may be given one of them. */
  rezerve?(): readonly string[];
  /**
   * Takes `adet` numbers of a series from the relay (one counter for every device, under the file's write lock) and says
   * the last one, or null when that cannot be done now (offline, no relay): the command then uses the local numbering,
   * whose device tag keeps numbers apart. `en` is the highest number of this series this device already sees.
   */
  numaraAyir?(dosya: string, onek: string, etiket: string, adet: number, en: number): Promise<number | null>;
  /** Opens the expense ledger of a year through the relay; absent where the host has no such door (the expense is then refused). */
  masrafDefteriAc?(yil: number): Promise<Sonuc<{ id: string; ad: string; acildi: boolean }>>;
  /** Runs a plan through the executor; `kaydet: false` leaves the waiting list alone (a plan that will be made again). */
  calistir(plan: Plan, kaydet: boolean, taze?: readonly string[]): Promise<Yanit>;
}

/**
 * The files re-read before a command that takes a new number, so the number comes from the sheet as it is now (D-62).
 * Other commands plan on the store and the executor compares every cell it touches right before writing.
 */
export const YENILENEN: Readonly<Record<string, readonly string[]>> = { dosyaAc: ["dosya", "muvekkil"], muvekkilEkle: ["muvekkil"], muvekkilKlasorBagla: ["muvekkil"], sureBelirle: ["uygulama", "dosya", "durusma"], gorevEkle: ["uygulama", "dosya"], toplantiEkle: ["uygulama", "dosya"], notEkle: ["uygulama", "dosya"], tebligatKaydet: ["uygulama", "dosya", "durusma"], uyapEvrakIsle: ["uygulama", "dosya", "durusma"], belgeKaydet: ["uygulama", "dosya"], tahsilatKaydet: ["gelir", "muvekkil", "dosya"], anlasmaKaydet: ["gelir", "muvekkil", "dosya"] };

const TAM_YENILEME: readonly string[] = ["dosyaSil", "muvekkilSil", "muvekkilleriBirlestir", "dosyalariBirlestir"];

const AZAMI_DENEME = 3;

/** Commands the session runs by itself: no activity line, and no "Kaydedildi" text for the person. */
const SESSIZ: ReadonlySet<string> = new Set(["durusmaTakvimKimligiYaz", "gorevTakvimKimligiYaz", "sureTakvimKimligiYaz"]);

const red = (kod: HataKodu, p?: Record<string, string>): KomutYaniti => ({ yanit: { durum: "reddedildi", kod, ...(p ? { p } : {}) }, uyarilar: [], etkinlik: null, geriAlinabilir: false });

/**
 * The store a command is planned on, with the numbers that waiting plans hold counted in: the connection's numbering
 * floor (NUMARALAR) is raised to the highest queued number of this device for each prefix, so no store hands a
 * queued id (a görev, a not, an activity line, a dosya) to a second command.
 */
/** The new ids a plan makes on this device (`ekle` steps outside the connection file), per series: how many, and the lowest number. */
function yeniNumaralar(plan: Plan, baglantiDosyasi: string, cihazEki: string): Map<string, { adet: number; enAz: number }> {
  const c = new Map<string, { adet: number; enAz: number }>();
  for (const a of plan.adimlar) {
    if (a.tur !== "ekle" || a.sekme.dosya === baglantiDosyasi) continue;
    const p = numaraParcala(String(a.kayitNo));
    if (!p || p.etiket.toLowerCase() !== cihazEki.toLowerCase()) continue;
    const o = c.get(p.onek);
    c.set(p.onek, { adet: (o?.adet ?? 0) + 1, enAz: Math.min(o?.enAz ?? p.sayi, p.sayi) });
  }
  return c;
}

export function rezerveli(m: Magaza, idler: readonly string[], cihazEki: string): Magaza {
  if (!m.baglanti || idler.length === 0) return m;
  const yeni: Record<string, number> = { ...m.baglanti.numaralar };
  let degisti = false;
  for (const id of idler) {
    const p = numaraParcala(id);
    if (!p || (p.etiket !== "" && p.etiket.toLowerCase() !== cihazEki.toLowerCase())) continue;
    if (p.sayi > (yeni[p.onek] ?? 0)) {
      yeni[p.onek] = p.sayi;
      degisti = true;
    }
  }
  return degisti ? { ...m, baglanti: { ...m.baglanti, numaralar: yeni } } : m;
}

/**
 * What a written plan says about the office settings, laid on the store at once: the read-back of the write already proved it, so the
 * screens need not wait for the reload (which the request budget may refuse). `yazilan` limits it to the files that were written.
 */
export function ayarYamasi(m: Magaza, plan: Plan, yazilan?: readonly string[]): Magaza | null {
  const id = m.baglantiDosyasi?.id;
  if (!m.baglanti || !id || (yazilan && !yazilan.includes(id))) return null;
  const yeni: Record<string, unknown> = { ...m.baglanti.ayarlar };
  let degisti = false;
  const koy = (anahtar: string, ham: unknown): void => {
    if (typeof ham !== "string" || anahtar === "") return;
    try {
      yeni[anahtar] = JSON.parse(ham) as unknown;
    } catch {
      yeni[anahtar] = ham;
    }
    degisti = true;
  };
  for (const a of plan.adimlar) {
    if (a.tur === "ekle" && a.sekme.dosya === id && a.degerler.anahtar !== undefined) koy(String(a.degerler.anahtar), a.degerler.deger);
    else if (a.tur === "yaz" && a.ref.dosya === id) for (const h of a.hucreler) if (h.alan === "deger") koy(String(a.ref.kayitNo), h.sonra);
  }
  if (!degisti) return null;
  // the AYARLAR rows the next plan reads must show the same, or a second change of a key would plan "add" for a row that now exists
  const bd = m.baglantiDosyasi;
  const tablolar = bd?.tablolar.map((t) => {
    if (t.sekme.tur !== TUR.ayar || !t.okuma) return t;
    let kayitlar = [...t.okuma.kayitlar];
    for (const [anahtar, deger] of Object.entries(yeni)) {
      if (m.baglanti?.ayarlar[anahtar] === deger) continue;
      const ham = typeof deger === "string" ? JSON.stringify(deger) : JSON.stringify(deger);
      const alan = { ham, deger: deger as never, ok: true };
      const var_ = kayitlar.find((k) => baslikNorm(k.kayitNo) === baslikNorm(anahtar));
      if (var_) kayitlar = kayitlar.map((k) => (k === var_ ? { ...k, alanlar: { ...k.alanlar, deger: alan } } : k));
      else kayitlar.push({ kayitNo: anahtar, satir: Math.max(t.sekme.veriBaslangici - 1, ...kayitlar.map((k) => k.satir)) + 1, alanlar: { anahtar: { ham: anahtar, deger: anahtar, ok: true }, deger: alan }, saltOkunur: false, nedenler: [] });
    }
    return { ...t, okuma: { ...t.okuma, kayitlar } };
  });
  return { ...m, baglanti: { ...m.baglanti, ayarlar: yeni }, ...(bd && tablolar ? { baglantiDosyasi: { ...bd, tablolar } } : {}) };
}

/** Roles whose other tabs hold formulas over the written ones (the balances of Masraf) or that are the connection itself: they are read in full again. */
const TAM_OKUNUR = (rol: string): boolean => rol.startsWith("masraf:") || rol === "baglanti" || rol === "gelir";

/**
 * The tabs the executor read back to prove a write (`geriOkuma`), laid over the file as the session holds it: the screens show
 * what the sheet held at the read-back, and nothing is asked of Google a second time. Null when a tab is not among them.
 */
function okunanlaBirlestir(f: DosyaIcerik, geri: ReadonlyMap<number, Deger[][]>): DosyaIcerik | null {
  let sayi = 0;
  const tablolar = f.tablolar.map((t) => {
    const g = geri.get(t.sekme.sheetId);
    if (!g || t.baslik === null) return t;
    sayi++;
    const once = (t.ham ?? []).slice(0, Math.max(0, t.sekme.baslikSatiri - 1));
    while (once.length < t.sekme.baslikSatiri - 1) once.push([]);
    return tabloKur(f.rol, t.sekme, t.baslik, [...once, ...g]);
  });
  return sayi === geri.size ? { ...f, tablolar } : null;
}

/**
 * After a write: the screens show what the sheet holds now. A file whose write was read back is refreshed from that read-back
 * (`geriOkuma`: file → tab → cells); any other file the plan touched is read again, as before.
 */
export async function dokunulanlariYenile(m: Magaza, plan: Plan, sheets: SheetsPlug, geriOkuma?: ReadonlyMap<string, ReadonlyMap<number, Deger[][]>>): Promise<Magaza | null> {
  const idler = new Set(plan.adimlar.map(dosyaAnahtari));
  let roller = Object.entries(m.dosyalar).filter(([, d]) => idler.has(d.id)).map(([rol]) => rol);
  if (!m.baglanti) return null;
  let yeni: Magaza | null = null;
  if (geriOkuma && roller.length > 0) {
    const dosyalar = { ...m.dosyalar };
    const kalan: string[] = [];
    for (const rol of roller) {
      const f = m.dosyalar[rol];
      const g = f ? geriOkuma.get(f.id) : undefined;
      const b = f && g && !TAM_OKUNUR(rol) && f.hata === null ? okunanlaBirlestir(f, g) : null;
      if (b) dosyalar[rol] = b;
      else kalan.push(rol);
    }
    roller = kalan;
    yeni = { ...m, dosyalar };
  }
  if (roller.length > 0) {
    const y = await yenile(null, yeni ?? m, sheets, roller);
    // all or nothing: a store that is only partly read again would show the new rows of one file beside the old rows of another
    if (!("m" in y)) return null;
    yeni = y.m;
  }
  // the connection file is not one of the bound files: its tabs are bound again from the sheet
  if (m.baglantiDosyasi && idler.has(m.baglantiDosyasi.id)) {
    const b = await baglantiyiYenile(yeni ?? m, sheets, m.baglantiDosyasi.id);
    if (!b) return null;
    yeni = b;
  }
  return yeni;
}

async function yenile(b: KosuBaglami | null, m: Magaza, sheets: SheetsPlug, roller: readonly string[]): Promise<{ m: Magaza } | { kod: HataKodu }> {
  const bag = m.baglanti;
  if (!bag) return { kod: "bagli_degil" };
  const dosyalar = { ...m.dosyalar };
  let yeni: Magaza = m;
  for (const rol of roller) {
    // the connection file (settings, team, Resmî tablolar) is read again as a whole
    if (rol === "baglanti") {
      if (!m.baglantiDosyasi) continue;
      const n = await baglantiyiYenile(yeni, sheets, m.baglantiDosyasi.id);
      if (!n) return { kod: "baglanti_yok" };
      yeni = n;
      continue;
    }
    if (!bag.tablolar[rol]) continue;
    const r = await dosyaOku(sheets, bag, rol);
    if (r.dosya.hata) return { kod: r.dosya.hata };
    dosyalar[rol] = r.dosya;
  }
  const son = { ...yeni, dosyalar };
  b?.magazaYaz(son);
  return { m: son };
}

/** The words a failed ledger opening is answered with: nothing was written anywhere. */
function defterAcmaHatasi(kod: string, yil: number): KomutYaniti {
  const p = { yil: String(yil) };
  if (kod === "masraf_yili_gecersiz") return red("masraf_yili_gecersiz", p);
  if (kod === "baglanti_yok") return red("masraf_defteri_cevrimdisi", p);
  if (kod === "bakimda" || kod === "giris_yok" || kod === "kota") return red(kod, p);
  return red("masraf_defteri_acilamadi", p);
}

/**
 * After the relay opened a new year's ledger: the connection file is read again (the new `masraf:<year>` role is known now) and
 * the ledgers that were not read yet are read. All or nothing: the store the screens show is replaced only when both worked.
 */
async function yeniDefteriOku(b: KosuBaglami, m: Magaza, sheets: SheetsPlug): Promise<Magaza | null> {
  const id = m.baglantiDosyasi?.id;
  if (!id) return null;
  const n = await baglantiyiYenile(m, sheets, id);
  if (!n?.baglanti) return null;
  const yeniRoller = Object.keys(n.baglanti.tablolar).filter((r) => r.startsWith("masraf:") && !n.dosyalar[r]);
  const y = await yenile(null, n, sheets, yeniRoller);
  if (!("m" in y)) return null;
  b.magazaYaz(y.m);
  return y.m;
}

/**
 * One command by name: re-reads what the number comes from, plans on that store, runs the plan through the executor.
 * When another device took the number in between, the store is read again and the command is planned once more with
 * the next number, up to three times; nothing of the lost attempt is kept on the waiting list.
 */
export async function komutKos(b: KosuBaglami, ad: string, girdi: unknown): Promise<KomutYaniti> {
  let m = b.magaza();
  if (!m) return red("bagli_degil");
  if (!b.kim()) return red("kisi_secilmedi");
  const sheets = await b.sheets();
  if (!sheets) return red("giris_yok");
  const okuma = b.onbellekli(sheets);
  // a removal or a merge is planned on every file: a link made by another device a minute ago must not be missed
  const rollerOlustur = (x: Magaza): string[] => (TAM_YENILEME.includes(ad) ? Object.keys(x.dosyalar) : ad === "masrafEkle" || ad === "makbuzdanMasraf" ? [...Object.keys(x.dosyalar).filter((r) => r.startsWith("masraf:")), "muvekkil", "dosya"] : [...(YENILENEN[ad] ?? [])]);
  let roller = rollerOlustur(m);
  /** The year whose ledger this very command opened (told to the person once), and whether the opening was already tried. */
  let acilanYil: number | null = null;
  let acmaDenendi = false;

  for (let deneme = 1; deneme <= AZAMI_DENEME; deneme++) {
    if (roller.length) {
      const y = await yenile(b, m, okuma, roller);
      if ("kod" in y) return red(y.kod);
      m = y.m;
    }
    let mp = rezerveli(m, b.rezerve?.() ?? [], b.cihazEki());
    let depo = depoKur(mp, b.pasif(), b.cihazEki());
    if (!depo.ok) return red(depo.kod, depo.p);
    const simdi = b.simdi();
    let s = komutPlanla(ad, { simdi, kim: b.kim(), bugun: bugun(simdi), depo: depo.deger }, girdi, mp);
    // online: the relay hands out the new numbers (one counter, one lock), then the command is planned again on them
    if (s.durum !== "reddedildi" && b.numaraAyir && m.baglantiDosyasi && mp.baglanti) {
      const ilk = ad === "hataKaydet" || SESSIZ.has(ad) ? null : etkinlikAdimi(mp, s.plan, s.etkinlik, b.cihazEki(), simdi);
      const istenen = yeniNumaralar({ ...s.plan, adimlar: [...s.plan.adimlar, ...(ilk ? [ilk] : [])] }, m.baglantiDosyasi.id, b.cihazEki());
      const tavan: Record<string, number> = { ...mp.baglanti.numaralar };
      let yukseldi = false;
      for (const [onek, { adet, enAz }] of istenen) {
        const son = await b.numaraAyir(m.baglantiDosyasi.id, onek, b.cihazEki(), adet, enAz - 1);
        if (son !== null && son - adet > (tavan[onek] ?? 0)) {
          tavan[onek] = son - adet;
          yukseldi = true;
        }
      }
      if (yukseldi) {
        mp = { ...mp, baglanti: { ...mp.baglanti, numaralar: tavan } };
        depo = depoKur(mp, b.pasif(), b.cihazEki());
        if (!depo.ok) return red(depo.kod, depo.p);
        s = komutPlanla(ad, { simdi, kim: b.kim(), bugun: bugun(simdi), depo: depo.deger }, girdi, mp);
      }
    }
    // an expense dated in a year that has no ledger yet: the relay opens it (one empty ledger, once), the connection is read again
    // so the new ledger is known, and the same expense is planned again, all in this one action. A refusal writes nothing.
    if (s.durum === "reddedildi" && s.kod === "masraf_defteri_yeni_yil" && b.masrafDefteriAc && !acmaDenendi) {
      acmaDenendi = true;
      const yil = Number(s.p?.yil);
      let a: Sonuc<{ id: string; ad: string; acildi: boolean }>;
      try {
        a = await b.masrafDefteriAc(yil);
      } catch {
        return defterAcmaHatasi("db_hata", yil);
      }
      if (!a.ok) return defterAcmaHatasi(a.kod, yil);
      const yeni = await yeniDefteriOku(b, m, okuma);
      if (!yeni) return defterAcmaHatasi(a.deger.acildi ? "db_hata" : "baglanti_yok", yil);
      m = yeni;
      roller = rollerOlustur(m);
      if (a.deger.acildi) acilanYil = yil;
      deneme--;
      continue;
    }
    if (s.durum === "reddedildi") return { yanit: { durum: "reddedildi", kod: s.kod, ...(s.alanlar ? { alanlar: s.alanlar } : {}), ...(s.p ? { p: s.p } : {}) }, uyarilar: [], etkinlik: null, geriAlinabilir: false };
    // a hataKaydet plan is itself a log row, and an id the reconciler wrote back is not the person's own action
    const ek = ad === "hataKaydet" || SESSIZ.has(ad) ? null : etkinlikAdimi(mp, s.plan, s.etkinlik, b.cihazEki(), simdi);
    if (ek) s.plan.adimlar.push(ek);
    const sonDeneme = deneme === AZAMI_DENEME || roller.length === 0;
    // the files read a moment ago for this very plan are not read for a third time by the executor's first look; the
    // second run of the same plan below (after a conflict or a refusal) always reads again
    let yanit = await b.calistir(s.plan, sonDeneme, roller);
    if (yanit.durum === "cakisma" && !sonDeneme && numaraCakismasi(yanit.cakismalar)) continue;
    // the second run is the one that counts: when it gets through, the clash it overtook is not what the person is told
    if (yanit.durum === "cakisma" && !sonDeneme) yanit = await b.calistir(s.plan, true);
    // a save that could not be written now (request budget, network) on an attempt that does not record: it was
    // answered "bekliyor" and then forgotten, so the change was lost while the screen said it would be written
    // (found 24.11.2026 with the dosya's Drive link). It is run once more as the recording attempt, which puts it on
    // the waiting list if it still cannot be written.
    else if ((yanit.durum === "bekliyor" || yanit.durum === "kismen") && !sonDeneme) yanit = await b.calistir(s.plan, true);
    const yazildi = yanit.durum === "yazildi";
    const uyarilar = acilanYil !== null && yazildi ? [{ kod: "masraf_defteri_acildi" as const, p: { yil: String(acilanYil) } }, ...s.uyarilar] : s.uyarilar;
    return { yanit, uyarilar, etkinlik: yazildi && !SESSIZ.has(ad) ? s.etkinlik : null, geriAlinabilir: yazildi && geriPlan(s.plan, "") !== null && !s.plan.adimlar.some((a) => a.tur === "ekle" && a.sekme.dosya === m?.baglantiDosyasi?.id) };
  }
  return red("bagli_degil");
}
