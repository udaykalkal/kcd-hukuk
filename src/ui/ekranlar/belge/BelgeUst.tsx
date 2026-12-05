import { enterMi } from "../../ds/klavye";
import { useEffect, useState } from "react";
import type { Taslak } from "../../../alan/belge/sorgular";
import { BekleSatiri, NedenSatiri, YanDugme, type useYanKontrol } from "../../ds";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { belgeAilesi } from "../../../alan/belge/sorgular";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import type { Bicim } from "../../../servis/disaAktar";
import { BICIMLER } from "./belgeYardim";
import { BelgeDurum } from "./BelgeDurum";
import { ISAKISI_AD, SEKME, SEKME_AD, type Ileti, type Pencere, type Sekme } from "./belgeSekmeler";
import { taslakSil } from "./taslakDurum";
import { sayfaKimligi, useGeri } from "../../app/geri";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { BelgeSilPenceresi } from "./BelgeKayitFormlari";

/** The top of the document window: the way back, the name, the buttons, the notices and (docked) the view tabs. */
export function BelgeUst({
  mode, taslak, dosyaAdi, dosyadayiz, baglandi, kaydediyor, yan, ictihatVar, dogrulanacak, ileti, gorunum,
  setIleti, setGorunum, setPencere, setIctihatAcik, setIsaretHata, onAd, onBulgulara, onKapat, onIndir, onYazdir, atifOnce, kayitliBelge,
}: {
  mode: "dock" | "page";
  taslak: Taslak;
  /** The name of the place the back link goes to. */
  dosyaAdi: string;
  dosyadayiz: boolean;
  baglandi: boolean;
  kaydediyor: boolean;
  yan: ReturnType<typeof useYanKontrol>;
  ictihatVar: boolean;
  dogrulanacak: number;
  ileti: Ileti;
  gorunum: Sekme;
  setIleti: (i: Ileti) => void;
  setGorunum: (s: Sekme) => void;
  setPencere: (p: Pencere) => void;
  setIctihatAcik: (a: boolean) => void;
  setIsaretHata: (h: string) => void;
  onAd: (yeni: string) => void;
  onBulgulara: () => void;
  onKapat: (() => void) | undefined;
  onIndir: (b: Bicim) => void;
  onYazdir: () => void;
  atifOnce: (ad: string, devam: () => void) => Promise<void>;
  /** The saved record this draft stands for, when the office's list has one that was not sent: it can be removed from here. */
  kayitliBelge?: BelgeSatiri | null;
}) {
  const [adDuzeni, setAdDuzeni] = useState(false);
  const [adYazi, setAdYazi] = useState("");
  const [silSor, setSilSor] = useState(false);
  const [belgeSil, setBelgeSil] = useState<BelgeSatiri | null>(null);
  // saved and unchanged: the copy here and the record are one paper, so there is one "Sil"
  const tekBelge = Boolean(kayitliBelge) && !taslak.degisti && !taslak.gonderim;
  function adKaydet(yeni: string | null) {
    setAdDuzeni(false);
    if (yeni !== null) onAd(yeni);
  }
  const [indirAcik, setIndirAcik] = useState(false);
  const [isAkisiAcik, setIsAkisiAcik] = useState(false);
  // after the list opens, its first line has the focus (the menu focuses only when it opens)
  useEffect(() => {
    if (indirAcik) document.querySelector<HTMLElement>(".bw-pop [role=\"menuitem\"]")?.focus();
  }, [indirAcik]);
  const bicimMenu = (kapat: () => void) =>
    BICIMLER.map(([b, ad]) => (
      <MenuOgesi key={b} ikon={EYLEM_IKONU.indir} onClick={() => { kapat(); void atifOnce("Yine de indir", () => onIndir(b)); }}>{ad}</MenuOgesi>
    ));
  const dosyaAdresi = `#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}`;
  // back to where the lawyer was; a paper opened on its own goes back to its file, a loose one to Belgeler
  const geri = useGeri(taslak.dosyaNo ? { href: dosyaAdresi, ad: dosyaAdi } : { href: "#belgeler", ad: "Belgeler" });
  const kendiDosyasi = taslak.dosyaNo !== "" && (!geri.izli || sayfaKimligi(geri.href) === `dosya:${taslak.dosyaNo.toUpperCase()}`);
  const geriAdi = kendiDosyasi ? dosyaAdi : geri.ad;
  const geriSozu = kendiDosyasi ? `Dosyaya dön: ${dosyaAdi}` : `Geri dön: ${geriAdi}`;

  const durumChip = (
    <BelgeDurum
      kisaltilir
      d={
        taslak.gonderim
          ? { tur: "sunuldu", kanal: taslak.gonderim.kanal, tarih: taslak.gonderim.tarih }
          : taslak.degisti
            ? { tur: "kaydedilmedi", degisti: taslak.degisti }
            : taslak.drive
              ? { tur: "drive", no: taslak.drive.no, url: taslak.drive.url }
              : { tur: "kaydedilmedi" }
      }
    />
  );

  return (
    <>
      <div className="dw-h bw-h">
        {mode === "page" && !dosyadayiz ? (
          <a className="btn ghost icon bw-geri" href={geri.href} onClick={geri.onClick} aria-label={geriSozu} title={geriSozu}>‹<span className="bw-geri-ad"> {geriAdi}</span></a>
        ) : taslak.dosyaNo && !dosyadayiz ? (
          // the docked view has the same way back as the page (2.11)
          <a className="btn ghost sm bw-geri-yazili" href={geri.href} onClick={geri.onClick}>‹ {geriAdi}</a>
        ) : null}
        <div className="dw-name">
          {adDuzeni ? (
            <input
              className="input bw-ad-in"
              aria-label="Belge adı"
              value={adYazi}
              autoFocus
              onChange={(e) => setAdYazi(e.target.value)}
              onBlur={() => adKaydet(adYazi)}
              onKeyDown={(e) => {
                if (enterMi(e)) adKaydet(adYazi);
                else if (e.key === "Escape") {
                  e.stopPropagation();
                  adKaydet(null);
                }
              }}
            />
          ) : (
            <h2 className="bw-ad">
              <button type="button" className="bw-ad-d" title="Adı değiştirmek için tıklayın" onClick={() => { setAdYazi(taslak.ad); setAdDuzeni(true); }}>{taslak.ad}</button>
            </h2>
          )}
          <div className="dw-meta">
            {taslak.dosyaNo && !(mode === "page" && !dosyadayiz) ? (dosyadayiz ? <span className="chip bw-dosyachip">{taslak.dosyaNo}</span> : <a className="chip bw-dosyachip" href={dosyaAdresi}>{taslak.dosyaNo}</a>) : null}
            {durumChip}
          </div>
        </div>
        <div className="dw-acts bw-acts">
          <button type="button" className="btn primary" disabled={!baglandi || kaydediyor} title={baglandi ? "" : "Önce büro kayıtlarına bağlanın"} onClick={() => setPencere("drive")}>
            {kaydediyor ? "Kaydediliyor…" : "Drive’a kaydet"}
          </button>
          {baglandi ? null : <NedenSatiri neden="Önce büro kayıtlarına bağlanın." />}
          {mode === "page" ? (
            // 2.21 (`belge-A.png`): İndir stands in the header with the three formats inside; in the docked view it stays in ⋯
            <AcilirMenu etiket="İndir" ad="İndir" sinif="btn tint">
              {(kapat) => <>{bicimMenu(kapat)}</>}
            </AcilirMenu>
          ) : null}
          {mode === "page" ? <span className="bw-yandugme"><YanDugme kontrol={yan} ad="Belge paneli" belirtili="Belge panelini" /></span> : null}
          <AcilirMenu etiket="⋯" sinif="btn icon bw-diger" baslik="Diğer işlemler" onKapandi={() => { setIndirAcik(false); setIsAkisiAcik(false); }}>
            {(kapat) => isAkisiAcik ? (
              // the second small list: the parts of the old workflow tab, each in a sheet of its own; the first line goes back
              <>
                <MenuOgesi ikon="chevL" onClick={() => setIsAkisiAcik(false)}>Belge işlemleri</MenuOgesi>
                <MenuAyirac />
                {(["tur", "inceleme", "bagli", "ekler", "karsilastir", "notlar"] as const).filter((b) => b !== "ekler" || ["ek", "dilekce"].includes(belgeAilesi(taslak))).map((b) => (
                  <MenuOgesi key={b} ikon={EYLEM_IKONU.duzenle} onClick={() => { kapat(); setPencere(b); }}>{ISAKISI_AD[b]}…</MenuOgesi>
                ))}
              </>
            ) : indirAcik ? (
              // the second small list: the three formats; the first line goes back
              <>
                <MenuOgesi ikon="chevL" onClick={() => setIndirAcik(false)}>İndir</MenuOgesi>
                <MenuAyirac />
                {bicimMenu(kapat)}
              </>
            ) : (
              <>
                {mode === "dock" ? <MenuOgesi ikon={EYLEM_IKONU.indir} onClick={() => setIndirAcik(true)}>İndir</MenuOgesi> : null}
                <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); void atifOnce("Yine de yazdır", onYazdir); }}>Yazdır</MenuOgesi>
                <MenuAyirac />
                {/* the panel button and the back link are on the page itself; the İçtihat window stays here (eight lines at most) */}
                {ictihatVar ? <MenuOgesi ikon="ictihat" onClick={() => { kapat(); setIctihatAcik(true); }}>İçtihat</MenuOgesi> : null}
                {mode === "page" ? <MenuOgesi ikon={EYLEM_IKONU.duzenle} onClick={() => { kapat(); setAdYazi(taslak.ad); setAdDuzeni(true); }}>Adı değiştir</MenuOgesi> : null}
                <MenuOgesi ikon={KAYIT_IKONU.klasor} onClick={() => { kapat(); setPencere("dosyala"); }}>{taslak.dosyaNo ? "Başka dosyaya taşı" : "Dosyaya ekle"}</MenuOgesi>
                <MenuOgesi ikon="chevR" onClick={() => setIsAkisiAcik(true)}>Belge işlemleri</MenuOgesi>
                <MenuOgesi ikon={EYLEM_IKONU.tamamla} onClick={() => { kapat(); setIsaretHata(""); setPencere("sunuldu"); }}>Sunuldu olarak işaretle</MenuOgesi>
                {mode === "dock" ? <MenuOgesi ikon={EYLEM_IKONU.genislet} href={taslak.dosyaNo ? `#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}&b=${encodeURIComponent(taslak.id)}` : `#belgeler?b=${encodeURIComponent(taslak.id)}`}>Tam sayfa</MenuOgesi> : null}
                <MenuAyirac />
                {kayitliBelge ? <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setBelgeSil(kayitliBelge); }}>{tekBelge ? "Sil" : "Kayıtlı belgeyi sil"}</MenuOgesi> : null}
                {tekBelge ? null : <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setSilSor(true); }}>Taslağı sil</MenuOgesi>}
              </>
            )}
          </AcilirMenu>
        </div>
      </div>
      {belgeSil ? <BelgeSilPenceresi satir={belgeSil} onKapat={() => setBelgeSil(null)} onSilindi={() => { setBelgeSil(null); if (tekBelge) { if (onKapat) onKapat(); else geri.git(); } }} /> : null}
      {dogrulanacak ? (
        // its own row: the header's meta line has no room for it on a phone
        <div className="bw-bulgu"><button type="button" className="chip warn" title="Programın kontrolünün işaretlediği yerler" onClick={onBulgulara}>Doğrulanacak {dogrulanacak}</button></div>
      ) : null}
      {silSor ? (
        <div className="dw-ask bw-sor">
          <p>Bu taslak silinecek{taslak.dosyaNo ? "; öteki bilgisayarlarınızdan da kalkar, büro kayıtlarında arşivli bir kopyası kalır" : ""}. Drive’a kaydedilmiş dosyalar silinmez.</p>
          <div className="btn-row">
            <button type="button" className="btn sm danger" onClick={() => { taslakSil(taslak.id); setSilSor(false); onKapat?.(); }}>Sil</button>
            <button type="button" className="btn ghost sm" onClick={() => setSilSor(false)}>Vazgeç</button>
          </div>
        </div>
      ) : null}
      {kaydediyor ? <BekleSatiri metin="Drive’a kaydediliyor…" sinif="bw-ileti" /> : null}
      {ileti ? (
        <div className={ileti.hata ? "bw-ileti bad" : "bw-ileti"} role="status">
          <span>{ileti.metin}</span>
          {ileti.eylem ? <button type="button" className="btn sm" onClick={() => { const y = ileti.eylem?.yap; setIleti(null); y?.(); }}>{ileti.eylem.ad}</button> : null}
          <button type="button" className="btn ghost sm" aria-label="İletiyi kapat" onClick={() => setIleti(null)}>×</button>
        </div>
      ) : null}
      {mode === "dock" ? (
        <div className="tabs dw-dtabs" role="tablist" aria-label="Belge görünümü">
          <button type="button" className="tab" role="tab" aria-selected={gorunum === "paper"} onClick={() => setGorunum("paper")}>Metin</button>
          {SEKME.map((id) => (
            <button key={id} type="button" className="tab" role="tab" aria-selected={gorunum === id} onClick={() => setGorunum(id)}>{SEKME_AD[id]}</button>
          ))}
        </div>
      ) : null}
    </>
  );
}
