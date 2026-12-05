import { enterMi } from "../../ds/klavye";
import { useState } from "react";
import { bindeYuzde } from "./tabloSekli";
import { kararCumlesi, type KararSatiri } from "./kararListesi";

/** The name of a source in words; the page of the source is a link when the relay gave one. */
export function Kaynak({ s }: { s: Pick<KararSatiri, "kaynakAdi" | "kaynakAdres"> }) {
  return s.kaynakAdres ? <a href={s.kaynakAdres} target="_blank" rel="noopener noreferrer">{s.kaynakAdi}</a> : <span>{s.kaynakAdi}</span>;
}

/**
 * What a lawyer typed over the proposed figure, as the table command wants it: the same rules as the table editor. "%" and "TL" are
 * left off; for a per cent figure "‰" at the end reads as per mille and moves the point exactly (`68,31‰` is `6,831`).
 */
export function yazilanDeger(metin: string, yuzde: boolean): { b: string } | { hata: string } {
  let t = metin.trim().replace(/^%\s*/, "").replace(/\s*(TL|₺)$/i, "").trim();
  if (/‰$/.test(t)) {
    const y = yuzde ? bindeYuzde(t.replace(/‰$/, "").trim()) : null;
    if (y === null) return { hata: "Binde değer en çok iki ondalıklı yazılır." };
    t = y;
  }
  return t === "" ? { hata: "Değer yazın." } : { b: t };
}

/**
 * One proposal as the decision sheet and "Güncellemeleri kontrol et" draw it (2.20.1): ONE sentence, one quiet line (the source in
 * words, "N hesabı etkiler"), and two buttons, Kaydet and Yanlış, in the same place on every line. The new figure inside the
 * sentence is the field: tap it, type another figure; Esc or emptying brings the proposed figure back; Kaydet then saves the typed one.
 */
export function KararSatiriGorunumu({ s, mesgul, kaydet, yanlis, adsiz = false }: { s: KararSatiri; mesgul: boolean; adsiz?: boolean; kaydet: (s: KararSatiri, b?: string) => void; yanlis: (s: KararSatiri) => void }) {
  const [duz, setDuz] = useState<string | null>(null);
  const [girilen, setGirilen] = useState<string | null>(null);
  const yuzde = s.yeni.startsWith("%");
  const c = kararCumlesi(s, !adsiz);
  const ad = `${s.tabloBaslik} ${s.donem}`;
  const hata = duz !== null && duz.trim() !== "" ? ("hata" in yazilanDeger(duz, yuzde) ? (yazilanDeger(duz, yuzde) as { hata: string }).hata : "") : girilen !== null && "hata" in yazilanDeger(girilen, yuzde) ? (yazilanDeger(girilen, yuzde) as { hata: string }).hata : "";
  const gosterilen = girilen === null ? c.yeni : `${yuzde ? "%" : ""}${girilen.replace(/^%\s*/, "")}`;
  function bitir(): void {
    if (duz !== null && duz.trim() !== "") setGirilen(duz);
    else setGirilen(null);
    setDuz(null);
  }
  function yaz(): void {
    const metin = duz !== null && duz.trim() !== "" ? duz : girilen;
    if (metin === null) return kaydet(s);
    const y = yazilanDeger(metin, yuzde);
    if ("b" in y) kaydet(s, y.b);
  }
  return (
    <li className="ok-satir">
      <div className="ok-cumle">
        <p className="ok-c">
          {c.bas}
          {duz !== null ? (
            <input
              className="input num ok-alan"
              aria-label="Yeni değer"
              inputMode="decimal"
              autoFocus
              value={duz}
              onChange={(e) => setDuz(e.target.value)}
              onBlur={bitir}
              onKeyDown={(e) => {
                if (e.key === "Escape") { e.stopPropagation(); setGirilen(null); setDuz(null); }
                if (enterMi(e)) { e.preventDefault(); bitir(); }
              }}
            />
          ) : (
            <button type="button" className={`btn link ok-deger${girilen !== null ? " degisti" : ""}`} disabled={mesgul} aria-label={`${ad}: değeri değiştir`} onClick={() => setDuz(girilen ?? s.girdi.b)}>{gosterilen}</button>
          )}
          {c.son}
        </p>
        <p className="small muted ok-kaynakmetni">
          <Kaynak s={s} />
          {s.hesaplar.length > 0 ? (
            <>
              {" · "}
              <details className="ok-hesap">
                <summary>{s.hesaplar.length} hesabı etkiler</summary>
                <span className="small muted">{s.hesaplar.join(", ")}</span>
              </details>
            </>
          ) : null}
        </p>
        {s.alinti ? <p className="small muted ok-alinti"><q>{s.alinti}</q></p> : null}
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
      </div>
      <div className="ok-dugme">
        <button type="button" className="btn tint sm" disabled={mesgul || hata !== ""} aria-label={`Kaydet · ${ad}`} onMouseDown={(e) => { if (duz !== null) e.preventDefault(); }} onClick={yaz}>Kaydet</button>
        <button type="button" className="btn sm" disabled={mesgul} aria-label={`Yanlış · ${ad}`} onClick={() => yanlis(s)}>Yanlış</button>
      </div>
    </li>
  );
}
