import { useState } from "react";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { yayinIncelendi, oneriDogrula, mevcutSatirlar, oneriSatirlari, oranDurumuOku, oranKontrolEt, yoksayilanEkle, yoksayilanlariOku, type OneriSatiri, type OranDurumu, type OranGetir, type YayinFarki } from "../../../servis/resmiOran";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { DIGER_HESAPLAR, IS_CEZA_HESAPLARI } from "../../../servis/hesapIsCeza";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { YayinIncelemesi } from "./YayinIncelemesi";
import { Pencere, useToast } from "../../ds";
import { useKomut } from "../../kancalar";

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
const GAZETE = "https://www.resmigazete.gov.tr";
const NOT: Record<string, string> = { "yasal-faiz": "31.07.2026’dan itibaren TCMB reeskont oranının %80’i (3095 s. Kanun m.1)." };

/** The latest figure of a table of dated rates, with the day it is in force from; other tables only say when they were saved. */
function sonDeger(t: TabloGorunumu): string {
  if (t.durum === "Değer yok") return "Değer yok";
  const son = t.tanim.tur === "oran" ? [...t.satirlar].sort((a, b) => b.a.localeCompare(a.a))[0] : undefined;
  return son ? `Son değer: ${son.b} · ${son.goster}` : t.son ? `Son güncelleme: ${t.son}` : "Kayıtlı";
}

/**
 * "Rakamları güncelle" (publish 1.38): one click asks the official data service, shows every change before anything is
 * saved (Uygula · Elle düzelt · Yoksay), and lists the figures it cannot read itself, each with where to look.
 * `tablolar` narrows it to the figures one calculator uses.
 */
export function RakamlariGuncelle({ gorunum, tablolar, getir = SAYFA_GETIR }: { gorunum: readonly TabloGorunumu[]; tablolar?: readonly string[]; getir?: OranGetir }) {
  const komut = useKomut();
  const [acik, setAcik] = useState(false);
  const [durum, setDurum] = useState<OranDurumu | null>(null);
  const [uyari, setUyari] = useState("");
  const bildir = useToast();
  const [bakiyor, setBakiyor] = useState(false);
  const [yoksayilan, setYoksayilan] = useState<Set<string>>(() => yoksayilanlariOku());
  const [limit,setLimit] = useState(8);
  const [duzelt, setDuzelt] = useState<{ anahtar: string; b: string } | null>(null);
  const ilgili = tablolar ? gorunum.filter((t) => tablolar.includes(t.tanim.ad)) : gorunum;
  const satirlar = durum ? oneriSatirlari([...durum.oneriler].sort((a,b) => b.a.localeCompare(a.a)), ilgili, yoksayilan) : [];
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
    setDuzelt(null);
    setDurum(null);
    setBakiyor(true);
    // The status read is local. Only the explicit POST checks sources.
    const once = await oranDurumuOku(getir);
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
      if (alindi(sonuc)) bildir({ metin: kaydedildi(sonuc) ? "Onaylanan değer kaydedildi." : "Kayıt yazılmayı bekliyor.", tur: kaydedildi(sonuc) ? "tamam" : "bilgi" });
      setUyari(alindi(sonuc) ? "" : "Değer kaydedilemedi. Kayıt değişmiş olabilir. Yeniden kontrol edin.");
      setDuzelt(null);
    } finally { setBakiyor(false); }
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
          {issues.length ? <p className="small">Resmî Gazete kapsamı · {issues[0]} — {issues.at(-1)}{missing > 0 ? " · " + missing + " gün bekliyor. Kalan günler için yeniden kontrol edin." : ""}</p> : null}
          {durum?.asgariHata ? <p className="small" role="status">{durum.asgariHata}</p> : null}
          {durum?.eksikKaynaklar?.length ? <p role="alert" className="small">Kısmi kontrol · Okunamayan kaynaklar: {durum.eksikKaynaklar.join(", ")}</p> : null}
          {publications.filter(y => !first(y)).map(renderPublication)}
          {references.length ? <details><summary>İlk kez okunan resmî kaynaklar ({references.length})</summary>{references.map(renderPublication)}</details> : null}
          {satirlar.length > 0 ? (
            <>
              <h3 className="small">{satirlar.length} tutar veya oran önerisi</h3>
              <ul className="set-list rg-liste">
                {satirlar.slice(0, limit).map((s) => (
                  <li key={s.anahtar} className="set-row">
                    <span className="set-n">{s.baslik}</span>
                    <span className="set-status">{s.fark} · {s.alt}</span>
                    <details><summary>İlgili hesaplar</summary><p>{[
                      ...HESAP_MODULLERI.filter(m => m.tablolar.includes(s.girdi.tablo)).map(m => m.ad),
                      ...[...DIGER_HESAPLAR, ...IS_CEZA_HESAPLARI].filter(m => m.alanlar.some(a => a.tablo?.ad === s.girdi.tablo)).map(m => m.ad),
                      ...(s.girdi.tablo === "asgari-ucret" ? ["Asgari ücret"] : [])
                    ].join(", ") || "Resmî tablo"}</p></details>
                    {duzelt?.anahtar === s.anahtar ? (
                      <>
                        <input className="input" aria-label="Yeni değer" inputMode="decimal" value={duzelt.b} onChange={(e) => setDuzelt({ anahtar: s.anahtar, b: e.target.value })} />
                        <span className="small">Öneri {s.girdi.b} → elle düzeltilen {duzelt.b}</span>
                        <button type="button" className="btn sm" disabled={bakiyor || komut.calisiyor} onClick={() => void uygula(s, duzelt.b)}>Kaydet</button>
                        <button type="button" className="btn ghost sm" onClick={() => setDuzelt(null)}>Vazgeç</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn sm" disabled={bakiyor || komut.calisiyor} aria-label={`Uygula: ${s.baslik}`} onClick={() => void uygula(s)}>Uygula</button>
                        <button type="button" className="btn ghost sm" aria-label={`Elle düzelt: ${s.baslik}`} onClick={() => setDuzelt({ anahtar: s.anahtar, b: s.girdi.b })}>Elle düzelt</button>
                        <button type="button" className="btn ghost sm" aria-label={`Yoksay: ${s.baslik}`} onClick={() => setYoksayilan(yoksayilanEkle(s.anahtar))}>Yoksay</button>
                      </>
                    )}
                  </li>
                ))}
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
                    {KAYNAK[t.tanim.ad] ? <span className="small muted">Kaynak: {KAYNAK[t.tanim.ad]}</span> : <a className="btn ghost sm" href={GAZETE} target="_blank" rel="noopener noreferrer" aria-label={`${t.tanim.baslik} kaynağı`}>Resmî Gazete</a>}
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
