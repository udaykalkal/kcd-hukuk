import type { HataKodu } from "../cekirdek/hata";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir } from "../google/oauth";

/** What the service or the relay says (`kod`) when it refuses a decision or an action, in the words of `hata.ts`. */
const SERVIS_KODU: Record<string, HataKodu> = {
  zaten_var: "karar_zaten_var",
  kunye_eksik: "karar_kunye_eksik",
  mahkeme_eksik: "karar_kunye_eksik",
  esas_gecersiz: "karar_no_gecersiz",
  karar_gecersiz: "karar_no_gecersiz",
  tarih_gecersiz: "tarih_gecersiz",
  metin_buyuk: "belge_buyuk",
  buyuk: "belge_buyuk",
  okunamadi: "belge_metinsiz",
  izin_yok: "klasor_izin_yok",
  yonetici_degil: "yonetici_degil",
  suruyor: "karar_suruyor",
};

/** Where the İçtihat service runs and the key it asked for (kept on this device only). */
export interface IctihatAyar {
  adres: string;
  anahtar: string;
}

export interface KaynakDurumu {
  kaynak: string;
  ad: string;
  karar: number;
  indirme_mb: number;
  yil: string;
  hazir: boolean;
  is: { durum: string; dosya?: number; toplam?: number; hata?: string };
  indirilen_karar?: number;
  disk_mb?: number;
}

export interface KararOzeti {
  kimlik: string;
  kaynak: string;
  mahkeme: string;
  esas: string;
  karar: string;
  tarih: string;
  parca: string;
  uzunluk: number;
  /** How well the decision fits this search, 1–100; the list comes sorted by it. Absent from an older service. */
  puan?: number;
}

export interface AramaIstegi {
  q: string;
  kaynak?: readonly string[];
  mahkeme?: string;
  yilBas?: number;
  yilSon?: number;
  limit?: number;
  atla?: number;
  /** Decisions holding any of the words, not all of them. */
  herhangi?: true;
  /** Aborts the request (the lawyer pressed Vazgeç): the answer is then an "unreachable" failure the screen ignores. */
  sinyal?: AbortSignal;
}

/** The künye of a decision as the form holds it: the date is the ISO day ("2024-03-12") or empty. */
export interface KararKunyesi {
  mahkeme: string;
  daire: string;
  esas: string;
  karar: string;
  tarih: string;
}

/** What the lawyer gives: the text itself, or a file (in Drive, or read from the computer as base64), or only the künye. */
export interface KararGirdisi {
  metin?: string;
  dosyaId?: string;
  dosya?: { ad: string; mime: string; icerik: string };
  kunye?: Partial<KararKunyesi>;
  /** The dosya the decision was received in. */
  dosyaNo?: string;
  /** Correcting an office decision: its id. The old entry goes to the archive (never deleted) in the same step the corrected one is added. */
  yerine?: string;
}

/** The künye read from the text, a short excerpt, and (when the same decision is already there) its id. */
export interface KararOnizleme {
  kunye: KararKunyesi;
  ozet: string;
  /** Nothing but the künye was given: the decision is found by its numbers only. */
  metinsiz: boolean;
  /** The text read from a file, to be added exactly as shown. */
  metin?: string;
  ayni?: string;
  arsivde?: boolean;
}

/** One source in the "Kaynaklar" view. */
export interface KaynakOzeti {
  kaynak: string;
  ad: string;
  hazir: boolean;
  karar: number;
  son_karar: string | null;
  son_kontrol: string | null;
  hata: string;
  /** A source with a fetcher that can bring what is newer than its last decision. */
  guncellenebilir: boolean;
  guncelleniyor: boolean;
}

/** The source of the decisions the lawyers add themselves. */
export const OFIS_KAYNAGI = "ofis";

/** The plug of the separate İçtihat search service (docs/KARARLAR.md Y-09). Nothing here writes a sheet. */
/**
 * The decisions a search found. When the machine says some of the sources it searched did not answer (`basarisiz`, R-9), the
 * names are on the list; a missing field (an older machine) leaves the list as it always was.
 */
export type AramaSonucu = KararOzeti[] & { basarisiz?: readonly string[] };

/** "Bu kaynak yanıt vermedi: Yargıtay." for a search that lost a source; empty when every source answered. */
export function basarisizNotu(sonuc: AramaSonucu | null | undefined, adlar?: ReadonlyMap<string, string>): string {
  const b = Array.isArray(sonuc?.basarisiz) ? sonuc.basarisiz.filter((x): x is string => typeof x === "string" && x !== "") : [];
  if (b.length === 0) return "";
  return `${b.length === 1 ? "Bu kaynak" : "Bu kaynaklar"} yanıt vermedi: ${b.map((x) => adlar?.get(x) ?? x).join(", ")}. Sonuçlar eksik olabilir.`;
}

export interface IctihatPlug {
  durum(): Promise<Sonuc<KaynakDurumu[]>>;
  ara(i: AramaIstegi): Promise<Sonuc<AramaSonucu>>;
  karar(kimlik: string): Promise<Sonuc<{ kimlik: string; mahkeme: string; esas: string; karar: string; tarih: string; metin: string; ekleyen?: string; eklendi?: string }>>;
  indir(kaynak: string): Promise<Sonuc<void>>;
  kaldir(kaynak: string): Promise<Sonuc<void>>;
  /** Per source: how many decisions, the newest decision, the last check. */
  kaynaklar(): Promise<Sonuc<KaynakOzeti[]>>;
  /** Reads the künye from what was given and says whether the same decision is already there. Adds nothing. */
  kararOnizle(g: KararGirdisi): Promise<Sonuc<KararOnizleme>>;
  /** Adds the decision to the office's own source; searchable at once. A refusal for a duplicate carries the existing id in `p.id`. */
  kararEkle(g: KararGirdisi): Promise<Sonuc<{ id: string }>>;
  /** Hides a decision of the office from search (the record stays). Yönetici only. */
  arsivle(kimlik: string): Promise<Sonuc<void>>;
  /** Fetches what is newer than the source's last decision. Yönetici only. */
  guncelle(kaynak: string): Promise<Sonuc<void>>;
}

export function adresTemizle(a: string): string {
  const t = a.trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(t) ? t : t ? `http://${t}` : "";
}

/** Through the office relay: no address and no key on the page; the relay knows the search machine and holds its key. */
/** The data file leaves some decisions without an esas, karar, court or date (null): the page only ever sees text. */
const metin = (x: unknown): string => (typeof x === "string" ? x : "");
const ozetiTemizle = (k: KararOzeti): KararOzeti => ({ ...k, kimlik: metin(k.kimlik), kaynak: metin(k.kaynak), mahkeme: metin(k.mahkeme), esas: metin(k.esas), karar: metin(k.karar), tarih: metin(k.tarih), parca: metin(k.parca) });

export function ictihatAktarici(getir: Getir): IctihatPlug {
  return ictihatRest({ adres: "", anahtar: "" }, getir, "/aktarici/ictihat");
}

export function ictihatRest(ayar: IctihatAyar, getir: Getir, hazirTaban?: string): IctihatPlug {
  const taban = hazirTaban ?? adresTemizle(ayar.adres);
  async function cagir(yontem: string, yol: string, govde?: unknown, sinyal?: AbortSignal): Promise<Sonuc<unknown>> {
    if (!taban) return red("ictihat_ayarsiz");
    try {
      const y = await getir(`${taban}${yol}`, { method: yontem, headers: { ...(hazirTaban ? {} : { authorization: `Bearer ${ayar.anahtar}` }), ...(govde === undefined ? {} : { "content-type": "application/json" }) }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }), ...(sinyal ? { signal: sinyal } : {}) });
      let g: unknown = null;
      try {
        g = await y.json();
      } catch {
        /* an empty body */
      }
      if (y.status >= 200 && y.status < 300) return tamam(g);
      const b = g as { kod?: string; id?: string; arsivde?: boolean } | null;
      const bilinen = typeof b?.kod === "string" ? SERVIS_KODU[b.kod] : undefined;
      if (bilinen && [400, 403, 409, 422].includes(y.status)) return b?.id ? red(bilinen, { id: b.id, ...(b.arsivde ? { arsivde: "1" } : {}) }) : red(bilinen);
      if (y.status === 401 || y.status === 403) return red("ictihat_yetkisiz");
      if (y.status === 503) {
        const kod = (g as { kod?: string } | null)?.kod;
        // R-9: every source the search asked failed: the machine answers with its own code, and the page says so
        return red(kod === "ictihat_uyuyor" ? "ictihat_uyuyor" : kod === "ictihat_kaynak_yok" ? "ictihat_kaynak_yok" : "ictihat_ayarsiz");
      }
      if (y.status === 507) return red("ictihat_disk");
      return red("ictihat_ulasilamiyor");
    } catch {
      return red("ictihat_ulasilamiyor");
    }
  }
  const sorgu = (o: Record<string, string | number | undefined>): string => {
    const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
    return p.length ? `?${p.join("&")}` : "";
  };
  return {
    async durum() {
      const r = await cagir("GET", "/durum");
      return r.ok ? tamam(((r.deger as { kaynaklar?: KaynakDurumu[] } | null)?.kaynaklar ?? []) as KaynakDurumu[]) : r;
    },
    async ara(i) {
      const r = await cagir("GET", `/ara${sorgu({ q: i.q, kaynak: i.kaynak?.join(","), mahkeme: i.mahkeme, yil_bas: i.yilBas, yil_son: i.yilSon, limit: i.limit, atla: i.atla, herhangi: i.herhangi ? 1 : undefined })}`, undefined, i.sinyal);
      if (!r.ok) return r;
      const d = r.deger as { sonuclar?: KararOzeti[]; basarisiz?: unknown } | null;
      const liste: AramaSonucu = (d?.sonuclar ?? []).map(ozetiTemizle);
      const basarisiz = Array.isArray(d?.basarisiz) ? d.basarisiz.filter((x): x is string => typeof x === "string" && x !== "") : [];
      return tamam(basarisiz.length ? Object.assign(liste, { basarisiz }) : liste);
    },
    async karar(kimlik) {
      const r = await cagir("GET", `/karar${sorgu({ kimlik })}`);
      if (!r.ok) return r;
      const d = r.deger as { kimlik: string; mahkeme: string; esas: string; karar: string; tarih: string; metin: string; ekleyen?: string; eklendi?: string };
      return tamam({ ...d, kimlik: metin(d.kimlik), mahkeme: metin(d.mahkeme), esas: metin(d.esas), karar: metin(d.karar), tarih: metin(d.tarih), metin: metin(d.metin) });
    },
    async indir(kaynak) {
      const r = await cagir("POST", "/indir", { kaynak }); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
    async kaldir(kaynak) {
      const r = await cagir("POST", "/kaldir", { kaynak }); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
    async kaynaklar() {
      const r = await cagir("GET", "/kaynaklar");
      return r.ok ? tamam(((r.deger as { kaynaklar?: KaynakOzeti[] } | null)?.kaynaklar ?? []) as KaynakOzeti[]) : r;
    },
    async kararOnizle(g) {
      const r = await cagir("POST", "/karar?onizle=1", istek(g)); // katman: baslik-degil
      if (!r.ok) return r;
      const d = r.deger as { onizleme: { kunye: KararKunyesi; ozet: string; metinsiz?: boolean }; metin?: string; ayni?: string; arsivde?: boolean };
      return tamam({ kunye: d.onizleme.kunye, ozet: d.onizleme.ozet, metinsiz: d.onizleme.metinsiz === true, ...(d.metin ? { metin: d.metin } : {}), ...(d.ayni ? { ayni: d.ayni, arsivde: d.arsivde === true } : {}) });
    },
    async kararEkle(g) {
      const r = await cagir("POST", "/karar", istek(g)); // katman: baslik-degil
      return r.ok ? tamam({ id: (r.deger as { id: string }).id }) : r;
    },
    async arsivle(kimlik) {
      const r = await cagir("POST", `/karar/${encodeURIComponent(kimlik)}/arsivle`, { kim: "bu cihaz" }); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
    async guncelle(kaynak) {
      const r = await cagir("POST", `/guncelle${sorgu({ kaynak })}`, {}); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
  };
  /** Through the relay the relay knows who is asking; straight to the service on this device the service is told it is this device. */
  function istek(g: KararGirdisi): KararGirdisi & { kim?: string } {
    return hazirTaban ? g : { ...g, kim: "bu cihaz" };
  }
}


const DOSYA_METNI = "T.C. YARGITAY 9. Hukuk Dairesi 2023/1234 E., 2024/567 K. Karar tarihi 12.03.2024. Dava konusu alacağın tahsilidir.";

export interface SahteIctihat extends IctihatPlug {
  /** The fake's own state: which sources are downloaded. */
  hazirlar(): string[];
  ilerlet(): void;
  /** The sources the fake was asked to update. */
  guncellenenler(): string[];
  /** The decisions the fake was asked to hide from search. */
  arsivlenenler(): string[];
}

/** A service in memory: two sources, a download that takes two steps, a few decisions to find, and the office's own source. */
export function ictihatSahte(): SahteIctihat {
  const hazir = new Set<string>();
  const iniyor = new Map<string, number>();
  const guncellenen: string[] = [];
  const kaynaklar = [
    { kaynak: "aym_norm", ad: "Anayasa Mahkemesi · norm denetimi", karar: 5563, indirme_mb: 27, yil: "1962–2026" }, // yil-izinli: sample data of the in-memory case-law stand-in
    { kaynak: "yargitay", ad: "Yargıtay", karar: 9820145, indirme_mb: 3300, yil: "1997–2026" }, // yil-izinli: sample data of the in-memory case-law stand-in
  ];
  const ofisKaynagi = { kaynak: OFIS_KAYNAGI, ad: "Ofis kararları", karar: 0, indirme_mb: 0, yil: "" };
  const kararlar: { kimlik: string; kaynak: string; mahkeme: string; esas: string; karar: string; tarih: string; metin: string; arsivde?: boolean }[] = [
    { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12", metin: "Kira bedelinin tespiti davasında kiracının itirazı yerindedir." }, // yil-izinli: sample data of the in-memory case-law stand-in
    { kimlik: "aym_norm:1", kaynak: "aym_norm", mahkeme: "", esas: "1977/89", karar: "1977/121", tarih: "1977-10-11", metin: "Anayasa Mahkemesi kararı kira artışı." },
  ];
  const kaynakListesi = () => (hazir.has(OFIS_KAYNAGI) ? [...kaynaklar, ofisKaynagi] : kaynaklar);
  /** A small reader of the header, enough to try the screens: "… 2022/5678 E., 2023/910 K. …". */
  function oku(metin: string): KararKunyesi {
    const e = /(\d{4}\/\d+)\s*E\./.exec(metin);
    const k = /(\d{4}\/\d+)\s*K\./.exec(metin);
    const d = /(\d+\. [\p{L} ]+? Dairesi)/u.exec(metin);
    const t = /(\d{2})\.(\d{2})\.(\d{4})/.exec(metin);
    return { mahkeme: /yarg[ıi]tay/i.test(metin) ? "Yargıtay" : "", daire: d?.[1] ?? "", esas: e?.[1] ?? "", karar: k?.[1] ?? "", tarih: t ? `${t[3]}-${t[2]}-${t[1]}` : "" };
  }
  const ayniMi = (a: KararKunyesi, b: { mahkeme: string; esas: string; karar: string }) => `${a.mahkeme} ${a.daire}`.trim() === b.mahkeme && a.esas === b.esas && a.karar === b.karar;
  const birlestir = (g: KararGirdisi): KararKunyesi => {
    const o = oku(g.metin ?? "");
    const v = g.kunye ?? {};
    return { mahkeme: v.mahkeme || o.mahkeme, daire: v.daire || o.daire, esas: v.esas || o.esas, karar: v.karar || o.karar, tarih: v.tarih || o.tarih };
  };
  const ofisKararlari = () => kararlar.filter((k) => k.kaynak === OFIS_KAYNAGI);
  return {
    hazirlar: () => [...hazir],
    guncellenenler: () => [...guncellenen],
    arsivlenenler: () => kararlar.filter((k) => k.arsivde).map((k) => k.kimlik),
    ilerlet() {
      for (const [k, n] of iniyor) {
        if (n >= 1) {
          iniyor.delete(k);
          hazir.add(k);
        } else iniyor.set(k, n + 1);
      }
    },
    async durum() {
      return tamam(kaynakListesi().map((k) => ({ ...k, hazir: hazir.has(k.kaynak), is: { durum: hazir.has(k.kaynak) ? "hazir" : iniyor.has(k.kaynak) ? "iniyor" : "yok", ...(iniyor.has(k.kaynak) ? { dosya: 1, toplam: 2 } : {}) }, ...(hazir.has(k.kaynak) ? { indirilen_karar: 1, disk_mb: 1 } : {}) })));
    },
    async ara(i) {
      const w = i.q.toLocaleLowerCase("tr").split(/\s+/).filter(Boolean);
      return tamam(kararlar.filter((k) => hazir.has(k.kaynak) && !k.arsivde && (!i.kaynak || i.kaynak.includes(k.kaynak)) && w[i.herhangi ? "some" : "every"]((x) => k.metin.toLocaleLowerCase("tr").includes(x.slice(0, 4)))).map((k, sira) => ({ kimlik: k.kimlik, kaynak: k.kaynak, mahkeme: k.mahkeme, esas: k.esas, karar: k.karar, tarih: k.tarih, parca: k.metin, uzunluk: k.metin.length, puan: Math.max(1, 100 - 7 * sira) })));
    },
    async karar(kimlik) {
      const k = kararlar.find((x) => x.kimlik === kimlik);
      return k ? tamam(k) : red("kayit_yok");
    },
    async indir(kaynak) {
      if (!kaynaklar.some((k) => k.kaynak === kaynak)) return red("kayit_yok");
      iniyor.set(kaynak, 0);
      return tamam(undefined);
    },
    async kaldir(kaynak) {
      hazir.delete(kaynak);
      return tamam(undefined);
    },
    async kaynaklar() {
      return tamam(
        kaynakListesi().map((k) => {
          const buKaynak = kararlar.filter((x) => x.kaynak === k.kaynak && !x.arsivde);
          return { kaynak: k.kaynak, ad: k.ad, hazir: hazir.has(k.kaynak), karar: buKaynak.length, son_karar: buKaynak.map((x) => x.tarih).sort().at(-1) ?? null, son_kontrol: k.kaynak === OFIS_KAYNAGI ? null : "2026-11-25 10:00:00", hata: "", guncellenebilir: hazir.has(k.kaynak) && k.kaynak !== OFIS_KAYNAGI, guncelleniyor: false }; // yil-izinli: sample data of the in-memory case-law stand-in
        }),
      );
    },
    async kararOnizle(g) {
      // a file is "read" into a made-up decision text; the real service reads a PDF / UDF through the relay
      const metin = g.metin ?? (g.dosyaId || g.dosya ? DOSYA_METNI : "");
      const kunye = birlestir({ ...g, metin });
      const ayni = ofisKararlari().find((k) => ayniMi(kunye, k));
      return tamam({ kunye, ozet: metin.slice(0, 300), metinsiz: !metin.trim(), ...(g.metin ? {} : metin ? { metin } : {}), ...(ayni ? { ayni: ayni.kimlik, arsivde: ayni.arsivde === true } : {}) });
    },
    async kararEkle(g) {
      const kunye = birlestir(g);
      if (!kunye.esas && !kunye.karar) return red("karar_kunye_eksik");
      const eski = g.yerine ? ofisKararlari().find((k) => k.kimlik === g.yerine) : undefined;
      if (g.yerine && !eski) return red("kayit_yok");
      const ayni = ofisKararlari().find((k) => k !== eski && ayniMi(kunye, k));
      if (ayni) return red("karar_zaten_var", { id: ayni.kimlik });
      if (eski) eski.arsivde = true;
      const kimlik = `${OFIS_KAYNAGI}:${ofisKararlari().length + 1}`;
      kararlar.push({ kimlik, kaynak: OFIS_KAYNAGI, mahkeme: `${kunye.mahkeme} ${kunye.daire}`.trim(), esas: kunye.esas, karar: kunye.karar, tarih: kunye.tarih, metin: g.metin?.trim() || `${kunye.mahkeme} ${kunye.daire} ${kunye.esas} E., ${kunye.karar} K.` });
      hazir.add(OFIS_KAYNAGI);
      return tamam({ id: kimlik });
    },
    async arsivle(kimlik) {
      const k = ofisKararlari().find((x) => x.kimlik === kimlik);
      if (!k) return red("kayit_yok");
      k.arsivde = true;
      return tamam(undefined);
    },
    async guncelle(kaynak) {
      if (!hazir.has(kaynak) || kaynak === OFIS_KAYNAGI) return red("kayit_yok");
      guncellenen.push(kaynak);
      return tamam(undefined);
    },
  };
}
