import { Fragment, type ReactNode } from "react";
import { gorunenMahkeme, tarafKisa } from "../../../alan/yazim/sorgular";
import { basHarf, durumTonu, sonrakiBilgi, type Satir, type Ton } from "../../../alan/dosya/sorguListe";
import { Ikon, type IkonAd } from "../../app/Ikon";
import type { Sekme } from "./listeAdres";

/** The rows of the Dosyalar list: one look for a dosya or a müvekkil wherever it is listed (the list, a client's page). */

export const SEKME_TON: Record<Exclude<Sekme, "Müvekkiller">, { ton: Ton; ikon: IkonAd }> = {
  Davalar: { ton: "deniz", ikon: "scale" },
  İcra: { ton: "kum", ikon: "coins" },
  Soruşturma: { ton: "gul", ikon: "search" },
  Arabuluculuk: { ton: "yaprak", ikon: "users" },
};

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

export function Tarih({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  const s = sonrakiBilgi(r.sonraki, bugunIso);
  if (s.ton === "yok") return <span className="dl2-tarih dl2-yok">{sekme === "İcra" ? "—" : "Duruşma yok"}</span>;
  return (
    <span className="dl2-tarih">
      <span className={`dl2-ana dl2-s-${s.ton}`}>{s.ana}</span>
      {s.alt ? <span className="dl2-alt">{s.alt}</span> : null}
    </span>
  );
}

export function Ayrinti({ r }: { r: Satir }) {
  return (
    <span className="dl2-l3">
      {r.asama ? <span>Aşama: {r.asama}</span> : null}
      {r.sureli ? <span className="dl2-sure">Süre: {r.sureli}</span> : null}
      {r.buro ? <span>{r.buro}</span> : null}
    </span>
  );
}

export function Baslik({ r }: { r: Satir }) {
  return <span className="dl2-l1">{tarafKisa(r.muvekkil ?? "")}{r.konu ? ` — ${r.konu}` : ""}</span>;
}

export function Orta({ r }: { r: Satir }) {
  return <span className="dl2-l2"><Ayrik parcalar={[r.karsi ? `Karşı taraf: ${tarafKisa(r.karsi)}` : "", gorunenMahkeme(r.merci ?? ""), r.esas, r.kayit]} /></span>;
}

export function Kutu({ ton, ikon }: { ton: Ton; ikon: IkonAd }) {
  return <span className={`dl2-kutu dl2-t-${ton}`}><Ikon ad={ikon} /></span>;
}

/** "03.12 14:00 duruşma": the next hearing in one short line; past dates take the danger tone. */
export function TarihSatiri({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  const s = sonrakiBilgi(r.sonraki, bugunIso);
  if (s.ton === "yok") return null;
  if (s.iso === null || s.gun === null) return <span className="dl2-ts dl2-s-normal">{s.ana}</span>;
  if (s.ton === "bekliyor") return <span className="dl2-ts dl2-s-bekliyor" title={s.alt}>{s.ana}</span>;
  const saat = /(\d{1,2}:\d{2})/.exec(r.sonraki ?? "")?.[1];
  const gun = s.gun === 0 ? "Bugün" : s.gun === 1 ? "Yarın" : `${s.iso.slice(8, 10)}.${s.iso.slice(5, 7)}`;
  const metin = `${gun}${saat ? ` ${saat}` : ""}${sekme === "Davalar" ? " duruşma" : ""}`;
  return <span className={`dl2-ts dl2-s-${s.ton}`} title={s.alt}>{metin}</span>;
}

export function SatirGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  return (
    <Baglanti r={r} muvekkil={false} className="dl2-satir">
      <Kutu ton={t.ton} ikon={t.ikon} />
      <span className="dl2-orta"><Baslik r={r} /><Orta r={r} /></span>
      <span className="dl2-sag">
        <Hap durum={r.durum} />
        <Rozet ad={r.sorumlu} />
        {r.sureli ? <span className="dl2-ts dl2-sure">Süre: {r.sureli}</span> : null}
        <TarihSatiri r={r} sekme={sekme} bugunIso={bugunIso} />
      </span>
    </Baglanti>
  );
}

export function KartGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  return (
    <Baglanti r={r} muvekkil={false} className="dl2-kart">
      <span className="dl2-kart-ust"><Kutu ton={t.ton} ikon={t.ikon} /><Hap durum={r.durum} /><span className="dl2-bosluk" /><Rozet ad={r.sorumlu} /></span>
      <Baslik r={r} />
      <Orta r={r} />
      <Ayrinti r={r} />
      <Tarih r={r} sekme={sekme} bugunIso={bugunIso} />
    </Baglanti>
  );
}

export function MuvekkilSatiri({ r }: { r: Satir }) {
  return (
    <Baglanti r={r} muvekkil className="dl2-satir dl2-mv">
      <Kutu ton="gok" ikon="user" />
      <span className="dl2-orta">
        <span className="dl2-l1">{r.ad}</span>
        <span className="dl2-l2"><Ayrik parcalar={[r.tur, r.telefon, r.eposta]} /></span>
        <span className="dl2-l3"><span>Derdest {r.derdest ?? ""} · Toplam {r.toplam ?? ""}</span></span>
      </span>
      <span className="dl2-sag"><Hap durum={r.durum} /><Rozet ad={r.sorumlu} /></span>
    </Baglanti>
  );
}
