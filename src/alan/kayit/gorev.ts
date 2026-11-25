import type { Deger } from "../../cekirdek/kayit";
import { takvimHucresiIstek } from "../../cekirdek/takvimHucresi";
import { H } from "../../sema/yazi";
import { ayrintiAnahtariYaz } from "../takvimOrtak";
import { B, T } from "./basliklar";
import {
  anlik,
  bos,
  dosyaBul,
  dosyaEtiketi,
  durumKat,
  ekipKisa,
  gorevBul,
  isoGun,
  katla,
  kayitNo,
  saatNorm,
  siradakiNo,
  tcVar,
} from "./kural";
import { ekle, hucre, planKur, reddet, ref, sekme, sil, yaz } from "./plan";
import { toplantiMetni } from "./sorgular";
import type { Hucre, KayitDeposu, PlanSonuc } from "./tipler";
import { girdiYaz } from "../yazim";

const ACIK = "Açık";
const TAMAM = "Tamamlandı";
const KAYNAK = "uygulama";
const IZIN = ["is", "dosya", "sorumlu", "son", "saat", "bitis", "tur", "belge", "not", "takvim"];

export interface GorevEkleGirdi {
  komutId: string;
  is: string;
  dosya?: string;
  sorumlu?: string;
  son?: string;
  saat?: string;
  bitis?: string;
  tur?: string;
  belge?: string;
  not?: string;
  /** The calendar choice: `ekle`, `ekle|AB,GCB` (extra invited teammates) or `yok`; absent or empty leaves the görev off the calendar. */
  takvim?: string;
}

export interface GorevAlan {
  is: string;
  dosya: string;
  sorumlu: string;
  son: string;
  saat: string;
  bitis: string;
  tur: string;
  belge: string;
  not: string;
  turKontrol: boolean;
}

interface Norm {
  is: string;
  dosyaNo: string | null;
  etiket: string | null;
  muvekkilNo: string | null;
  sorumlu: string;
  son: string | null;
  saat: string | null;
  bitis: string | null;
  tur: string | null;
  belge: string | null;
  not: string | null;
}

export interface GorevHucre {
  noBaslik: string;
  kayitNo: string;
  is: string;
  son: string | null;
  saat: string | null;
  dosyaNo: string | null;
  dosya: string | null;
  muvekkilNo: string | null;
  sorumlu: string;
  atayan: string;
  olusturma: string;
  kaynak: string;
  not: string | null;
  bitis: string | null;
  tur: string | null;
  belge: string | null;
  takvim: string | null;
}

export function gorevHucreleri(g: GorevHucre): Record<string, Deger> {
  const d: Record<string, Deger> = {
    [g.noBaslik]: g.kayitNo,
    [B.durum]: ACIK,
    [B.son]: g.son,
    [B.saat]: g.saat,
    [B.gorev]: g.is,
    [B.dosya]: g.dosya,
    [B.dosyaNo]: g.dosyaNo,
    [B.muvekkilNo]: g.muvekkilNo,
    [B.sorumlu]: g.sorumlu,
    [B.atayan]: g.atayan,
    [B.olusturma]: g.olusturma,
    [B.kaynak]: g.kaynak,
  };
  if (g.not) d[B.not] = g.not;
  if (g.bitis) d[B.bitis] = g.bitis;
  if (g.tur) d[B.tur] = g.tur;
  if (g.belge) d[B.belge] = g.belge;
  // the choice and the entry's id live in the AYRINTI cell (docs/sozlesme/uygulama-kayitlari.md: `takvimKimligi`)
  if (g.takvim) d[H.ayrinti] = ayrintiAnahtariYaz("", "takvimKimligi", g.takvim) ?? "";
  return d;
}

/** `eskiSorumlu`: the value the row already holds. Old rows name people the team list no longer has (a full name, someone who left); correcting another field of such a row must not be refused, and must not rewrite that cell. */
function denetle(store: KayitDeposu, g: GorevAlan, eskiSorumlu?: string): PlanSonuc | Norm {
  const is = g.is.trim();
  if (!is) return reddet("zorunlu_alan", "is");
  let dosyaNo: string | null = null;
  let etiket: string | null = null;
  let muvekkilNo: string | null = null;
  if (!bos(g.dosya)) {
    const d = dosyaBul(store, g.dosya);
    if (!d) return reddet("kayit_yok", "dosya");
    dosyaNo = d.kayitNo;
    const ad = dosyaEtiketi(d);
    etiket = ad || null;
    muvekkilNo = d.muvekkilNo;
  }
  const son = gun("son", g.son);
  if (son.red) return son.red;
  const bitis = gun("bitis", g.bitis);
  if (bitis.red) return bitis.red;
  const saat = saatAl(g.saat);
  if (saat.red) return saat.red;
  if (saat.deger && !son.deger) return reddet("zorunlu_alan", "son");
  if (son.deger && bitis.deger && bitis.deger < son.deger) return reddet("gecersiz_tarih", "bitis");
  const sorumlu = eskiSorumlu !== undefined && g.sorumlu === eskiSorumlu && eskiSorumlu.trim() ? eskiSorumlu : ekipKisa(store, g.sorumlu);
  if (!sorumlu) return reddet("gecersiz_secim", "sorumlu");
  if (g.turKontrol) return reddet("toplanti_komutu");
  const metinler: [string, string][] = [
    ["is", is],
    ["not", g.not],
    ["belge", g.belge],
    ["tur", g.tur],
  ];
  for (const [alan, deger] of metinler) if (tcVar(deger)) return reddet("tc_kimlik_yasak", alan);
  return {
    is,
    dosyaNo,
    etiket,
    muvekkilNo,
    sorumlu,
    son: son.deger,
    saat: saat.deger,
    bitis: bitis.deger,
    tur: bos(g.tur) ? null : g.tur.trim(),
    belge: bos(g.belge) ? null : g.belge.trim(),
    not: bos(g.not) ? null : g.not.trim(),
  };
}

function gun(alan: string, s: string): { deger: string | null; red?: PlanSonuc } {
  if (bos(s)) return { deger: null };
  const t = isoGun(s);
  if (!t) return { deger: null, red: reddet("gecersiz_tarih", alan) };
  return { deger: t };
}

function saatAl(s: string): { deger: string | null; red?: PlanSonuc } {
  if (bos(s)) return { deger: null };
  const t = saatNorm(s);
  if (!t) return { deger: null, red: reddet("gecersiz_saat", "saat") };
  return { deger: t };
}

/** The short names of the active team, for the writing rules. */
const ekipKisalari = (store: KayitDeposu): { kisa: string; ad: string }[] => store.ekip.filter((e) => e.aktif).map((e) => ({ kisa: e.kisa, ad: e.ad ?? "" }));

function normMu(x: PlanSonuc | Norm): x is Norm {
  return !("durum" in x);
}

export function gorevEkle(store: KayitDeposu, girilen: GorevEkleGirdi, simdi: Date, kim: string): PlanSonuc {
  // what was typed is stored in the one written form (docs/VERITABANI.md §8.2b)
  const girdi = girdiYaz(girilen, "gorev", { is: "gorev", not: "not", sorumlu: "sorumlu" }, ekipKisalari(store));
  const n = denetle(store, {
    is: girdi.is,
    dosya: girdi.dosya ?? "",
    sorumlu: bos(girdi.sorumlu) ? kim : (girdi.sorumlu ?? ""),
    son: girdi.son ?? "",
    saat: girdi.saat ?? "",
    bitis: girdi.bitis ?? "",
    tur: girdi.tur ?? "",
    belge: girdi.belge ?? "",
    not: girdi.not ?? "",
    turKontrol: katla(girdi.tur ?? "") === katla("Toplantı"),
  });
  if (!normMu(n)) return n;
  const an = anlik(simdi);
  const no = siradakiNo(store, "G");
  const adim = ekle(
    sekme(store.uygulamaId, store.sekmeId.gorev, T.gorev),
    no,
    gorevHucreleri({
      noBaslik: store.noBaslik,
      kayitNo: no,
      is: n.is,
      son: n.son,
      saat: n.saat,
      dosyaNo: n.dosyaNo,
      dosya: n.etiket,
      muvekkilNo: n.muvekkilNo,
      sorumlu: n.sorumlu,
      atayan: kim,
      olusturma: an.gun,
      kaynak: KAYNAK,
      not: n.not,
      bitis: n.bitis,
      tur: n.tur,
      belge: n.belge,
      takvim: takvimHucresiIstek("", girdi.takvim ?? "", (k) => ekipKisa(store, k)) || null,
    }),
  );
  return planKur({
    komutId: girdi.komutId,
    ad: "gorevEkle",
    kim,
    at: an.yazi,
    adimlar: [adim],
    kirli: n.son ? [ref(store.uygulamaId, store.sekmeId.gorev, no)] : [],
  });
}

export interface GorevDuzenGirdi {
  komutId: string;
  gorev: string;
  alanlar: Record<string, string>;
}

export function gorevDuzenle(store: KayitDeposu, girilen: GorevDuzenGirdi, simdi: Date, kim: string): PlanSonuc {
  const g = gorevBul(store, girilen.gorev);
  if (!g) return reddet("kayit_yok");
  // only the fields the person typed are written in the one form; a cell they did not touch stays as it is
  const girdi: GorevDuzenGirdi = { ...girilen, alanlar: girdiYaz(girilen.alanlar, "gorev", { is: "gorev", not: "not", sorumlu: "sorumlu" }, ekipKisalari(store), undefined, { is: g.is, not: g.not, sorumlu: g.sorumlu }) };
  for (const k of Object.keys(girdi.alanlar)) if (!IZIN.includes(k)) return reddet("alan_salt_okunur", k);
  const sec = (k: string, eski: string | null | undefined) => (k in girdi.alanlar ? (girdi.alanlar[k] ?? "") : (eski ?? ""));
  const n = denetle(store, {
    is: sec("is", g.is),
    dosya: sec("dosya", g.dosyaNo),
    sorumlu: sec("sorumlu", g.sorumlu),
    son: sec("son", g.son),
    saat: sec("saat", g.saat),
    bitis: sec("bitis", g.bitis),
    tur: sec("tur", g.tur),
    belge: sec("belge", g.belge),
    not: sec("not", g.not),
    turKontrol: "tur" in girdi.alanlar && katla(girdi.alanlar.tur ?? "") === katla("Toplantı"),
  }, g.sorumlu ?? "");
  if (!normMu(n)) return n;
  const hucreler: Hucre[] = [];
  // a cleared cell is written as "": a null value is skipped by Sheets and the old text would stay
  hucre(hucreler, B.gorev, g.is, n.is);
  hucre(hucreler, B.son, g.son ?? null, n.son ?? "");
  hucre(hucreler, B.saat, g.saat ?? null, n.saat ?? "");
  hucre(hucreler, B.bitis, g.bitis ?? null, n.bitis ?? "");
  hucre(hucreler, B.tur, g.tur ?? null, n.tur ?? "");
  hucre(hucreler, B.belge, g.belge ?? null, n.belge ?? "");
  hucre(hucreler, B.not, g.not ?? null, n.not ?? "");
  hucre(hucreler, B.sorumlu, g.sorumlu, n.sorumlu);
  hucre(hucreler, B.dosyaNo, g.dosyaNo ?? null, n.dosyaNo);
  hucre(hucreler, B.dosya, eskiEtiket(store, g), n.etiket);
  hucre(hucreler, B.muvekkilNo, eskiMuvekkil(store, g), n.muvekkilNo);
  if ("takvim" in girdi.alanlar) {
    const ham = g.ayrintiHam ?? "";
    const yeni = ayrintiAnahtariYaz(ham, "takvimKimligi", takvimHucresiIstek(g.takvimKimligi, girdi.alanlar.takvim ?? "", (k) => ekipKisa(store, k)));
    if (yeni === null) return reddet("alan_salt_okunur", "takvim");
    if (yeni !== ham.trim()) hucreler.push({ alan: H.ayrinti, once: ham.trim() || null, sonra: yeni });
  }
  if (hucreler.length === 0) return reddet("degisiklik_yok");
  const no = kayitNo(g.kayitNo);
  const an = anlik(simdi);
  return planKur({
    komutId: girdi.komutId,
    ad: "gorevDuzenle",
    kim,
    at: an.yazi,
    adimlar: [yaz(ref(store.uygulamaId, store.sekmeId.gorev, no), hucreler)],
    kirli: [ref(store.uygulamaId, store.sekmeId.gorev, no)],
  });
}

function eskiEtiket(store: KayitDeposu, g: { dosyaEtiket?: string | null; dosyaNo?: string | null }): string | null {
  if (g.dosyaEtiket !== undefined) return g.dosyaEtiket || null;
  const d = dosyaBul(store, g.dosyaNo);
  if (!d) return null;
  return dosyaEtiketi(d) || null;
}

function eskiMuvekkil(store: KayitDeposu, g: { muvekkilNo?: string | null; dosyaNo?: string | null }): string | null {
  if (g.muvekkilNo !== undefined) return g.muvekkilNo || null;
  return dosyaBul(store, g.dosyaNo)?.muvekkilNo ?? null;
}

export function gorevTamamla(store: KayitDeposu, girdi: { komutId: string; gorev: string }, simdi: Date, kim: string): PlanSonuc {
  const g = gorevBul(store, girdi.gorev);
  if (!g) return reddet("kayit_yok");
  const kat = durumKat(g.durum);
  if (kat === "tamam" || kat === "iptal") return reddet("zaten_tamam");
  const an = anlik(simdi);
  const no = kayitNo(g.kayitNo);
  const r = ref(store.uygulamaId, store.sekmeId.gorev, no);
  return planKur({
    komutId: girdi.komutId,
    ad: "gorevTamamla",
    kim,
    at: an.yazi,
    adimlar: [
      yaz(r, [
        { alan: B.durum, once: bos(g.durum) ? null : g.durum.trim(), sonra: TAMAM },
        { alan: B.tamamlanma, once: bos(g.tamamlanma) ? null : (g.tamamlanma ?? "").trim(), sonra: an.gun },
      ]),
    ],
    kirli: [r],
  });
}

/** Takes a completed görev (or toplantı) back to open: the status and the completion day are cleared. A cancelled one is not reopened here. */
export function gorevGeriAl(store: KayitDeposu, girdi: { komutId: string; gorev: string }, simdi: Date, kim: string): PlanSonuc {
  const g = gorevBul(store, girdi.gorev);
  if (!g) return reddet("kayit_yok");
  if (durumKat(g.durum) !== "tamam") return reddet("degisiklik_yok");
  const an = anlik(simdi);
  const no = kayitNo(g.kayitNo);
  const r = ref(store.uygulamaId, store.sekmeId.gorev, no);
  const hucreler: Hucre[] = [{ alan: B.durum, once: bos(g.durum) ? null : g.durum.trim(), sonra: ACIK }];
  if (!bos(g.tamamlanma)) hucreler.push({ alan: B.tamamlanma, once: (g.tamamlanma ?? "").trim(), sonra: "" });
  return planKur({ komutId: girdi.komutId, ad: "gorevGeriAl", kim, at: an.yazi, adimlar: [yaz(r, hucreler)], kirli: [r] });
}

export function gorevSil(store: KayitDeposu, girdi: { komutId: string; gorev: string; neden: string }, simdi: Date, kim: string): PlanSonuc {
  const g = gorevBul(store, girdi.gorev);
  if (!g) return reddet("kayit_yok");
  const neden = girdi.neden.trim();
  if (!neden) return reddet("zorunlu_alan", "neden");
  const an = anlik(simdi);
  const no = kayitNo(g.kayitNo);
  const r = ref(store.uygulamaId, store.sekmeId.gorev, no);
  return planKur({
    komutId: girdi.komutId,
    ad: "gorevSil",
    kim,
    at: an.yazi,
    adimlar: [sil(r, neden)],
    kirli: [r],
  });
}

export interface ToplantiGirdi {
  komutId: string;
  baslik: string;
  tarih?: string;
  saat?: string;
  dosya?: string;
  sorumlu?: string;
  katilanlar?: readonly string[];
  not?: string;
  takvimKimligi?: string;
  /** The calendar choice, as for a görev: `ekle`, `ekle|AB,GCB` or `yok`. An id handed in by the Calendar import wins. */
  takvim?: string;
}

export function toplantiEkle(store: KayitDeposu, girilen: ToplantiGirdi, simdi: Date, kim: string): PlanSonuc {
  const girdi = girdiYaz(girdiYaz(girilen, "toplanti", { baslik: "gorev", not: "not", sorumlu: "sorumlu" }, ekipKisalari(store)), "toplanti", { katilanlar: "sorumlu" }, ekipKisalari(store));
  if (bos(girdi.baslik)) return reddet("zorunlu_alan", "baslik");
  if (girdi.tarih == null || girdi.tarih === "") return reddet("zorunlu_alan", "tarih");
  if (girdi.saat == null || girdi.saat === "") return reddet("zorunlu_alan", "saat");
  const tarih = isoGun(girdi.tarih);
  if (!tarih) return reddet("gecersiz_tarih", "tarih");
  const saat = saatNorm(girdi.saat);
  if (!saat) return reddet("gecersiz_saat", "saat");
  const d = bos(girdi.dosya) ? undefined : dosyaBul(store, girdi.dosya);
  if (!bos(girdi.dosya) && !d) return reddet("kayit_yok", "dosya");
  for (const k of girdi.katilanlar ?? []) if (!ekipKisa(store, k)) return reddet("gecersiz_secim", "katilanlar");
  const sorumlu = ekipKisa(store, bos(girdi.sorumlu) ? kim : (girdi.sorumlu ?? ""));
  if (!sorumlu) return reddet("gecersiz_secim", "sorumlu");
  if (tcVar(girdi.baslik) || tcVar(girdi.not ?? "")) return reddet("tc_kimlik_yasak", tcVar(girdi.baslik) ? "baslik" : "not");
  const an = anlik(simdi);
  const no = siradakiNo(store, "G");
  const takvim = girdi.takvimKimligi?.trim() ?? "";
  const secim = takvim || takvimHucresiIstek("", girdi.takvim ?? "", (k) => ekipKisa(store, k));
  const adimlar = [
    ekle(
      sekme(store.uygulamaId, store.sekmeId.gorev, T.gorev),
      no,
      gorevHucreleri({
        noBaslik: store.noBaslik,
        kayitNo: no,
        is: girdi.baslik.trim(),
        son: tarih,
        saat,
        dosyaNo: d ? d.kayitNo : null,
        dosya: d ? dosyaEtiketi(d) || null : null,
        muvekkilNo: d ? d.muvekkilNo : null,
        sorumlu,
        atayan: kim,
        olusturma: an.gun,
        kaynak: takvim ? "Google Takvim" : KAYNAK,
        not: bos(girdi.not) ? null : (girdi.not ?? "").trim(),
        bitis: null,
        tur: "Toplantı",
        belge: null,
        takvim: secim || null,
      }),
    ),
  ];
  if (d && d.tur === "arabuluculuk") {
    const mevcut = store.gorevler.filter((g) => katla(g.dosyaNo ?? "") === katla(d.kayitNo) && katla(g.tur ?? "") === katla("Toplantı"));
    const metin = toplantiMetni([...mevcut, { son: tarih, saat, durum: ACIK }], simdi).metin;
    const once = d.toplantiTarihleri ?? null;
    if ((once ?? "") !== metin) {
      adimlar.push(
        yaz(ref(store.dosyaId, store.sekmeId.arabuluculuk, d.kayitNo), [{ alan: B.toplanti, once: once || null, sonra: metin || null }]),
      );
    }
  }
  return planKur({
    komutId: girdi.komutId,
    ad: "toplantiEkle",
    kim,
    at: an.yazi,
    adimlar,
    kirli: [ref(store.uygulamaId, store.sekmeId.gorev, no)],
  });
}
