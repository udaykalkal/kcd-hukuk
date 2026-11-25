import { useCallback, useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { OFIS_KAYNAGI, type IctihatPlug, type KaynakOzeti } from "../../../servis/ictihat";
import { Kapsul, ListeKarti, ListeSatiri, Pencere, tarihMetni } from "../../ds";

/** "2026-11-25 10:30:00" → "25.11.2026 10:30". */
export function zamanMetni(z: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(z ?? "");
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : "";
}

/**
 * "Kaynaklar": which sets of decisions the search holds, how many each, the newest decision, and when each was last checked.
 * A source that can be brought up to date shows "Şimdi güncelle" to the yönetici; the sets are also checked once a day by
 * themselves. The office's own decisions are one of the rows.
 */
export function KaynakOzetleri({ plug, yonetici, onKapat }: { plug: IctihatPlug; yonetici: boolean; onKapat: () => void }) {
  const [liste, setListe] = useState<KaynakOzeti[] | null>(null);
  const [hata, setHata] = useState("");
  const yenile = useCallback(async () => {
    const r = await plug.kaynaklar();
    if (r.ok) {
      setListe(r.deger.filter((k) => k.hazir));
      setHata("");
    } else setHata(hataMetni(r.kod, r.p ?? {}));
  }, [plug]);
  useEffect(() => {
    void yenile();
  }, [yenile]);
  const suruyor = liste?.some((k) => k.guncelleniyor) ?? false;
  useEffect(() => {
    if (!suruyor) return;
    const t = setInterval(() => void yenile(), 3000);
    return () => clearInterval(t);
  }, [suruyor, yenile]);

  async function guncelle(kaynak: string) {
    const r = await plug.guncelle(kaynak);
    setHata(r.ok ? "" : hataMetni(r.kod, r.p ?? {}));
    void yenile();
  }

  return (
    <Pencere baslik="Kaynaklar" boyut="L" onKapat={onKapat}>
      {hata ? <p className="small" role="alert">{hata}</p> : null}
      {liste === null && !hata ? <p className="small muted" role="status">Kaynaklar okunuyor…</p> : null}
      {liste?.length === 0 ? <p className="small muted">Henüz aranabilir kaynak yok.</p> : null}
      {liste && liste.length > 0 ? (
        <ListeKarti etiket="Kaynaklar" sinif="kk-kaynaklar">
          {liste.map((k) => {
            const son = tarihMetni(k.son_karar ?? "");
            const kontrol = zamanMetni(k.son_kontrol);
            const alt = [
              `${k.karar.toLocaleString("tr-TR")} karar`,
              son ? `Son karar ${son}` : "",
              k.kaynak === OFIS_KAYNAGI ? "Avukatların eklediği kararlar" : kontrol ? `Son kontrol ${kontrol}` : k.guncellenebilir ? "Henüz kontrol edilmedi" : "Bu kaynak kendiliğinden güncellenmez",
            ].filter((x) => x).join(" · ");
            return (
              <ListeSatiri
                key={k.kaynak}
                ton="gul"
                baslik={<strong>{k.ad}</strong>}
                alt={alt}
                sag={k.guncelleniyor ? <Kapsul ton="gok">Güncelleniyor…</Kapsul> : k.hata ? <Kapsul ton="kiremit" baslik={k.hata}>Güncellenemedi</Kapsul> : k.kaynak === OFIS_KAYNAGI ? <Kapsul ton="gul">Ofis kararı</Kapsul> : k.guncellenebilir ? <Kapsul ton="tas">Her gün kontrol edilir</Kapsul> : undefined}
                eylemler={yonetici && k.guncellenebilir && !k.guncelleniyor ? <button type="button" className="btn sm" aria-label={`Şimdi güncelle · ${k.ad}`} onClick={() => void guncelle(k.kaynak)}>Şimdi güncelle</button> : undefined}
              />
            );
          })}
        </ListeKarti>
      ) : null}
    </Pencere>
  );
}
