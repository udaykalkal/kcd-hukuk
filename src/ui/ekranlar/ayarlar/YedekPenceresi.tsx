import { useCallback, useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { YedekDosyasi, YedekKapisi } from "../../../oturum/yedekTipleri";
import { BekleSatiri, Kapsul, ListeKarti, ListeSatiri, Pencere, PencereAlt } from "../../ds";
import { GeriYuklePenceresi } from "./GeriYuklePenceresi";
import { yedekBasligi } from "./yedekMetin";

/** Saves bytes the page already holds as a file on this computer. */
function kaydet(icerik: Blob, ad: string): void {
  const url = URL.createObjectURL(icerik);
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** The backups in the office's folder: download one to this computer, or bring one back. Nothing here removes a file. */
export function YedekPenceresi({ kapi, onDegisti, onKapat }: { kapi: YedekKapisi; onDegisti: () => Promise<void>; onKapat: () => void }) {
  const [liste, setListe] = useState<YedekDosyasi[] | null>(null);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [geri, setGeri] = useState<YedekDosyasi | null>(null);

  const oku = useCallback(async () => {
    const s = await kapi.liste();
    if (s.ok) setListe(s.deger);
    else setHata(hataMetni(s.kod, s.p));
  }, [kapi]);
  useEffect(() => {
    void oku();
  }, [oku]);

  async function indir(f: YedekDosyasi) {
    setMesgul(true);
    setHata("");
    const s = await kapi.indir(f.id);
    if (s.ok) {
      kaydet(s.deger, f.ad);
      await onDegisti();
    } else setHata(hataMetni(s.kod, s.p));
    setMesgul(false);
  }

  return (
    <Pencere baslik="Yedekler" boyut="L" onKapat={onKapat} alt={<PencereAlt onVazgec={onKapat} vazgec="Kapat" />}>
      {hata ? <p role="alert" className="small bad">{hata}</p> : null}
      {liste === null ? (hata ? null : <BekleSatiri sinif="small muted" metin="Yedekler okunuyor…" />) : liste.length === 0 ? <p className="small muted">Klasörde henüz yedek yok.</p> : (
        <ListeKarti etiket="Yedek listesi">
          {liste.map((f) => {
            const { gun, baslik } = yedekBasligi(f.ad);
            return (
              <ListeSatiri
                key={f.id}
                ton={f.durum === "dogrulanamadi" ? "kiremit" : "yaprak"}
                baslik={baslik}
                alt={`${Math.max(1, Math.round(f.bayt / 1024)).toLocaleString("tr-TR")} KB`}
                sag={
                  <span className="btn-row yedek-satir-sag">
                    {f.durum === "dogrulanamadi" ? <Kapsul ton="kiremit">Doğrulanamadı</Kapsul> : null}
                    {f.fazla ? <Kapsul ton="kum">Süresi geçti</Kapsul> : null}
                    <button type="button" className="btn sm" disabled={mesgul} aria-label={`${gun} yedeğini indir`} onClick={() => void indir(f)}>İndir</button>
                    <button type="button" className="btn ghost sm" disabled={mesgul} aria-label={`${gun} yedeğini geri yükle`} onClick={() => setGeri(f)}>Geri yükle</button>
                  </span>
                }
              />
            );
          })}
        </ListeKarti>
      )}
      {liste?.some((f) => f.fazla) ? <p className="small muted">“Süresi geçti” olanlar saklama süresinin (son 30 gün, sonra bir yıl boyunca ayda bir) dışındadır. Program Drive’dan dosya silmez; isterseniz klasörden elle kaldırın.</p> : null}
      {geri ? <GeriYuklePenceresi kapi={kapi} dosya={geri} onBitti={async () => { await onDegisti(); await oku(); }} onKapat={() => setGeri(null)} /> : null}
    </Pencere>
  );
}
