import { enterMi } from "../../ds/klavye";
import { useState, useSyncExternalStore } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { gorunenEsas, gorunenTaraf } from "../../../alan/yazim/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import type { IkonAd } from "../../app/Ikon";
import { Kutucuk, Pencere, PencereAlt } from "../../ds";
import type { TintAilesi } from "../../ds/tint";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { useSorgu } from "../../kancalar";
import { dosyaSohbetiniSec, sohbetAdlandir, sohbetDinle, sohbetKaldir, sohbetOzetleri, tumSohbetleriKaldir, type SohbetOzeti } from "../belge/sohbetDurum";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";

/** More than this many conversations: "Tümü" appears and the list on the page stops here. */
const SAYFADA = 10;

const gunFarki = (a: number, simdi: Date): number => Math.round((new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()).getTime() - new Date(new Date(a).getFullYear(), new Date(a).getMonth(), new Date(a).getDate()).getTime()) / 86_400_000);
const trTarih = (a: number): string => new Date(a).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
/** "bugün", "dün" or 02.12.2026: never an ISO date. */
const sohbetZamani = (a: number, simdi: Date): string => {
  const f = gunFarki(a, simdi);
  return f <= 0 ? "bugün" : f === 1 ? "dün" : trTarih(a);
};
/** What the right edge of a row says: the time for today, "dün", or the date. */
const sagZaman = (a: number, simdi: Date): string => (gunFarki(a, simdi) <= 0 ? new Date(a).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : sohbetZamani(a, simdi));
const kisalt = (s: string, n = 72): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Is this computer shared? Then nothing is kept and the Asistan page shows only the greeting and the box. */
function ortakBilgisayarMi(): boolean {
  try {
    return typeof localStorage !== "undefined" && ortakMi(localStorage);
  } catch {
    return false;
  }
}

type Islem = { tur: "sil"; s: SohbetOzeti } | { tur: "ad"; s: SohbetOzeti } | { tur: "hepsi" } | null;

function Satir({ s, simdi, ac, islem }: { s: SohbetOzeti; simdi: Date; ac: (s: SohbetOzeti) => void; islem: (i: Islem) => void }) {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const d = s.kayitNo ? dosyaBul(okuma, s.kayitNo) : null;
  const kime = d ? [gorunenTaraf(d.satir.muvekkil ?? ""), gorunenEsas(d.satir.esas ?? "")].filter(Boolean).join(" · ") || s.kayitNo : s.kayitNo ? s.kayitNo : "Dosyasız";
  // the kind of the conversation: a web search pink, a file blue, a free question purple
  const [ikon, ton]: [IkonAd, TintAilesi] = s.webde ? ["globe", "pink"] : s.kayitNo !== "" ? ["folder", "blue"] : ["spark", "purple"];
  const baslik = s.ad ?? s.ilkSoru;
  return (
    <li className="as-son-li">
      <button type="button" className="as-son-satir" onClick={() => ac(s)}>
        <Kutucuk ikon={ikon} ton={ton} />
        <span className="as-son-metin">
          <span className="as-son-baslik">{kisalt(baslik)}</span>
          <span className="as-son-alt">{[s.calisiyor ? "Sürüyor" : "", kime, s.webde ? "web'de arandı" : ""].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="as-son-zaman">{sagZaman(s.son, simdi)}</span>
      </button>
      <AcilirMenu etiket="⋯" ad="Konuşma işlemleri" baslik="Konuşma işlemleri" sinif="btn ghost sm as-son-menu">
        {(kapat) => (
          <>
            <MenuOgesi ikon="chevR" onClick={() => { kapat(); ac(s); }}>Aç</MenuOgesi>
            <MenuOgesi ikon="duzenle" onClick={() => { kapat(); islem({ tur: "ad", s }); }}>Yeniden adlandır</MenuOgesi>
            <MenuAyirac />
            <MenuOgesi ikon="kapat" tehlikeli devre={s.calisiyor} {...(s.calisiyor ? { baslik: "Yanıt sürerken silinmez." } : {})} onClick={() => { kapat(); islem({ tur: "sil", s }); }}>Sil</MenuOgesi>
          </>
        )}
      </AcilirMenu>
    </li>
  );
}

function AdPenceresi({ s, onKapat }: { s: SohbetOzeti; onKapat: () => void }) {
  const [ad, setAd] = useState(s.ad ?? s.ilkSoru);
  const kaydet = () => { sohbetAdlandir(s.anahtar, ad.trim() === s.ilkSoru ? "" : ad); onKapat(); };
  return (
    <Pencere baslik="Yeniden adlandır" boyut="S" onKapat={onKapat} disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem="Kaydet" onEylem={kaydet} />}>
      <div className="pencere-form">
        <label className="small" htmlFor="sk-ad">Konuşmanın adı</label>
        <input id="sk-ad" className="input" value={ad} maxLength={80} onChange={(e) => setAd(e.target.value)} onKeyDown={(e) => { if (enterMi(e)) { e.preventDefault(); kaydet(); } }} />
      </div>
    </Pencere>
  );
}

/**
 * "Son konuşmalar" under the box of the Asistan page (2.22.2): one white card with hairline rows, like Bugün. A row is a tinted tile of
 * its kind (a web search pink, a file blue, a free question purple), the title, a grey line (the file and its esas, or "Dosyasız"; "web'de
 * arandı"), the time at the right and a ⋯ menu: Aç, Yeniden adlandır, Sil. Deleting asks first and removes the conversation from this
 * device only (chat history in the browser; no Drive file is touched). "Tümünü sil" sits at the right of the heading (2.22.3). "Tümü" shows only above ten.
 * Nothing is drawn on a shared computer (nothing is kept there) or when there is nothing to list.
 */
export function SonKonusmalar({ simdi }: { simdi: Date }) {
  useSyncExternalStore(sohbetDinle, () => sohbetOzetleri().length, () => 0);
  const [tum, setTum] = useState(false);
  const [is, setIs] = useState<Islem>(null);
  if (ortakBilgisayarMi()) return null;
  const hepsi = sohbetOzetleri();
  if (hepsi.length === 0) return null;
  const ac = (s: SohbetOzeti) => {
    setTum(false);
    // a conversation of the page itself reopens on the page; one of a file reopens in that file
    if (s.kayitNo === "") { dosyaSohbetiniSec("", s.anahtar); return; }
    dosyaSohbetiniSec(s.kayitNo, s.anahtar, true);
    location.hash = `dosyalar?k=${encodeURIComponent(s.kayitNo)}`;
  };
  const kapat = () => setIs(null);
  return (
    <section className="as-son" aria-label="Son konuşmalar">
      <div className="as-son-ust">
        <h2 className="as-son-bas">Son konuşmalar</h2>
        <span className="as-son-eylem">
          {hepsi.length > SAYFADA ? <button type="button" className="btn link as-son-tumu" onClick={() => setTum(true)}>Tümü</button> : null}
          <button type="button" className="btn link as-son-hepsi" onClick={() => setIs({ tur: "hepsi" })}>Tümünü sil</button>
        </span>
      </div>
      <div className="card as-son-kart">
        <ul className="as-son-liste">{hepsi.slice(0, SAYFADA).map((s) => <Satir key={s.anahtar} s={s} simdi={simdi} ac={ac} islem={setIs} />)}</ul>
      </div>
      {tum ? (
        <Pencere baslik="Son konuşmalar" boyut="M" onKapat={() => setTum(false)}>
          <ul className="as-son-liste as-son-tum">{hepsi.map((s) => <Satir key={s.anahtar} s={s} simdi={simdi} ac={ac} islem={setIs} />)}</ul>
        </Pencere>
      ) : null}
      {is?.tur === "sil" ? (
        <Pencere baslik="Konuşmayı sil" boyut="S" onKapat={kapat} disKapatir={false} alt={<PencereAlt onVazgec={kapat} eylem="Sil" tehlike onEylem={() => { sohbetKaldir(is.s.anahtar); kapat(); }} />}>
          <p>Bu konuşma silinsin mi? Geri alınamaz.</p>
          <p className="small muted">{kisalt(is.s.ad ?? is.s.ilkSoru, 90)}</p>
          <p className="small muted">Yalnız bu bilgisayardaki konuşma geçmişi silinir; dosyalarınıza dokunulmaz.</p>
        </Pencere>
      ) : null}
      {is?.tur === "hepsi" ? (
        <Pencere baslik="Tüm konuşmalar" boyut="S" onKapat={kapat} disKapatir={false} alt={<PencereAlt onVazgec={kapat} eylem="Tümünü sil" tehlike onEylem={() => { tumSohbetleriKaldir(); kapat(); }} />}>
          <p>Tüm konuşmalar silinsin mi? Geri alınamaz.</p>
          <p className="small muted">{hepsi.length} konuşma; yanıtı sürenler kalır. Yalnız bu bilgisayardaki konuşma geçmişi silinir; dosyalarınıza dokunulmaz.</p>
        </Pencere>
      ) : null}
      {is?.tur === "ad" ? <AdPenceresi s={is.s} onKapat={kapat} /> : null}
    </section>
  );
}
