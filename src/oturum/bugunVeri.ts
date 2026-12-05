import type { BugunVeri } from "../alan/bugun/sorgular";
import { birlestirildiMi, pasifMi } from "../sema/durumlar";
import { TUR } from "../sema/tur";
import type { OkunanKayit, Sorun } from "../veri/oku";
import type { Magaza, TabloIcerik } from "./baglan";
import type { BekleyenOge } from "./bekleyen";
import { uygulamaCanli } from "./sureDepo";

const ham = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
const gun = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : "";
};
/** `23.11.2026 10:00` → `2026-11-23`. */
const trGun = (s: string): string => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};

function satirlar(m: Magaza, rol: string, tur: string): OkunanKayit[] {
  return m.dosyalar[rol]?.tablolar.filter((t: TabloIcerik) => t.sekme.tur === tur && t.okuma).flatMap((t) => t.okuma?.kayitlar ?? []) ?? [];
}

const SORUN: Partial<Record<Sorun["tur"], "numara_yok" | "numara_iki_kez" | "baslik_sorunu" | "okunamadi">> = {
  numarasiz_satir: "numara_yok",
  kayit_no_yinelenen: "numara_iki_kez",
  baslik_yinelenen: "baslik_sorunu",
  kayit_basligi_yok: "baslik_sorunu",
  deger_okunamadi: "okunamadi",
};

const TAKILAN = new Set(["kayit_yok", "sutun_yok", "salt_okunur"]);

/**
 * What the morning page reads, from the files this session holds and from its own state (who is at the keyboard, what
 * waits, which rows vanished). A file that is not read gives an empty list, so the page shows what it has.
 */
export function bugunVeriKur(m: Magaza, durum: { kim: string; bekleyen: readonly BekleyenOge[]; pasifler: readonly { kayitNo: string; tur: string }[] }): BugunVeri {
  const kisi = m.baglanti?.ekip.find((e) => e.kisa === durum.kim);
  const dosyalar: BugunVeri["dosyalar"] = [];
  const bildirimGerekmiyor: Record<string, string> = {};
  for (const [tur, ad] of [[TUR.dava, "dava"], [TUR.icra, "icra"], [TUR.sorusturma, "sorusturma"], [TUR.arabuluculuk, "arabuluculuk"]] as const) {
    // a dosya merged into another stays in its sheet but is on no screen
    for (const k of satirlar(m, "dosya", tur).filter((x) => !birlestirildiMi(ham(x, "durum")))) {
      dosyalar.push({ kayitNo: k.kayitNo, tur: ad, sorumlu: ham(k, "sorumlu"), durum: ham(k, "durum"), muvekkilNo: (k.alanlar.muvekkilNo?.deger as string[] | undefined)?.[0] ?? "", mahkeme: ham(k, "merci"), konu: ham(k, "konu"), esas: ham(k, "esas"), karsi: ham(k, "karsi"), buro: ham(k, "buro"), acilis: gun(k, "acilis") });
      const b = gun(k, "bildirim");
      if (b) bildirimGerekmiyor[k.kayitNo] = b;
    }
  }
  const durusmalar = [...satirlar(m, "durusma", TUR.durusma), ...satirlar(m, "durusma", TUR.biten)].map((k) => ({
    kayitNo: k.kayitNo,
    dosya: (k.alanlar.dosya?.deger as string[] | undefined)?.[0] ?? "",
    tarih: gun(k, "tarih"),
    saat: ham(k, "saat"),
    mahkeme: ham(k, "mahkeme"),
    sonuclu: ham(k, "sonuc") !== "" || ham(k, "sonucTur") !== "",
    esas: ham(k, "esas"),
    katilan: ham(k, "katilan"),
  }));
  const sonGiden: Record<string, string> = {};
  for (const k of satirlar(m, "uygulama", TUR.yazisma)) {
    const yon = ham(k, "yon");
    const mNo = (k.alanlar.muvekkilNo?.deger as string[] | undefined)?.[0] ?? "";
    const t = gun(k, "tarih");
    if ((yon === "" || yon === "Giden") && mNo && t > (sonGiden[mNo] ?? "")) sonGiden[mNo] = t;
  }
  const sorunlar: BugunVeri["sorunlar"] = [];
  for (const s of m.sorunlar) {
    const tur = SORUN[s.sorun.tur];
    if (tur) sorunlar.push({ tur, yer: s.rol, sekme: s.tablo, ...("satir" in s.sorun ? { satir: s.sorun.satir } : {}), ...("kayitNo" in s.sorun ? { kayitNo: s.sorun.kayitNo } : {}) });
  }
  return {
    kim: durum.kim,
    ad: (kisi?.ad ?? durum.kim).split(/\s+/)[0] ?? durum.kim,
    dosyalar,
    durusmalar,
    sureler: satirlar(m, "uygulama", TUR.sure).filter(uygulamaCanli(m)).map((k) => ({ kayitNo: k.kayitNo, baslik: ham(k, "tur"), dosya: (k.alanlar.dosyaNo?.deger as string[] | undefined)?.[0] ?? "", sonGun: gun(k, "son"), guvenli: gun(k, "guvenli"), durum: ham(k, "durum"), sorumlu: ham(k, "sorumlu"), sureKaynagi: ham(k, "sureKaynagi"), kim: ham(k, "kim"), neZaman: ham(k, "neZaman") })),
    gorevler: satirlar(m, "uygulama", TUR.gorev).filter(uygulamaCanli(m)).map((k) => ({ kayitNo: k.kayitNo, is: ham(k, "gorev"), son: gun(k, "son"), saat: ham(k, "saat"), dosya: (k.alanlar.dosyaNo?.deger as string[] | undefined)?.[0] ?? "", durum: ham(k, "durum"), sorumlu: ham(k, "sorumlu"), tur: ham(k, "tur") })),
    muvekkiller: satirlar(m, "muvekkil", TUR.muvekkil).map((k) => ({ kayitNo: k.kayitNo, ad: ham(k, "ad"), aktif: !pasifMi(ham(k, "durum")), farkli: (k.alanlar.farkliKisiler?.deger as string[] | undefined) ?? [], olusturma: gun(k, "olusturma") })),
    etkinlikler: satirlar(m, "uygulama", TUR.etkinlik).map((k) => ({ dosya: ham(k, "kayit"), tarih: trGun(ham(k, "tarihSaat")) })).filter((e) => /^D-/i.test(e.dosya) && e.tarih !== ""),
    sonGiden,
    bildirimGerekmiyor,
    bekleyenler: durum.bekleyen.map((b) => ({ id: b.id, kayitNo: b.plan.adimlar.map((a) => (a.tur === "ekle" ? a.kayitNo : a.tur === "yaz" ? a.ref.kayitNo : "")).find(Boolean) ?? "", alan: b.plan.adimlar.flatMap((a) => (a.tur === "yaz" ? a.hucreler.map((h) => h.alan) : []))[0] ?? "", durum: b.durum === "cakisma" ? ("cakisma" as const) : b.durum === "reddedildi" || TAKILAN.has(b.neden) ? ("takildi" as const) : ("bekliyor" as const) })),
    sorunlar,
    pasifler: durum.pasifler.map((p) => ({ kayitNo: p.kayitNo, tur: p.tur })),
  };
}
