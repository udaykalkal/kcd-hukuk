import { red, tamam } from "../cekirdek/yanit";
import { bugun, gunMetni } from "../cekirdek/tarih";
import { bakimYaz } from "../cekirdek/bakim";
import type { HataKodu } from "../cekirdek/hata";
import type { GeriYukleme, YedekDosyasi, YedekDurumu, YedekKapisi, YedekKaydi } from "../google/yedek";

export interface SahteYedekSecenegi {
  saat?: () => Date;
  /** What the status says before anything is asked. */
  durum?: Partial<YedekDurumu>;
  /** The backups already in the folder. */
  dosyalar?: YedekDosyasi[];
  /** The office is too large to copy before a restore (`?sahte=yonetici,onceyok` in the fake build). */
  onceAlinamaz?: boolean;
  /** The second copy (a bucket) is on: every backup taken carries its state, as the relay writes it. */
  ikinciKopya?: boolean;
}

export type SahteYedek = YedekKapisi & {
  /** What was asked, in order. */
  cagri: string[];
  /** Set one to make that call fail with the code. */
  hata: { al?: HataKodu; indir?: HataKodu; geriYukle?: HataKodu; liste?: HataKodu; durum?: HataKodu };
  /** The office is too large to copy before a restore: a restore stops with `yedek_once_alinamadi` unless it is asked to go on without the copy. */
  onceAlinamaz: boolean;
};

/** An in-memory backup folder that answers like the relay's, for the tests and the fake build. */
export function yedekSahte(secenek: SahteYedekSecenegi = {}): SahteYedek {
  const saat = secenek.saat ?? (() => new Date());
  const dosyalar: YedekDosyasi[] = [...(secenek.dosyalar ?? [])];
  const d: YedekDurumu = { bugunAlindi: false, indirmeGerekli: false, sonYazma: "", tablolar: [], bakim: { acik: false, neden: "", kim: "", zaman: "" }, ...(secenek.durum ?? {}) };
  const KIM = "ayse@example.test";
  const cagri: string[] = [];
  const hata: SahteYedek["hata"] = {};
  const durumlar = { onceAlinamaz: secenek.onceAlinamaz === true };
  let n = 0;
  const yaz = (once: boolean): YedekKaydi => {
    const zaman = saat().toISOString();
    const gun = bugun(saat());
    const ek = once ? ` geri yükleme öncesi` : "";
    const id = `sahte-yedek-${++n}`;
    const ad = dosyalar.some((f) => f.ad === `KCD Yedek ${gun}.zip`) || once ? `KCD Yedek ${gun} 12.00.0${n % 10}${ek}.zip` : `KCD Yedek ${gun}.zip`;
    dosyalar.unshift({ id, ad, bayt: 48_000, durum: "tamam", zaman, fazla: false });
    return { gun, zaman, kim: KIM, durum: "tamam", ad, bayt: 48_000, dosyaId: id, ...(secenek.ikinciKopya ? { ikinciKopya: { durum: "tamam" as const, ad, zaman } } : {}) };
  };
  return {
    cagri,
    hata,
    get onceAlinamaz() {
      return durumlar.onceAlinamaz;
    },
    set onceAlinamaz(v: boolean) {
      durumlar.onceAlinamaz = v;
    },
    async durum() {
      cagri.push("durum");
      return hata.durum ? red(hata.durum) : tamam(structuredClone(d));
    },
    async al(otomatik = false) {
      cagri.push(otomatik ? "al:otomatik" : "al");
      if (otomatik && d.sonBasarili?.gun === bugun(saat())) return tamam({ zaten: true, son: d.sonBasarili });
      if (hata.al) {
        d.son = { gun: bugun(saat()), zaman: saat().toISOString(), kim: KIM, durum: hata.al === "yedek_dogrulanamadi" ? "dogrulanamadi" : "basarisiz", hata: hata.al };
        return red(hata.al);
      }
      d.son = d.sonBasarili = yaz(false);
      d.bugunAlindi = true;
      d.indirmeGerekli = !d.sonIndirme;
      return tamam({ son: d.son });
    },
    async liste() {
      cagri.push("liste");
      return hata.liste ? red(hata.liste) : tamam(structuredClone(dosyalar));
    },
    async indir(dosyaId) {
      cagri.push(`indir:${dosyaId}`);
      const f = dosyalar.find((x) => x.id === dosyaId);
      if (hata.indir || !f) return red(hata.indir ?? "yedek_yok");
      d.sonIndirme = { zaman: saat().toISOString(), kim: KIM, ad: f.ad };
      d.indirmeGerekli = false;
      return tamam(new Blob([`sahte yedek ${gunMetni(bugun(saat()))}`], { type: "application/zip" }));
    },
    async geriYukle(dosyaId, onay, secenek?: { onceYedeksiz?: boolean }) {
      const onceYok = secenek?.onceYedeksiz === true;
      cagri.push(`geri:${dosyaId}:${onay}${onceYok ? ":onceYedeksiz" : ""}`);
      const f = dosyalar.find((x) => x.id === dosyaId);
      if (!f) return red("yedek_yok");
      if (onay !== f.ad) return red("geri_yukleme_onayi");
      if (durumlar.onceAlinamaz && !onceYok) return red("yedek_once_alinamadi");
      const once = durumlar.onceAlinamaz ? null : (yaz(true).ad ?? null);
      const kayit: GeriYukleme = { zaman: saat().toISOString(), kim: KIM, ad: f.ad, once, durum: hata.geriYukle ? "yarim" : "tamam" };
      d.sonGeriYukleme = kayit;
      if (hata.geriYukle) {
        d.bakim = { acik: true, neden: "geri_yukleme", kim: KIM, zaman: kayit.zaman };
        bakimYaz(true);
        return red(hata.geriYukle, { yarim: "1", ...(once ? { once } : {}) });
      }
      bakimYaz(d.bakim.acik);
      return tamam({ ...kayit, ...(d.bakim.acik ? { bakimAcikKaldi: true } : {}) });
    },
    async bakim(acik) {
      cagri.push(`bakim:${acik}`);
      d.bakim = { acik, neden: acik ? "elle" : "", kim: KIM, zaman: saat().toISOString() };
      bakimYaz(acik);
      return tamam(structuredClone(d.bakim));
    },
  };
}
