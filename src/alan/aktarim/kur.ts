import type { OkunanKayit } from "../../veri/oku";
import { MASRAF_YARDIMCI } from "../../sema/tur";
import { anahtar } from "../yazim/harf";
import { baglantiSayilari, denetimleriKos, tarihiOnarilanRapor } from "./denetim";
import { muvekkilEndeksi } from "./endeks";
import { eslesmemisRaporu } from "./eslesmemis";
import { bagliCoz, ciftAdlar, kismiIndeksiKur } from "./eslesme";
import { muvekkilEsle } from "./muvekkilEsle";
import { baglantiKoleksiyonlari, sayaclarKur } from "./baglanti";
import { devirUygula, kisaListeKur } from "./devir";
import { baslikNorm } from "../../cekirdek/metin";
import { etiketliKimlik, guvenliKimlik, kimlikCoz, type KimlikBilgisi } from "./kimlik";
import { satirCevir, type BagKaydi } from "./satir";
import { SPECLER, type KaynakSekme, type Spec } from "./spec";
import type { AktarimGirdisi, AktarimSonucu, Kayit, KaynakTablo } from "./tip";
import { donemBul } from "../../cekirdek/donem";
import { tahsilatTutarlari } from "./endeks";
import { eslesmeNotu, NOT_TURU } from "./not";
import { Toplayici } from "./toplayici";

interface Satir {
  tablo: KaynakTablo;
  sekme: KaynakSekme;
  kayit: OkunanKayit;
  ham: string;
  bilgi: KimlikBilgisi | null;
  id: string;
  atla: boolean;
  /** The number was made from the row's place: the row had none. */
  uretildi?: boolean;
  /** The number as written, when a character a document id cannot hold was replaced. */
  temizlendi?: string;
}


/** The text of every cell but the number, to see whether two rows with one number are the same row twice. */
const icerik = (k: OkunanKayit, idAlan: string): string => JSON.stringify(Object.entries(k.alanlar).filter(([a]) => a !== idAlan).map(([a, o]) => [a, o.ham]));

function taksitKimligi(k: OkunanKayit): { ham: string; id: string | null } {
  const a = k.alanlar.anlasma?.ham ?? "";
  const n = /^[Tt]?\s*(\d+)$/.exec(k.alanlar.taksit?.ham ?? "");
  const kim = kimlikCoz(a.split(/[\s;,]+/)[0] ?? "");
  return { ham: k.kayitNo, id: kim && n ? `${kim.kanonik}-${Number(n[1])}` : null };
}

/** The id of a row made from its place, for a row with no number at all: `durusmalar-durusmalar-12`. */
const uretilenKimlik = (koleksiyon: string, sekme: string, satir: number): string => `${koleksiyon}-${baslikNorm(sekme).toLowerCase().replace(/ /g, "-")}-${satir}`;

/** Phase one: every row's number, duplicates and collisions decided before any field is converted. A number that is there is never a reason to skip a row. */
function numaralari(spec: Spec, g: AktarimGirdisi, topla: Toplayici, kisaDonus: Map<string, string>): Satir[] {
  const hepsi: Satir[] = [];
  for (const tablo of g.tablolar) {
    for (const sekme of spec.kaynaklar) {
      if (sekme.tur !== tablo.tur) continue;
      for (const s of tablo.sorunlar) {
        if (s.tur === "numarasiz_satir" && tablo.numarasizlar === undefined) topla.atlananlar.push({ koleksiyon: spec.koleksiyon, kaynak: { dosya: tablo.dosya, sekme: tablo.sekme, satir: s.satir }, neden: "Kayıt numarası yok." });
        else if (s.tur === "kayit_basligi_yok") topla.atlananlar.push({ koleksiyon: spec.koleksiyon, kaynak: { dosya: tablo.dosya, sekme: tablo.sekme, satir: 0 }, neden: "Sekmede kayıt numarası sütunu yok; sekme okunmadı." });
      }
      const satirYap = (kayit: OkunanKayit): Satir => {
        const taksit = spec.koleksiyon === "taksitler" ? taksitKimligi(kayit) : null;
        const ham = taksit ? taksit.ham : (kayit.alanlar[spec.idAlan]?.ham ?? kayit.kayitNo).trim();
        const r: Satir = { tablo, sekme, kayit, ham, bilgi: null, id: "", atla: false };
        if (taksit?.id) r.id = taksit.id;
        else if (!taksit && ham !== "") {
          r.bilgi = kimlikCoz(ham);
          if (!r.bilgi) {
            r.id = guvenliKimlik(ham);
            if (r.id !== ham) r.temizlendi = ham;
          }
        }
        if (r.id === "" && r.bilgi === null) {
          r.id = uretilenKimlik(spec.koleksiyon, tablo.sekme, kayit.satir);
          r.uretildi = true;
        }
        return r;
      };
      for (const kayit of tablo.kayitlar) hepsi.push(satirYap(kayit));
      for (const kayit of tablo.numarasizlar ?? []) hepsi.push(satirYap(kayit));
    }
  }
  const kaynak = (s: Satir) => ({ dosya: s.tablo.dosya, sekme: s.tablo.sekme, satir: s.kayit.satir });
  const atla = (s: Satir, neden: string) => {
    s.atla = true;
    topla.atlananlar.push({ koleksiyon: spec.koleksiyon, kaynak: kaynak(s), neden });
  };

  // group by the number without its tag
  const gruplar = new Map<string, Satir[]>();
  for (const s of hepsi) {
    const anahtarId = s.bilgi?.kanonik ?? s.id;
    gruplar.set(anahtarId, [...(gruplar.get(anahtarId) ?? []), s]);
  }

  for (const [kanonik, uyeler] of gruplar) {
    const etiketGrup = new Map<string, Satir[]>();
    for (const s of uyeler) {
      const e = s.bilgi ? etiketliKimlik(s.bilgi) : kanonik;
      etiketGrup.set(e, [...(etiketGrup.get(e) ?? []), s]);
    }
    const cakisma = etiketGrup.size > 1;
    const yeniler: string[] = [];
    for (const [e, ayniNo] of etiketGrup) {
      const yeniId = cakisma ? e : kanonik;
      if (cakisma) kisaDonus.set(e.toUpperCase(), yeniId);
      yeniler.push(yeniId);
      const [ilk, ...tekrar] = ayniNo;
      if (!ilk) continue;
      if (spec.tekrar === "cogalt") {
        ayniNo.forEach((s, i) => (s.id = i === 0 ? yeniId : `${yeniId}~${i + 1}`));
        if (tekrar.length) topla.kimlikCakismalari.push({ koleksiyon: spec.koleksiyon, id: yeniId, yeniler: ayniNo.map((s) => s.id) });
        continue;
      }
      ilk.id = yeniId;
      if (tekrar.length) {
        topla.yinelenenler.push({ koleksiyon: spec.koleksiyon, id: yeniId, kaynaklar: ayniNo.map(kaynak), ayniIcerik: ayniNo.every((s) => icerik(s.kayit, spec.idAlan) === icerik(ilk.kayit, spec.idAlan)) });
        for (const t of tekrar) atla(t, `Aynı kayıt numarası (${yeniId}) birden çok satırda; ilk satır alındı.`);
      }
    }
    if (cakisma && spec.tekrar === "ilk") topla.kimlikCakismalari.push({ koleksiyon: spec.koleksiyon, id: kanonik, yeniler });
  }
  for (const r of hepsi) {
    if (r.atla) continue;
    if (r.uretildi) topla.degisiklik(spec.koleksiyon, r.id, "id", "", r.id, "numaraUretildi");
    else if (r.temizlendi !== undefined) topla.degisiklik(spec.koleksiyon, r.id, "id", r.temizlendi, r.id, "kimlik");
  }
  return hepsi;
}

/** "Tabloda yazan": every record the import leaves untied gets the remark built from its own row's cells. */
function notlariYaz(k: Record<string, Kayit[]>, satirlar: ReadonlyMap<string, Satir[]>, topla: Toplayici): void {
  const idx = new Map<string, Satir>();
  for (const [kol, l] of satirlar) for (const s of l) if (!s.atla) idx.set(`${kol}|${s.id}`, s);
  const BAGSIZ = ["durusmalar", "sureler", "tebligatlar", "gorevler", "notlar", "ozetler", "emsaller", "belgeKayitlari", "yazismalar"];
  for (const kol of [...Object.keys(NOT_TURU), ...BAGSIZ.filter((x) => !(x in NOT_TURU))]) {
    for (const r of k[kol] ?? []) {
      const bagsiz = kol in NOT_TURU && kol !== "durusmalar" ? r.muvekkilEslesme === "yok" : !Array.isArray(r.muvekkiller) || r.muvekkiller.length === 0;
      if (!bagsiz) continue;
      const s = idx.get(`${kol}|${r.id}`);
      if (s) r.eslesmeNotu = eslesmeNotu(NOT_TURU[kol] ?? "diger", s.kayit, s.tablo.sekme);
    }
  }
  for (const b of topla.baglanamayanlar) {
    const n = k[b.koleksiyon]?.find((r) => r.id === b.id)?.eslesmeNotu;
    if (typeof n === "string") b.not = n;
  }
}

/** Every field of every collection of the office's sheets, the bağlantı dosyası, and the report of what happened on the way. Pure: nothing is read or written outside the input, which is not changed. */
export function aktarimKur(g: AktarimGirdisi): AktarimSonucu {
  const topla = new Toplayici();
  const kisaDonus = new Map<string, string>();
  const koleksiyonlar: Record<string, Kayit[]> = {};
  const baglar: { koleksiyon: string; id: string; b: BagKaydi }[] = [];
  const muvekkilAdlari = new Map<string, string[]>();
  const dosyaMuvekkilleri = new Map<string, readonly string[]>();
  let kismiAra: (ad: string) => { id: string; ad: string }[] = () => [];

  const kimlikSon = (token: string): string => {
    const k = kimlikCoz(token);
    if (!k) return guvenliKimlik(token);
    return kisaDonus.get(etiketliKimlik(k).toUpperCase()) ?? k.kanonik;
  };

  // phase one: numbers, for every collection (links of one collection point to ids decided in another)
  const satirlar = new Map<string, Satir[]>();
  for (const spec of SPECLER) satirlar.set(spec.koleksiyon, numaralari(spec, g, topla, kisaDonus));

  // phase two: fields
  for (const spec of SPECLER) {
    const liste: Kayit[] = [];
    for (const s of satirlar.get(spec.koleksiyon) ?? []) {
      if (s.atla) continue;
      const r = satirCevir(spec, s.sekme, s.kayit, s.id, {
        ekip: g.ekip,
        burolar: g.baglanti.burolar,
        topla,
        kimlikSon,
        muvekkilAdlari,
        muvekkilKismi: (ad) => kismiAra(ad),
        dosyaMuvekkilleri,
      });
      const kayit: Kayit = { id: s.id, ...r.alanlar, ...(s.sekme.ek ?? {}) };
      if (Object.keys(r.ham).length) kayit.ham = r.ham;
      kayit.kaynak = { dosya: s.tablo.dosya, sekme: s.tablo.sekme, satir: s.kayit.satir };
      if (spec.koleksiyon === "tahsilatlar") {
        const dn = donemBul(typeof kayit.tarih === "string" ? kayit.tarih : undefined, s.kayit.alanlar.ay?.ham ?? "");
        if (dn.donem) kayit.donem = dn.donem;
        if (dn.ayDonemi) kayit.ayDonemi = dn.ayDonemi;
        if (dn.ayMetni) {
          kayit.ayMetni = dn.ayMetni;
          topla.birak("tahsilatlar", s.id, "ay", dn.ayMetni, "ayMetni");
        }
        if (dn.uyusmuyor && typeof kayit.tarih === "string") topla.tarihAyUyusmuyor.push({ id: s.id, tarih: kayit.tarih, ay: (s.kayit.alanlar.ay?.ham ?? "").trim() });
        const hucre = (s.kayit.alanlar.ayHucre?.ham ?? "").trim();
        if (hucre !== "") kayit.ayTablosuHucresi = hucre;
        if (dn.sadeceAy) for (const [b, n] of tahsilatTutarlari(kayit)) topla.sadeceAy.toplam[b] = (topla.sadeceAy.toplam[b] ?? 0) + n;
        if (dn.sadeceAy) topla.sadeceAy.satir++;
      }
      const d = devirUygula(spec.koleksiyon, kayit, g.devirGunu);
      if (d.soru) topla.birak(spec.koleksiyon, s.id, "tarih", "", "tarihYok");
      for (const b of r.baglar) baglar.push({ koleksiyon: spec.koleksiyon, id: s.id, b });
      liste.push(kayit);
    }
    liste.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (liste.length) koleksiyonlar[spec.koleksiyon] = liste;
    if (spec.koleksiyon === "dosyalar") for (const d of liste) if (Array.isArray(d.muvekkiller)) dosyaMuvekkilleri.set(d.id, d.muvekkiller as string[]);
    if (spec.koleksiyon === "muvekkiller") {
      ciftAdlar(liste, topla);
      kismiAra = kismiIndeksiKur(liste);
      for (const m of liste) {
        const adlar = [m.ad, ...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string" && x !== "");
        for (const ad of adlar) {
          const kanahtar = anahtar(ad);
          const var_ = muvekkilAdlari.get(kanahtar) ?? [];
          if (!var_.includes(m.id)) muvekkilAdlari.set(kanahtar, [...var_, m.id]);
        }
      }
    }
  }

  bagliCoz(koleksiyonlar.dosyalar ?? [], topla, kimlikSon, baglar, g.ekip);
  muvekkilEsle(koleksiyonlar, g, topla);
  notlariYaz(koleksiyonlar, satirlar, topla);
  Object.assign(koleksiyonlar, baglantiKoleksiyonlari(g, topla));
  for (const ad of Object.keys(koleksiyonlar)) if (!koleksiyonlar[ad]?.length) delete koleksiyonlar[ad];

  const ozetler = muvekkilEndeksi(koleksiyonlar);
  if (ozetler.length) koleksiyonlar.muvekkilOzetleri = ozetler;
  topla.baglanti = baglantiSayilari(koleksiyonlar);
  topla.denetimler = denetimleriKos(g, koleksiyonlar, ozetler, topla.atlananlar, topla.baglanamayanlar);
  topla.tarihiOnarilan = tarihiOnarilanRapor(g);
  topla.eslesmemis = eslesmemisRaporu(koleksiyonlar);

  // links that point to no record
  const var_ = new Map<string, Set<string>>();
  for (const [ad, l] of Object.entries(koleksiyonlar)) var_.set(ad, new Set(l.map((k) => k.id)));
  const silinmis = new Set((koleksiyonlar.silinenler ?? []).map((k) => k.id));
  for (const { koleksiyon, id, b } of baglar) {
    if (!b.kontrol) continue;
    for (const h of b.hedefler) {
      if (b.koleksiyonlar.some((c) => var_.get(c)?.has(h))) continue;
      topla.kopukBaglantilar.push({ koleksiyon, id, alan: b.alan, hedef: h, hedefKoleksiyonlar: [...b.koleksiyonlar], silinmis: silinmis.has(h) });
    }
  }

  // a collection of the sheets that came out empty says why
  const anaBuro = g.baglanti.burolar.find((b) => b.ana)?.kod ?? "";
  const BEKLENEN: Readonly<Record<string, string>> = { anlasmalar: `«${anaBuro} Anlaşmalar»`, tahsilatlar: `«${anaBuro} Tahsilatlar»`, taksitler: `«${"Taksitler".toLocaleUpperCase("tr")}»` };
  for (const spec of SPECLER) {
    if (koleksiyonlar[spec.koleksiyon]) continue;
    const turler = spec.kaynaklar.map((k) => k.tur);
    const tablolar = g.tablolar.filter((t) => turler.includes(t.tur));
    const beklenen = BEKLENEN[spec.koleksiyon];
    let neden: string;
    if (tablolar.length === 0) neden = `Oturumun okuduğu dosyalarda bu sekme yok (dosyada bulunamadı ya da bağlanmadı${beklenen ? `; sekme adı ${beklenen} olmalı` : ""}).`;
    else if (tablolar.every((t) => t.okunamadi !== undefined)) neden = `Sekme okunamadı: ${tablolar.map((t) => `${t.sekme} (${t.okunamadi})`).join(", ")}.`;
    else if (tablolar.every((t) => t.kayitlar.length + (t.numarasizlar?.length ?? 0) === 0)) neden = `Sekme var (${tablolar.map((t) => t.sekme).join(", ")}) ama içinde veri satırı yok.`;
    else neden = "Satırlar var ama hiçbiri aktarılamadı (atlanan satırlara bakın).";
    topla.bosKoleksiyonlar.push({ koleksiyon: spec.koleksiyon, neden });
  }

  // counters
  const kullanilan = [...Object.entries(koleksiyonlar).filter(([ad]) => ad !== "kisiler" && ad !== "burolar" && ad !== "ayarlar" && ad !== "muvekkilOzetleri").flatMap(([, l]) => l.map((k) => k.id)), ...silinmis];
  const sayaclar = sayaclarKur(kullanilan, g.baglanti.numaralar);
  if (sayaclar.length) koleksiyonlar.sayaclar = sayaclar;

  // tabs nobody reads
  const okunan = new Set(SPECLER.flatMap((s) => s.kaynaklar.map((k) => k.tur)));
  for (const t of g.tablolar) {
    if (t.okunamadi !== undefined) {
      topla.okunmayanSekmeler.push({ dosya: t.dosya, sekme: t.sekme, neden: `Okunamadı (${t.okunamadi}): bu sekmenin kayıtları aktarılmadı.` });
      continue;
    }
    if (okunan.has(t.tur)) continue;
    topla.okunmayanSekmeler.push({
      dosya: t.dosya,
      sekme: t.sekme,
      neden: MASRAF_YARDIMCI.has(t.tur) ? "Yardımcı görünüm: veritabanında sorgu olur, aktarılmaz." : t.tur === "AY_TABLOSU" ? "Aylık yıl tablosu: tahsilatlar sekmesinden yeniden hesaplanır, aktarılmaz." : "Bu sekme türü okunmaz.",
    });
  }

  const sayilar: Record<string, number> = {};
  for (const [ad, l] of Object.entries(koleksiyonlar)) sayilar[ad] = l.length;
  return { koleksiyonlar, rapor: topla.rapor(sayilar), kisaListeler: kisaListeKur(koleksiyonlar, g.devirGunu) };
}
