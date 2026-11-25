import { Fragment, useState } from "react";

/**
 * An amount as the page writes it, with the currency after the number in a smaller, muted weight ("12.500,00 TL" becomes
 * "12.500,00" and a quiet "TL"). Several currencies are joined by " · "; "—" stays as it is. It never wraps.
 */
export function ParaYazi({ metin }: { metin: string }) {
  const parcalar = metin.split(" · ");
  return (
    <span className="muv-para">
      {parcalar.map((p, i) => {
        const m = /^(.*\d)\s+([A-Z]{2,3})$/.exec(p);
        return (
          <Fragment key={`${p}-${i}`}>
            {i > 0 ? <span className="muv-para-ayrac"> · </span> : null}
            {m ? <><span>{m[1]}</span><small>{m[2]}</small></> : <span>{p}</span>}
          </Fragment>
        );
      })}
    </span>
  );
}

/** A value that copies itself when clicked ("Tel 0532 …"): the label, the value, and a short "Kopyalandı" beside it after the click. */
export function KopyaDeger({ etiket, deger }: { etiket: string; deger: string }) {
  const [kopyalandi, setKopyalandi] = useState(false);
  if (deger.trim() === "") return null;
  const kopyala = () => {
    void navigator.clipboard?.writeText(deger).then(
      () => {
        setKopyalandi(true);
        setTimeout(() => setKopyalandi(false), 1500);
      },
      () => undefined,
    );
  };
  return (
    <span className="muv-meta-kutu">
      <button type="button" className="muv-meta-oge" title={`${etiket}: kopyalamak için basın`} aria-label={`${etiket} ${deger} — kopyala`} onClick={kopyala}>
        <span className="muv-meta-ad">{etiket}</span>
        <span className="muv-meta-deger">{deger}</span>
      </button>
      {kopyalandi ? <span className="small muted" role="status">Kopyalandı</span> : null}
    </span>
  );
}

/**
 * How to reach the client, in the header: the phone and the e-mail as copyable text, and "Ara" and "E-posta yaz" as text
 * buttons that show the number or the address (a link may not open on every device, so the words are always readable).
 */
export function Iletisim({ telefon, eposta }: { telefon: string; eposta: string }) {
  const [goster, setGoster] = useState<"ara" | "yaz" | null>(null);
  const tel = telefon.trim();
  const posta = eposta.trim();
  if (tel === "" && posta === "") return null;
  return (
    <div className="muv-meta" role="group" aria-label="İletişim">
      <KopyaDeger etiket="Tel" deger={tel} />
      <KopyaDeger etiket="E-posta" deger={posta} />
      {tel ? <button type="button" className="btn ghost sm" aria-expanded={goster === "ara"} onClick={() => setGoster(goster === "ara" ? null : "ara")}>Ara</button> : null}
      {posta ? <button type="button" className="btn ghost sm" aria-expanded={goster === "yaz"} onClick={() => setGoster(goster === "yaz" ? null : "yaz")}>E-posta yaz</button> : null}
      {goster === "ara" ? <span className="muv-ulas num" role="status">Aramak için: <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}>{tel}</a></span> : null}
      {goster === "yaz" ? <span className="muv-ulas" role="status">Yazmak için: <a href={`mailto:${posta}`}>{posta}</a></span> : null}
    </div>
  );
}
