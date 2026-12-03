import { useState, useSyncExternalStore } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { gorunenEsas, gorunenTaraf } from "../../../alan/yazim/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import { Ikon } from "../../app/Ikon";
import { Pencere } from "../../ds";
import { KAYIT_IKONU } from "../../ikonHaritasi";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { useSorgu } from "../../kancalar";
import { dosyaSohbetiniSec, sohbetDinle, sohbetOzetleri, type SohbetOzeti } from "../belge/sohbetDurum";

const gunFarki = (a: number, simdi: Date): number => Math.round((new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()).getTime() - new Date(new Date(a).getFullYear(), new Date(a).getMonth(), new Date(a).getDate()).getTime()) / 86_400_000);
const trTarih = (a: number): string => new Date(a).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
/** "bugün", "dün" or 02.12.2026: never an ISO date. */
export const sohbetZamani = (a: number, simdi: Date): string => {
  const f = gunFarki(a, simdi);
  return f <= 0 ? "bugün" : f === 1 ? "dün" : trTarih(a);
};
const kisalt = (s: string, n = 72): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Is this computer shared? Then nothing is kept and the Asistan page shows only the greeting and the box. */
function ortakBilgisayarMi(): boolean {
  try {
    return typeof localStorage !== "undefined" && ortakMi(localStorage);
  } catch {
    return false;
  }
}

function Satir({ s, simdi, ac }: { s: SohbetOzeti; simdi: Date; ac: (s: SohbetOzeti) => void }) {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const d = s.kayitNo ? dosyaBul(okuma, s.kayitNo) : null;
  const kime = d ? [gorunenTaraf(d.satir.muvekkil ?? ""), gorunenEsas(d.satir.esas ?? "")].filter(Boolean).join(" · ") : s.kayitNo ? s.kayitNo : "Dosyasız";
  const ikon = d ? KAYIT_IKONU[d.tur === "dava" ? "dava" : d.tur === "icra" ? "icra" : d.tur === "sorusturma" ? "sorusturma" : "arabuluculuk"] : "spark";
  return (
    <li>
      <button type="button" className="as-son-satir" onClick={() => ac(s)}>
        <span className="as-son-kutu" aria-hidden="true"><Ikon ad={ikon} /></span>
        <span className="as-son-metin">
          <span className="as-son-baslik">{kisalt(s.ilkSoru)}</span>
          <span className="as-son-alt">{s.calisiyor ? "Sürüyor · " : ""}{kime} · {sohbetZamani(s.son, simdi)}</span>
        </span>
        <Ikon ad="chevR" />
      </button>
    </li>
  );
}

/**
 * "Son konuşmalar" under the box of the Asistan page: the last three conversations (the files' Asistan chats kept on this
 * computer), a tinted icon tile in the look's colour and a chevron; "Tümü" opens the full list. Nothing is drawn on a shared
 * computer (nothing is kept there) or when there is nothing to list.
 */
export function SonKonusmalar({ simdi }: { simdi: Date }) {
  useSyncExternalStore(sohbetDinle, () => sohbetOzetleri().length, () => 0);
  const [tum, setTum] = useState(false);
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
  return (
    <section className="as-son" aria-label="Son konuşmalar">
      <h2 className="as-son-bas">Son konuşmalar</h2>
      <ul className="as-son-liste">{hepsi.slice(0, 3).map((s) => <Satir key={s.anahtar} s={s} simdi={simdi} ac={ac} />)}</ul>
      {hepsi.length > 3 ? <button type="button" className="btn link as-son-tumu" onClick={() => setTum(true)}>Tümü</button> : null}
      {tum ? (
        <Pencere baslik="Son konuşmalar" boyut="M" onKapat={() => setTum(false)}>
          <ul className="as-son-liste as-son-tum">{hepsi.map((s) => <Satir key={s.anahtar} s={s} simdi={simdi} ac={ac} />)}</ul>
        </Pencere>
      ) : null}
    </section>
  );
}
