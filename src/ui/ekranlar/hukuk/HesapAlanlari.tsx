import { useState, type ReactNode } from "react";
import type { HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { giydirilmisEkle } from "../../../servis/hesapSonuc";
import { Anahtar, FormSatiri, ParaAlani, TarihAlani } from "../../ds";
import { donemMetni, tabloSatiriMetni, tabloSayisi, type TabloGoruntusu } from "./hesapForm";

export type Alan = HesapTanimi["alanlar"][number];
export type ListeSutunu = { ad: string; etiket: string; tur: string; secenekler?: readonly { id: string; ad: string }[] };
export type ListeTanimi = { ad: string; etiket: string; ekle: string; sutunlar: readonly ListeSutunu[] };

/** The control of one typed value: the same whether it sits in the form or in a row of a list. */
export function Kontrol({ id, tur, deger, onDegis, simdi, secenekler, etiket, satirda = false }: { id: string; tur: string; deger: string; onDegis: (v: string) => void; simdi: Date; secenekler?: readonly { deger: string; etiket: string }[] | undefined; etiket?: string; satirda?: boolean }): ReactNode {
  const ek = etiket ? { etiket } : {};
  if (tur === "para") return <ParaAlani id={id} deger={deger} onDegis={onDegis} {...ek} />;
  if (tur === "tarih") return <TarihAlani id={id} deger={deger} onDegis={onDegis} simdi={simdi} {...(satirda ? { kisayol: false, takvim: false } : {})} {...ek} />;
  if (tur === "secim") {
    const bos = deger === "" && !(secenekler ?? []).some((s) => s.deger === "");
    return (
      <select id={id} className="select" value={deger} aria-label={etiket} onChange={(e) => onDegis(e.target.value)}>
        {bos ? <option value="">Seçin</option> : null}
        {(secenekler ?? []).map((s) => <option key={s.deger} value={s.deger}>{s.etiket}</option>)}
      </select>
    );
  }
  if (tur === "liste") return <textarea id={id} className="textarea hg-metin" value={deger} aria-label={etiket} onChange={(e) => onDegis(e.target.value)} />;
  return <input id={id} className="input" inputMode={tur === "tam" ? "numeric" : tur === "metin" || tur === "sure" || tur === "kesir" ? "text" : "decimal"} autoComplete="off" value={deger} aria-label={etiket} onChange={(e) => onDegis(e.target.value)} />;
}

/** One row of the form. A field an office table feeds shows the table's figure and its period; "Bu hesapta farklı değer kullan" (asked for) opens it for this one calculation. */
export function AlanSatiri({ h, a, deger, yaz, kaynak, okuma, simdi, hata, ek }: { h: string; a: Alan; deger: string; yaz: (v: string) => void; kaynak: string | undefined; okuma: TabloGoruntusu | null | undefined; simdi: Date; hata: string | undefined; ek?: ReactNode }): ReactNode {
  const [farkli, setFarkli] = useState(false);
  const id = `hg-${h}-${a.ad}`;
  const tabloda = a.tur !== "evet" && a.tur !== "liste" && a.tablo !== undefined;
  if (a.tur === "evet") {
    return (
      <FormSatiri not={kaynak ?? a.not}>
        <Anahtar etiket={a.etiket} acik={deger === "evet"} onDegis={(x) => yaz(x ? "evet" : "hayir")} />
      </FormSatiri>
    );
  }
  const tabloModu = tabloda && !farkli && deger === "";
  const not = hata ? undefined : kaynak ?? (tabloModu ? undefined : a.not);
  return (
    <FormSatiri etiket={a.etiket} htmlFor={id} {...(not ? { not } : {})} {...(kaynak ? { etiketEk: <span className="hk-dosyadan">Dosyadan</span> } : {})}>
      {tabloModu ? (
        <span className="hg-tablodan">
          <output id={id}>{okuma && !okuma.sonrasi && a.tablo ? tabloSayisi(a.tablo.ad, a.tablo.deger, okuma.deger) : "Tabloda yok"}</output>
          <span className="small muted">{okuma && a.tablo ? tabloSatiriMetni(a.tablo.ad, okuma) : ""}</span>
          {okuma?.sonrasi ? <span className="small hk-tablo-eksik" role="status">Seçilen tarih son onaylı dönemden sonradır. Son onaylı dönem: {donemMetni(okuma)}.</span> : null}
          <button type="button" className="btn link" aria-label="Bu hesapta farklı değer kullan" onClick={() => setFarkli(true)}>Değiştir</button>
        </span>
      ) : (
        <>
          <Kontrol key={`${a.ad}-${kaynak ?? ""}`} id={id} tur={a.tur} deger={deger} onDegis={yaz} simdi={simdi} secenekler={a.secenekler} />
          {tabloda ? <button type="button" className="btn link" onClick={() => { yaz(""); setFarkli(false); }}>Tablodaki değeri kullan</button> : null}
        </>
      )}
      {hata ? <span className="fk-n err" role="alert">{hata}</span> : null}
      {ek}
    </FormSatiri>
  );
}

/** Rows of a list of a module form (part payments, creditors): one row per entry, "Çıkar" and the add button. */
export function ListeBolumu({ liste, satirlar, onDegis, simdi }: { liste: ListeTanimi; satirlar: string[][]; onDegis: (s: string[][]) => void; simdi: Date }): ReactNode {
  const bos = (): string[] => liste.sutunlar.map((s) => (s.tur === "secim" ? (s.secenekler?.[0]?.id ?? "") : ""));
  const gorunen = satirlar.length > 0 ? satirlar : [bos()];
  const yaz = (i: number, j: number, v: string) => onDegis(gorunen.map((s, n) => (n === i ? s.map((x, m) => (m === j ? v : x)) : s)));
  return (
    <div className="hg-liste" role="group" aria-label={liste.etiket}>
      <p className="hg-liste-baslik">{liste.etiket}</p>
      {gorunen.map((satir, i) => (
        <FormSatiri key={`${liste.ad}-${i}`} etiket={`${i + 1}. kalem`}>
          <div className="hk-satir">
            {liste.sutunlar.map((s, j) => (
              <div key={s.ad} className="hk-hucre">
                <span className="small muted" aria-hidden="true">{s.etiket}</span>
                <Kontrol id={`hk-${liste.ad}-${i}-${s.ad}`} tur={s.tur} deger={satir[j] ?? ""} onDegis={(v) => yaz(i, j, v)} simdi={simdi} secenekler={s.secenekler?.map((x) => ({ deger: x.id, etiket: x.ad }))} etiket={`${liste.etiket} ${i + 1}. kalem ${s.etiket}`} satirda />
              </div>
            ))}
            {gorunen.length > 1 ? <button type="button" className="btn ghost sm" onClick={() => onDegis(gorunen.filter((_, n) => n !== i))}>Çıkar</button> : null}
          </div>
        </FormSatiri>
      ))}
      <FormSatiri><button type="button" className="btn ghost sm" onClick={() => onDegis([...gorunen, bos()])}>{liste.ekle}</button></FormSatiri>
    </div>
  );
}

/** "Giydirilmiş ücreti hesapla": asked for, never standing; the sum is written into the field only on a press. */
export function GiydirilmisEkleme({ yaz }: { yaz: (aylik: string) => void }): ReactNode {
  const [acik, setAcik] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const [hata, setHata] = useState("");
  const alanlar: [string, string][] = [["ciplak", "Çıplak aylık brüt ücret"], ["yol", "Yol"], ["yemek", "Yemek"], ["prim", "Prim"], ["yillik", "Yıllık ikramiye toplamı"], ["diger", "Diğer aylık düzenli ödemeler"]];
  if (!acik) return <button type="button" className="btn link" onClick={() => setAcik(true)}>Giydirilmiş ücreti hesapla</button>;
  return (
    <div className="hg-giydirilmis" role="group" aria-label="Giydirilmiş ücret">
      {alanlar.map(([ad, etiket]) => (
        <label key={ad} className="field">{etiket}<ParaAlani id={`gy-${ad}`} deger={v[ad] ?? ""} onDegis={(x) => setV((o) => ({ ...o, [ad]: x }))} etiket={etiket} /></label>
      ))}
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      <div className="btn-row">
        <button type="button" className="btn sm" onClick={() => {
          const r = giydirilmisEkle({ ciplak: v.ciplak ?? "", ...(v.yol ? { yol: v.yol } : {}), ...(v.yemek ? { yemek: v.yemek } : {}), ...(v.prim ? { prim: v.prim } : {}), ...(v.yillik ? { yillik: v.yillik } : {}), ...(v.diger ? { diger: v.diger } : {}) });
          if (r.ok) { yaz(r.aylik); setAcik(false); setHata(""); } else setHata(r.metin);
        }}>Ücrete yaz</button>
        <button type="button" className="btn ghost sm" onClick={() => setAcik(false)}>Vazgeç</button>
      </div>
    </div>
  );
}
