import { Fragment, type ReactNode } from "react";
import { basHarf, derdestMi, dosyaAltSatiri, dosyaBasligi, durumTonu, muvekkilAdi, muvekkilAltMetni, siradakiOge, tuzelMi, type Satir, type Ton } from "../../../alan/dosya/sorguListe";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { dosyaIkonu, muvekkilIkonu } from "../../ikonHaritasi";
import { adlandirilanAsama } from "../../../alan/dosya/sorguAsama";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { Sekme } from "./listeAdres";

/** The rows of the Dosyalar list: one look for a dosya or a müvekkil wherever it is listed (the list, a client's page). */

/** The tone of each kind of dosya: the 4 px edge of its row (Gül is arabuluculuk everywhere). */
export const SEKME_TON: Record<Sekme, Ton> = { Davalar: "deniz", İcra: "kum", Soruşturma: "yaprak", Arabuluculuk: "gul" };

/** What the "sonraki" cell is on each kind of dosya. */
const SEKME_TUR: Record<Sekme, DosyaTur> = { Davalar: "dava", İcra: "icra", Soruşturma: "sorusturma", Arabuluculuk: "arabuluculuk" };
const OGE_ETIKET: Record<Sekme, string> = { Davalar: "Duruşma", İcra: "Teslim", Soruşturma: "", Arabuluculuk: "Toplantı" };

export function Baglanti({ r, muvekkil, className, children }: { r: Satir; muvekkil: boolean; className: string; children: ReactNode }) {
  const no = r.kayit;
  if (!no) return <div className={className} aria-disabled="true">{children}</div>;
  return <a className={className} href={`#dosyalar?${muvekkil ? "m" : "k"}=${encodeURIComponent(no)}`}>{children}</a>;
}

export function Ayrik({ parcalar }: { parcalar: (string | undefined)[] }) {
  const dolu = parcalar.filter((p): p is string => Boolean(p && p.trim()));
  return (
    <>
      {dolu.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? <span className="dl2-ayrac"> · </span> : null}
          <span>{p}</span>
        </Fragment>
      ))}
    </>
  );
}

export function Hap({ durum }: { durum: string | undefined }) {
  if (!durum) return null;
  return <span className={`dl2-pill dl2-t-${durumTonu(durum)}`}>{durum}</span>;
}

export function Rozet({ ad }: { ad: string | undefined }) {
  if (!ad) return null;
  // a short name from the team list ("AD", "GCB") shows as it is; a full name of a person not on the list shows its initials
  return <span className="dl2-rozet" title={ad}>{/\s/.test(ad.trim()) || ad.trim().length > 4 ? basHarf(ad) : ad.trim()}</span>;
}

export function Kutu({ ton, ikon }: { ton: Ton; ikon: IkonAd }) {
  return <span className={`dl2-kutu dl2-t-${ton}`}><Ikon ad={ikon} /></span>;
}

/** The next thing on a dosya in its kind's tone: "Duruşma 30 Kas 11:00", "Süre 9 Ara", "Sonuç bekleniyor" with "bugün 10:35" under it. */
function Oge({ r, sekme, zaman }: { r: Satir; sekme: Sekme; zaman: string }) {
  const o = siradakiOge(r, OGE_ETIKET[sekme], zaman);
  if (!o.ana) return null;
  return (
    <span className={`dd-oge dd-t-${o.ton}`}>
      <span className="dd-oge-ana">{o.ana}</span>
      {o.alt ? <span className="dd-oge-alt">{o.alt}</span> : null}
    </span>
  );
}

/** Durum only when the dosya is not simply running, then the stage (the step the office's text names; nothing when it names none), then the person in charge. */
function Etiketler({ r, sekme }: { r: Satir; sekme: Sekme }) {
  const asama = adlandirilanAsama(SEKME_TUR[sekme], { durum: r.durum ?? "", asama: r.asama ?? "" });
  return (
    <span className="dd-etiket">
      {derdestMi(r.durum) ? null : <Hap durum={r.durum} />}
      {asama ? <span className="dl2-pill dl2-t-tas" title={`Aşama: ${asama}`}>{asama}</span> : null}
      <Rozet ad={r.sorumlu} />
    </span>
  );
}

function Sag({ r, sekme, zaman }: { r: Satir; sekme: Sekme; zaman: string }) {
  return (
    <span className="dd-sag">
      <Etiketler r={r} sekme={sekme} />
      <Oge r={r} sekme={sekme} zaman={zaman} />
      {r.kayit ? <span className="dd-no num">{r.kayit}</span> : null}
    </span>
  );
}

/** `bugunIso` carries the hour when the page has it ("2026-11-25T15:00"), so a hearing that has passed waits for its result. */
export function SatirGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  return (
    <Baglanti r={r} muvekkil={false} className={`dd-satir dd-k-${SEKME_TON[sekme]}`}>
      <span className="dd-kutu" aria-hidden="true"><Ikon ad={dosyaIkonu(sekme)} /></span>
      <span className="dd-orta">
        <span className="dd-l1"><span className="dd-ad">{dosyaBasligi(r)}</span></span>
        <span className="dd-l2"><Ayrik parcalar={dosyaAltSatiri(r)} /></span>
      </span>
      <Sag r={r} sekme={sekme} zaman={bugunIso} />
    </Baglanti>
  );
}

export function KartGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  return (
    <Baglanti r={r} muvekkil={false} className={`dd-kart dd-k-${SEKME_TON[sekme]}`}>
      <span className="dd-l1"><span className="dd-ad">{dosyaBasligi(r)}</span></span>
      <span className="dd-l2"><Ayrik parcalar={dosyaAltSatiri(r)} /></span>
      <Sag r={r} sekme={sekme} zaman={bugunIso} />
    </Baglanti>
  );
}

/** A client: name and a person or building icon over "5 süren dosya · sıradaki 3 Ara · bakiye −1.240 TL (borçlu)". */
export function MuvekkilSatiri({ r, zaman }: { r: Satir; zaman: string }) {
  const alt = muvekkilAltMetni(r, zaman);
  const durum = (r.durum ?? "").trim();
  return (
    <Baglanti r={r} muvekkil className="dd-satir dd-k-gok">
      <span className="dd-kutu" aria-hidden="true"><Ikon ad={muvekkilIkonu(muvekkilAdi(r), tuzelMi(r.tur) ? "tüzel kişi" : (r.tur ?? ""))} /></span>
      <span className="dd-orta">
        <span className="dd-l1"><span className="dd-ad">{muvekkilAdi(r)}</span></span>
        <span className="dd-l2">{alt}</span>
      </span>
      <span className="dd-sag">
        <span className="dd-etiket">
          {durum && durum.toLocaleLowerCase("tr") !== "aktif" ? <Hap durum={durum} /> : null}
          <Rozet ad={r.sorumlu} />
        </span>
        {r.kayit ? <span className="dd-no num">{r.kayit}</span> : null}
      </span>
    </Baglanti>
  );
}
