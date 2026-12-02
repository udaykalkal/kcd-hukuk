import { useState } from "react";
import { type TabloGorunumu } from "../../../servis/resmiGirdi";
import { yayinIncelendi, oneriDogrula, mevcutSatirlar, oneriSatirlari, oranDurumuOku, oranKontrolEt, type OneriSatiri, type OranDurumu, type OranGetir, type YayinFarki } from "../../../servis/resmiOran";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { YayinIncelemesi } from "./YayinIncelemesi";
import { Pencere, useToast } from "../../ds";
import { useKomut } from "../../kancalar";
import { oneriIslendi, oneriReddet, oranTamOku } from "./oranIstemci";
import { oranTamiYaz } from "../../app/oranKontrol";
import { KararSatiriGorunumu } from "./KararSatiriGorunumu";
import { kararSatiri } from "./kararListesi";

const SAYFA_GETIR: OranGetir = (u, i) => fetch(u, i);

/**
 * Who publishes each table's figure, named only: the program links to no address outside its allowed list (araclar/boyut.mjs).
 * A table not named here is looked up in the Official Gazette, which it may link to.
 */
const KAYNAK: Record<string, string> = {
  "yasal-faiz": "TCMB", // katman: baslik-degil
  "ticari-avans": "TCMB", // katman: baslik-degil
  "ttk-1530": "TCMB", // katman: baslik-degil
  "tufe": "TÜİK", // katman: baslik-degil
  "yi-ufe": "TÜİK", // katman: baslik-degil
  "tufe-yillik": "TÜİK", // katman: baslik-degil
  "ufe-yillik": "TÜİK", // katman: baslik-degil
  "tufe-ortalama": "TÜİK", // katman: baslik-degil
  "asgari-ucret": "Çalışma Bakanlığı", // katman: baslik-degil
  "kidem-tavani": "Çalışma Bakanlığı", // katman: baslik-degil
  "gelir-vergisi": "Gelir İdaresi", // katman: baslik-degil
  "gelir-vergisi-ucret-disi": "Gelir İdaresi", // katman: baslik-degil
};
const NOT: Record<string, string> = { "yasal-faiz": "31.07.2026’dan itibaren TCMB reeskont oranının %80’i (3095 s. Kanun m.1)." };

/** The latest figure of a table of dated rates, with the day it is in force from; other tables only say when they were saved. */
function sonDeger(t: TabloGorunumu): string {
  if (t.durum === "Değer yok") return "Değer yok";
  const son = t.tanim.tur === "oran" ? [...t.satirlar].sort((a, b) => b.a.localeCompare(a.a))[0] : undefined;
  return son ? `Son değer: ${son.b} · ${son.goster}` : t.son ? `Son güncelleme: ${t.son}` : "Kayıtlı";
}

/**
 * "Rakamları güncelle" (publish 1.38): one click asks the official data service, shows every change before anything is
 * saved (one sentence each, Kaydet · Yanlış; the figure is tapped to correct it), and lists the figures it cannot read itself, each with where to look.
 * `tablolar` narrows it to the figures one calculator uses.
 */
export function RakamlariGuncelle({ gorunum, tablolar, getir = SAYFA_GETIR }: { gorunum: readonly TabloGorunumu[]; tablolar?: readonly string[]; getir?: OranGetir }) {
  const komut = useKomut();
  const [acik, setAcik] = useState(false);
  const [durum, setDurum] = useState<OranDurumu | null>(null);
  const [uyari, setUyari] = useState("");
  const bildir = useToast();
  const [bakiyor, setBakiyor] = useState(false);
  const [yoksayilan, setYoksayilan] = useState<ReadonlySet<string>>(new Set());
  const [limit,setLimit] = useState(8);
  const ilgili = tablolar ? gorunum.filter((t) => tablolar.includes(t.tanim.ad)) : gorunum;
  const satirlar = durum ? oneriSatirlari([...durum.oneriler].sort((a,b) => b.a.localeCompare(a.a)), ilgili, yoksayilan).map((o) => kararSatiri(o, "oneri", ilgili, {})) : [];
  const publications = (durum?.yayinlar ?? []).filter(y => y.hata || y.acikIs || y.pasaj !== y.kabul);
  const first = (y: YayinFarki) => !y.hata && !y.kabul && (y.tablo.startsWith("kanun-") || y.tablo.startsWith("belge-") || y.tablo.startsWith("gib-tarife-"));
  const references = publications.filter(first);
  const issues = (durum?.yayinlar ?? []).filter(y => /^rg-/.test(y.tablo)).map(y => y.tablo.slice(3)).sort();
  const missing = issues.length ? 1 + Math.round((Date.parse(issues.at(-1)!) - Date.parse(issues[0]!)) / 86400000) - issues.length : 0;
  const okunan = new Set(durum?.acik && !durum.hata ? (durum.okunan ?? ["ticari-avans", "tufe", "yi-ufe", "tufe-yillik", "ufe-yillik", "tufe-ortalama"]) : []);
  const elle = ilgili.filter((t) => !okunan.has(t.tanim.ad));

  async function ac() {
    setAcik(true);
    setLimit(8);
    setUyari("");
    setDurum(null);
    setBakiyor(true);
    // The status read is local. Only the explicit POST checks sources.
    const once = await oranDurumuOku(getir);
    const tamDurum = await oranTamOku(getir);
    if (tamDurum) setYoksayilan(new Set([...tamDurum.reddedilenler, ...tamDurum.islenenler].map((r) => r.anahtar)));
    setDurum(once?.acik ? ((await oranKontrolEt(getir, mevcutSatirlar(gorunum))) ?? { ...once, hata: "kontrol", oneriler: [] }) : once);
    setBakiyor(false);
  }
  async function uygula(s: OneriSatiri, b?: string) {
    setBakiyor(true);
    try {
      const kontrol = await oneriDogrula(getir, s);
      if (kontrol.durum) setDurum(kontrol.durum);
      setUyari(kontrol.uyari);
      if (kontrol.uyari) return;
      const sonuc = await komut.calistir(s.komut, b === undefined ? s.girdi : { ...s.girdi, b, kaynak: `${s.girdi.kaynak} · elle düzeltildi` });
      if (alindi(sonuc)) bildir({ metin: kaydedildi(sonuc) ? "Kaydedildi" : "Kayıt yazılmayı bekliyor.", tur: kaydedildi(sonuc) ? "tamam" : "bilgi" });
      setUyari(alindi(sonuc) ? "" : "Değer kaydedilemedi. Kayıt değişmiş olabilir. Yeniden kontrol edin.");
      if (alindi(sonuc)) {
        // decided: gone from every place that shows it, whatever figure was saved
        const yeni = await oneriIslendi(getir, [s.anahtar]);
        if (yeni) { oranTamiYaz(yeni); setYoksayilan(new Set([...yeni.reddedilenler, ...yeni.islenenler].map((r) => r.anahtar).concat(s.anahtar))); }
      }
    } finally { setBakiyor(false); }
  }
  async function yanlis(s: OneriSatiri) {
    const t = await oneriReddet(getir, s.anahtar);
    if (t) { oranTamiYaz(t); setYoksayilan(new Set([...t.reddedilenler, ...t.islenenler].map((r) => r.anahtar).concat(s.anahtar))); }
  }
  const renderPublication = (y: YayinFarki) => (
    <YayinIncelemesi key={y.tablo} yayin={y} baslik={gorunum.find(t => t.tanim.ad === y.tablo)?.tanim.baslik} adaylar={{ getir, gorunum }}
              incele={async (eylem,not) => {
                const yeni = await yayinIncelendi(getir, y.tablo, y.surum!, eylem, not);
                if (yeni) setDurum(yeni);
                else setUyari("Yayın değişmiş olabilir. Yeniden kontrol edin.");
              }} />
  );
  return (
    <>
      <button type="button" className="btn" disabled={bakiyor} onClick={() => void ac()}>Güncellemeleri kontrol et</button>
      {acik ? (
        <Pencere baslik="Hesap güncellemeleri" onKapat={() => setAcik(false)}>
          {uyari ? <p role="alert" className="small">{uyari}</p> : null}
          {bakiyor ? <p role="status" className="small">Resmî kaynak soruluyor…</p> : null}
          {!bakiyor && !durum ? <p role="status" className="small">Resmî kaynak kontrolü bu oturumda yapılamıyor (yönetici ve bağlantı gerekir). Aşağıdakileri kaynağından bakıp girin.</p> : null}
          {durum && !durum.acik ? <p role="status" className="small">Kaynak bağlantısı kapalı: TCMB veri servisi anahtarı eklenmemiş. Anahtarı yönetici, Resmî tablolar sayfasındaki “Güncel oranlar” bölümünden ekler.</p> : null}
          {durum?.hata ? <p role="alert" className="small">TCMB’den şu an okunamadı. Aşağıdakileri kaynağından bakıp girin.</p> : null}
          {durum?.acik && !missing && !durum.hata && !durum.asgariHata && !durum.eksikKaynaklar?.length && satirlar.length === 0 && !durum.yayinlar?.some(y => y.hata || y.acikIs || y.pasaj !== y.kabul) ? <p role="status" className="small">Okunabilen tablolarda yeni değer yok.</p> : null}
          {durum?.asgariHata ? <p className="small" role="status">{durum.asgariHata}</p> : null}
          {durum?.eksikKaynaklar?.length ? <p role="alert" className="small">Kısmi kontrol · Okunamayan kaynaklar: {durum.eksikKaynaklar.join(", ")}</p> : null}
          {publications.filter(y => !first(y)).map(renderPublication)}
          {references.length ? <details><summary>İlk kez okunan resmî kaynaklar ({references.length})</summary>{references.map(renderPublication)}</details> : null}
          {satirlar.length > 0 ? (
            <>
              <h3 className="small">{satirlar.length} tutar veya oran önerisi</h3>
              <ul className="ok-liste">
                {satirlar.slice(0, limit).map((s) => <KararSatiriGorunumu key={s.anahtar} s={s} mesgul={bakiyor || komut.calisiyor} kaydet={(x, b) => void uygula(x, b)} yanlis={(x) => void yanlis(x)} />)}
              </ul>
              {satirlar.length > limit ? <button type="button" className="btn sm" onClick={() => setLimit(n => n+20)}>Daha fazla göster</button> : null}
            </>
          ) : null}
          {elle.length > 0 ? (
            <>
              <h3 className="small rg-liste">Elle kontrol edin</h3>
              <ul className="set-list rg-liste">
                {elle.map((t) => (
                  <li key={t.tanim.ad} className="set-row">
                    <span className="set-n">{t.tanim.baslik}</span>
                    <span className="set-status">{sonDeger(t)}{NOT[t.tanim.ad] ? ` · ${NOT[t.tanim.ad]}` : ""}</span>
                    {KAYNAK[t.tanim.ad] ? <span className="small muted">Kaynak: {KAYNAK[t.tanim.ad]}</span> : <span className="small muted">Kaynak: Resmî Gazete</span>}
                  </li>
                ))}
              </ul>
              <p className="small muted">Değeri Resmî tablolar sayfasından girin; hiçbir değer kendiliğinden yazılmaz.</p>
            </>
          ) : null}
        </Pencere>
      ) : null}
    </>
  );
}
