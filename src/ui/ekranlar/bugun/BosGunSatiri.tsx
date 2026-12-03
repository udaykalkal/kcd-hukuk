import { useState } from "react";
import { ayAdi, gunAdi, gunNo } from "../../../alan/bugun/sorgular";
import { Ikon } from "../../app/Ikon";
import { bosGunEtiketi, type GunBlogu } from "./bosGunler";

/**
 * A run of empty days (or today, empty) as ONE quiet row: "5–7 Aralık · boş" with a chevron that opens the days it stands for.
 * Today is a row of its own with nothing to open: "Bugün · Perşembe 3 Aralık · iş yok".
 */
export function BosGunSatiri({ blok }: { blok: Exclude<GunBlogu, { tur: "gun" }> }) {
  const [acik, setAcik] = useState(false);
  const etiket = bosGunEtiketi(blok);
  if (blok.tur === "bugunBos") return <section className="ak-gun ak-bos-gun" aria-label={etiket}><p className="ak-bos-satir">{etiket}</p></section>;
  return (
    <section className="ak-gun ak-bos-gun" aria-label={etiket}>
      <button type="button" className="ak-bos-satir ak-bos-dugme" aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
        <span>{etiket}</span>
        <span className={`ak-bos-ok${acik ? " acik" : ""}`} aria-hidden="true"><Ikon ad="chevD" /></span>
      </button>
      {acik ? <ul className="ak-bos-liste">{blok.gunler.map((g) => <li key={g}>{gunAdi(g)} {gunNo(g)} {ayAdi(g)} · iş yok</li>)}</ul> : null}
    </section>
  );
}
