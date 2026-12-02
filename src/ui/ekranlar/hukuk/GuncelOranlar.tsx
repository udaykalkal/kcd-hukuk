import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { oranAnahtariKoy, yayinIncelendi, type OranGetir } from "../../../servis/resmiOran";
import { sahteOranAcik, sahteOranGetir } from "../../../oturum/sahteOran";
import { bugun } from "../../../cekirdek/tarih";
import { ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { OranKarari } from "./OranKarari";
import { YayinIncelemesi } from "./YayinIncelemesi";
import { gunYazisi, ikiHaftaIcindeMi, oneriRedGeriAl, type OranTam } from "./oranIstemci";
import { bekleyenSayilari, kararListesi, type KararSatiri } from "./kararListesi";
import { useOranTam } from "./oranDurumu";

const SAYFA_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

/** "2026-11-26T09:12:00.000Z" → "26.11.2026 09:12" in the office's time. */
function sonKontrolMetni(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return p.replace(",", "");
}

function AnahtarPenceresi({ onKapat, onKaydet }: { onKapat: () => void; onKaydet: (anahtar: string) => Promise<boolean> }) {
  const [anahtar, setAnahtar] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (anahtar.trim().length < 8 || mesgul) return;
    setMesgul(true);
    const tamam = await onKaydet(anahtar.trim());
    setMesgul(false);
    if (tamam) onKapat();
    else setHata("Anahtar kaydedilemedi. Boşluk bırakmadan, olduğu gibi yapıştırın.");
  }
  return (
    <Pencere baslik="Anahtar ekle" boyut="S" onKapat={onKapat} disKapatir={false}>
      <form aria-label="Anahtar ekle" onSubmit={(e) => void gonder(e)}>
        <label className="small" htmlFor="oran-anahtar">TCMB veri servisi anahtarı</label>
        <input id="oran-anahtar" className="input" autoComplete="off" spellCheck={false} value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul || anahtar.trim().length < 8}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}


/** The details only an administrator needs: the connection, the last check, sources that could not be read, publications whose text changed. */
function Ayrinti({ tam, gorunum, getir, onKapat, onYenile }: { tam: OranTam; gorunum: readonly TabloGorunumu[]; getir: OranGetir; onKapat: () => void; onYenile: () => void }) {
  const [anahtarAcik, setAnahtarAcik] = useState(false);
  const d = tam.durum;
  const baslik = (id: string) => gorunum.find((t) => t.tanim.ad === id)?.tanim.baslik ?? id;
  const incelenecek = (d.yayinlar ?? []).filter((y) => y.hata || y.acikIs || y.pasaj !== y.kabul);
  return (
    <Pencere baslik="Kaynak ayrıntısı" boyut="M" sinif="ok-pencere" onKapat={onKapat}>
      <ListeKarti etiket="Kaynaklar">
        {d.acik ? (
          <ListeSatiri sinif="ls-serit-yok" ton="tas" baslik={`Son kontrol ${d.sonKontrol ? sonKontrolMetni(d.sonKontrol) : "henüz yapılmadı"}`} eylemler={d.anahtarli === false ? <button type="button" className="btn sm ghost" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button> : undefined} />
        ) : (
          <ListeSatiri sinif="ls-serit-yok" ton="tas" baslik="Kaynak bağlantısı kapalı" alt="TCMB veri servisinden anahtar ekleyin" eylemler={<button type="button" className="btn sm" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button>} />
        )}
      </ListeKarti>
      {d.eksikKaynaklar?.length ? <p className="small" role="status">Okunamayan kaynaklar · {d.eksikKaynaklar.map(baslik).join(", ")}</p> : null}
      {d.asgariHata ? <p className="small" role="status">{d.asgariHata}</p> : null}
      {tam.adresiEksik.length ? <p className="small" role="status">Yeni yılın kaynak adresi eklenmeli · {tam.adresiEksik.map((x) => x.ad).join(", ")}</p> : null}
      {incelenecek.map((y) => (
        <YayinIncelemesi key={y.tablo} yayin={y} baslik={baslik(y.tablo)} adaylar={{ getir, gorunum }} incele={async (eylem, not) => {
          await yayinIncelendi(getir, y.tablo, y.surum ?? "", eylem, not);
          onYenile();
        }} />
      ))}
      {anahtarAcik ? (
        <AnahtarPenceresi onKapat={() => setAnahtarAcik(false)} onKaydet={async (a) => {
          const k = await oranAnahtariKoy(getir, a);
          if (k) onYenile();
          return k !== null;
        }} />
      ) : null}
    </Pencere>
  );
}

/**
 * Resmî tablolar, for the administrator (20-UB-08): ONE line when proposals wait (the sheet opens on a press), then the tables
 * (`children`, given the number of waiting proposals per table), then, only when there is something, the publications of the
 * last two weeks that concern the office (one line each, the line opens the official text) and one line per table whose past
 * periods can be read from the source. Rejected proposals and the machine's details are behind two quiet entries.
 */
export function GuncelOranlar({ gorunum, getir = SAYFA_GETIR, simdi = new Date(), children }: { gorunum: readonly TabloGorunumu[]; getir?: OranGetir; simdi?: Date; children?: (bekleyen: ReadonlyMap<string, number>) => ReactNode }) {
  const { tam, yukle: oku, yaz: setTam } = useOranTam(getir);
  const [sayfa, setSayfa] = useState<{ tablo?: string; yalnizGecmis?: boolean } | null>(null);
  const [ayrinti, setAyrinti] = useState(false);
  const [redler, setRedler] = useState(false);
  const yukle = useCallback(async () => void (await oku()), [oku]);
  useEffect(() => {
    void yukle();
  }, [yukle]);
  const liste = useMemo<KararSatiri[]>(() => (tam ? kararListesi(tam, gorunum) : []), [tam, gorunum]);
  // one number: what waits, per table; the past periods are listed apart and are in neither the card nor the capsules
  const say = useMemo(() => bekleyenSayilari(liste), [liste]);
  const bekleyen = say.tablolar;
  if (!tam) return <>{children?.(bekleyen)}</>;
  const bugunIso = bugun(simdi);
  const ana = liste.filter((s) => s.tur !== "gecmis");
  const gecmis = [...new Map(liste.filter((s) => s.tur === "gecmis").map((s) => [s.tablo, s.tabloBaslik])).entries()].map(([tablo, baslik]) => ({ tablo, baslik, adet: liste.filter((s) => s.tur === "gecmis" && s.tablo === tablo).length }));
  const ogeler = tam.gazeteOgeleri.filter((o) => ikiHaftaIcindeMi(o.gun, bugunIso)).sort((a, b) => b.gun.localeCompare(a.gun));
  const adlar = [...new Set(ana.map((s) => s.tabloBaslik))];
  return (
    <>
      {ana.length > 0 ? (
        <ListeKarti etiket="Bekleyen öneriler">
          <ListeSatiri sinif="ls-serit-yok" ton="kum" baslik={`${say.oneri} öneri bekliyor`} alt={`${say.tablo < say.oneri ? `${say.tablo} tabloda: ` : ""}${adlar.length > 3 ? `${adlar.slice(0, 3).join(", ")} ve ${adlar.length - 3} tablo daha` : adlar.join(", ")}`} eylemler={<button type="button" className="btn sm" onClick={() => setSayfa({})}>{say.oneri > 1 ? "Hepsini incele" : "İncele"}</button>} />
        </ListeKarti>
      ) : null}
      {children?.(bekleyen)}
      {gecmis.length > 0 || ogeler.length > 0 ? (
        <ListeKarti etiket="Güncel oranlar" baslik="Güncel oranlar" yalnizYonetici>
          {gecmis.map((g) => (
            <ListeSatiri key={g.tablo} sinif="ls-serit-yok" ton="tas" baslik={`${g.baslik}: ${g.adet} geçmiş dönem kaynaktan okunabilir`} sag={<span className="small">İncele</span>} etiket={`${g.baslik} geçmiş dönemleri incele`} onClick={() => setSayfa({ tablo: g.tablo, yalnizGecmis: true })} />
          ))}
          {ogeler.map((o) => (
            <ListeSatiri key={`${o.gun}|${o.adres}`} sinif="ls-serit-yok" ton="tas" baslik={o.aile === "Kanun" ? o.baslik : `${o.aile} yayımlandı`} alt={`${gunYazisi(o.gun)} · ${o.neAnlama}`} href={o.adres} yeniSekme izsiz etiket={`${o.baslik} (yeni sekmede açılır)`} />
          ))}
        </ListeKarti>
      ) : null}
      <p className="small muted rt-alt">
        {tam.reddedilenler.length > 0 ? <button type="button" className="btn link" aria-expanded={redler} onClick={() => setRedler(!redler)}>Reddedilenler ({tam.reddedilenler.length})</button> : null}
        <button type="button" className="btn link" onClick={() => setAyrinti(true)}>Ayrıntı</button>
      </p>
      {redler ? (
        <ListeKarti etiket="Reddedilenler">
          {[...tam.reddedilenler].reverse().map((r) => (
            <ListeSatiri key={r.anahtar} sinif="ls-serit-yok" ton="tas" baslik={`${gorunum.find((t) => t.tanim.ad === r.tablo)?.tanim.baslik ?? r.tablo} · ${gunYazisi(r.a)}`} alt={`${r.kim} · ${gunYazisi(r.tarih)}${r.neden ? ` · ${r.neden}` : ""}`} eylemler={<button type="button" className="btn sm ghost" aria-label={`${r.anahtar} reddini geri al`} onClick={() => void oneriRedGeriAl(getir, r.anahtar).then((t) => t && setTam(t))}>Geri al</button>} />
          ))}
        </ListeKarti>
      ) : null}
      {sayfa ? <OranKarari acik kapat={() => { setSayfa(null); void yukle(); }} {...(sayfa.tablo ? { tablo: sayfa.tablo } : {})} yalnizGecmis={sayfa.yalnizGecmis === true} getir={getir} /> : null}
      {ayrinti ? <Ayrinti tam={tam} gorunum={gorunum} getir={getir} onKapat={() => setAyrinti(false)} onYenile={() => void yukle()} /> : null}
    </>
  );
}
