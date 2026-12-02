import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { bakimDinle, bakimOku } from "../../cekirdek/bakim";
import { hataMetni } from "../../cekirdek/hata";
import { bugun } from "../../cekirdek/tarih";
import { useOturum, useYonetici } from "../kancalar";
import { resmiTabloGorunumu } from "../../servis/resmiGirdi";
import type { OranGetir } from "../../servis/resmiOran";
import { bekleyenSayilari, kararListesi } from "../ekranlar/hukuk/kararListesi";
import { ORAN_GETIR, oranOnerisiDinle, oranOnerisiOku, oranTamiDinle, oranTamiOku, useGunlukOranKontrol } from "./oranKontrol";
import { yedekUyarisiDinle, yedekUyarisiOku, yedekUyarisiYaz } from "./yedekUyari";

const KAPALI_ANAHTAR = "kcd2:yedekUyarisiKapali";
/** The day (Istanbul) on which the lawyer closed the backup line; the line stays closed for that day only. */
const kapaliGun = (): string => {
  try {
    return localStorage.getItem(KAPALI_ANAHTAR) ?? "";
  } catch {
    return "";
  }
};
const kapaliYaz = (gun: string): void => {
  try {
    localStorage.setItem(KAPALI_ANAHTAR, gun);
  } catch { /* closed until the page is reloaded */ }
};

const ORAN_KAPALI_ANAHTAR = "kcd2:oranOnerisiKapali";
const oranKapaliGun = (): string => {
  try {
    return localStorage.getItem(ORAN_KAPALI_ANAHTAR) ?? "";
  } catch {
    return "";
  }
};
const oranKapaliYaz = (gun: string): void => {
  try {
    localStorage.setItem(ORAN_KAPALI_ANAHTAR, gun);
  } catch { /* closed until the page is reloaded */ }
};

const BAK_MS = 10 * 60_000;
const SAAT = () => new Date();

/**
 * The first yönetici who has the page open on an Istanbul day starts that day's backup (there is no timer on the
 * server). Asked once a day; a dead connection is tried again, a backup that failed is only said.
 */
function useGunlukYedek(saat: () => Date): void {
  const o = useOturum();
  useEffect(() => {
    const kapi = o.islem.yedekKapisi();
    if (!kapi) return;
    let canli = true;
    let bakilan = "";
    const bak = async () => {
      const gun = bugun(saat());
      if (bakilan === gun) return;
      bakilan = gun;
      const a = await o.islem.anahtarDurumu();
      if (!canli) return;
      if (!a.ok) {
        bakilan = "";
        return;
      }
      if (!a.deger.yonetici) return;
      const s = await kapi.al(true);
      if (!canli) return;
      if (s.ok) return yedekUyarisiYaz("");
      if (s.kod === "baglanti_yok" || s.kod === "giris_yok") bakilan = "";
      yedekUyarisiYaz(hataMetni(s.kod, s.p));
    };
    const gorunur = () => {
      if (document.visibilityState === "visible") void bak();
    };
    void bak();
    const t = setInterval(gorunur, BAK_MS);
    document.addEventListener("visibilitychange", gorunur);
    return () => {
      canli = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", gorunur);
      yedekUyarisiYaz("");
    };
    // one watch for as long as the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** What the slot of the decision sheet is given: the sheet is the screen lane's (20-UB-04). */
export interface OranKarariOzellikleri {
  acik: boolean;
  kapat: () => void;
}

/**
 * The strips above every page: "Bakım" while writes are closed, today's failed backup for the yönetici, and (20-DS-02) one calm
 * line for the yönetici when official rate proposals wait. `oranKarari` is the slot of the screen lane's decision sheet; without
 * it the line leads to Resmî tablolar.
 */
export function UstSerit({ saat = SAAT, getir = ORAN_GETIR, oranKarari }: { saat?: () => Date; getir?: OranGetir; oranKarari?: (o: OranKarariOzellikleri) => ReactNode }) {
  const o = useOturum();
  const bakim = useSyncExternalStore(bakimDinle, bakimOku, bakimOku);
  const uyari = useSyncExternalStore(yedekUyarisiDinle, yedekUyarisiOku, yedekUyarisiOku);
  useGunlukYedek(saat);
  useGunlukOranKontrol(saat, getir);
  const yonetici = useYonetici();
  const sade = useSyncExternalStore(oranOnerisiDinle, oranOnerisiOku, oranOnerisiOku);
  const tam = useSyncExternalStore(oranTamiDinle, oranTamiOku, oranTamiOku);
  const gorunum = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  // the same number as the card on Resmî tablolar: counted from the status with the tables as they are NOW, so a decided proposal is gone here at once
  const oneri = useMemo(() => (tam && gorunum ? bekleyenSayilari(kararListesi(tam, gorunum)).oneri : sade), [tam, gorunum, sade]);
  const [oranKapali, setOranKapali] = useState(oranKapaliGun);
  const [kararAcik, setKararAcik] = useState(false);
  const [kapatilan, setKapatilan] = useState(kapaliGun);
  // 19-AS-04: one quiet line, once per day: closed today it stays closed today, and comes back tomorrow if the backup failed again
  const [gun, setGun] = useState(() => bugun(saat()));
  useEffect(() => {
    const yenile = () => setGun(bugun(saat()));
    document.addEventListener("visibilitychange", yenile);
    return () => document.removeEventListener("visibilitychange", yenile);
  }, [saat]);
  const gorunur = uyari !== "" && kapatilan !== gun;
  // a member sees nothing new here: the line is for the yönetici, who decides for the whole office
  const oranGorunur = yonetici && oneri > 0 && oranKapali !== gun;
  return (
    <>
      {bakim ? (
        <div className="ust-serit bakim" role="status" aria-label="Bakım">
          <span><b>Bakım:</b> kayıtlar okunur, yeni değişiklik yazılmaz.</span>
          <button type="button" className="btn sm" onClick={() => void o.islem.baglan()}>Yeniden dene</button>
        </div>
      ) : null}
      {gorunur ? (
        <p className="ust-serit hata" role="status">
          <span>Bugünkü yedek alınamadı. {uyari} <a href="#ayarlar?g=veri">Veri ve bakım</a></span>
          <button type="button" className="btn ghost sm" aria-label="Uyarıyı kapat" onClick={() => { kapaliYaz(gun); setKapatilan(gun); }}>×</button>
        </p>
      ) : null}
      {oranGorunur ? (
        <p className="ust-serit hata" role="status" aria-label="Resmî oran önerileri">
          <span>
            {oneri} resmî oran önerisi ·{" "}
            {oranKarari ? <button type="button" className="btn link" onClick={() => setKararAcik(true)}>İncele</button> : <a href="#hukuk?s=resmi">İncele</a>}
          </span>
          <button type="button" className="btn ghost sm" aria-label="Uyarıyı kapat" onClick={() => { oranKapaliYaz(gun); setOranKapali(gun); }}>×</button>
        </p>
      ) : null}
      {oranKarari ? oranKarari({ acik: kararAcik, kapat: () => setKararAcik(false) }) : null}
    </>
  );
}
