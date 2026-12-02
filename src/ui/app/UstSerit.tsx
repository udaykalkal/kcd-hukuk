import { useEffect, useState, useSyncExternalStore } from "react";
import { bakimDinle, bakimOku } from "../../cekirdek/bakim";
import { hataMetni } from "../../cekirdek/hata";
import { bugun } from "../../cekirdek/tarih";
import { useOturum } from "../kancalar";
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

/** The strips above every page: "Bakım" while writes are closed, and today's failed backup for the yönetici. */
export function UstSerit({ saat = SAAT }: { saat?: () => Date }) {
  const o = useOturum();
  const bakim = useSyncExternalStore(bakimDinle, bakimOku, bakimOku);
  const uyari = useSyncExternalStore(yedekUyarisiDinle, yedekUyarisiOku, yedekUyarisiOku);
  useGunlukYedek(saat);
  const [kapatilan, setKapatilan] = useState(kapaliGun);
  // 19-AS-04: one quiet line, once per day: closed today it stays closed today, and comes back tomorrow if the backup failed again
  const [gun, setGun] = useState(() => bugun(saat()));
  useEffect(() => {
    const yenile = () => setGun(bugun(saat()));
    document.addEventListener("visibilitychange", yenile);
    return () => document.removeEventListener("visibilitychange", yenile);
  }, [saat]);
  const gorunur = uyari !== "" && kapatilan !== gun;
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
    </>
  );
}
