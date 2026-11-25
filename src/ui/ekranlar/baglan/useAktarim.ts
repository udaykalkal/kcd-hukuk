import { useEffect, useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { bugun } from "../../../cekirdek/tarih";
import { AKTARIM_ORTAMI, aktarimiYaz, aktarimOnizle, aktarimRaporuMetni, aktarimSayilari, type AktarimIlerlemesi, type AktarimKonumu, type AktarimSonucu, type AktarimYazimSonucu, type DbDurumu } from "../../../servis/aktarim";
import { useKalici } from "../../ds";
import { useOturum } from "../../kancalar";

/** The report as a file the page builds itself: no server, no address, nothing sent. */
function dosyaIndir(metin: string, dosyaAdi: string): void {
  const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * The state of the move to the trial database: the day, the last preview, the last write and what the database holds. The
 * results are kept while the page is open (the window can be closed and opened again); a write that is going on is not.
 * Only the yönetici sees the tool; the preview reads only and the write changes nothing in the tables.
 */
export function useAktarim() {
  const o = useOturum();
  const [yonetici, setYonetici] = useState<boolean | null>(null);
  const [devirGunu, setDevirGunu] = useKalici<string>("aktarim.gun", () => bugun(new Date()));
  const [onizleme, setOnizleme] = useKalici<AktarimSonucu | null>("aktarim.onizleme", null);
  const [onizlemeGunu, setOnizlemeGunu] = useKalici<string>("aktarim.onizlemeGunu", "");
  const [sonuc, setSonuc] = useKalici<AktarimYazimSonucu | null>("aktarim.sonuc", null);
  const [durum, setDurum] = useKalici<DbDurumu | null>("aktarim.durum", null);
  const [sekme, setSekme] = useKalici<string>("aktarim.sekme", "ozet");
  const [onayBekliyor, setOnayBekliyor] = useState(false);
  const [yaziyor, setYaziyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<AktarimIlerlemesi | null>(null);
  const [durumHata, setDurumHata] = useState("");
  const dur = useRef<AbortController | null>(null);
  const kapi = o.islem.veritabaniKapisi();

  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the card opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A failed check closes the write; the report can still be downloaded. */
  const basarisiz = onizleme?.rapor.denetimler.filter((x) => !x.gecti && x.tur === "engel") ?? [];
  const engel = basarisiz.length > 0 ? `Veritabanına yazılmaz: ${basarisiz.length} denetim geçmedi (ilki: ${basarisiz[0]?.ad}). Ayrıntı “Denetimler” sekmesinde; rapor yine indirilebilir.` : null;
  const sayilar = onizleme ? aktarimSayilari(onizleme.koleksiyonlar) : null;

  function onizle(): void {
    setOnizleme(aktarimOnizle(o.magaza, devirGunu));
    setOnizlemeGunu(devirGunu);
    setSekme("ozet");
    setOnayBekliyor(false);
    setSonuc(null);
    setIlerleme(null);
  }

  async function yaz(g: { basla?: AktarimKonumu; kismen?: boolean } = {}): Promise<void> {
    if (!onizleme || !kapi || yaziyor || engel !== null) return;
    const kontrol = new AbortController();
    dur.current = kontrol;
    setOnayBekliyor(false);
    setYaziyor(true);
    setSonuc(null);
    try {
      const s = await aktarimiYaz(onizleme.koleksiyonlar, kapi, { sinyal: kontrol.signal, ilerleme: setIlerleme, ...g });
      setSonuc(s);
    } finally {
      setYaziyor(false);
      dur.current = null;
    }
  }

  async function veritabaniniGor(): Promise<void> {
    if (!kapi) return;
    setDurumHata("");
    const s = await kapi.durum(AKTARIM_ORTAMI);
    if (s.ok) setDurum(s.deger);
    else {
      setDurum(null);
      setDurumHata(hataMetni(s.kod, s.p));
    }
  }

  function raporuIndir(): void {
    if (onizleme) dosyaIndir(aktarimRaporuMetni(onizleme, onizlemeGunu), `aktarim-raporu-${onizlemeGunu}.json`);
  }

  return { yonetici, magaza: o.magaza, devirGunu, setDevirGunu, onizleme, onizlemeGunu, sonuc, durum, sekme, setSekme, onayBekliyor, setOnayBekliyor, yaziyor, ilerleme, durumHata, kapi, sayilar, engel, onizle, yaz, durdur: () => dur.current?.abort(), veritabaniniGor, raporuIndir };
}

export type AktarimDurumu = ReturnType<typeof useAktarim>;
