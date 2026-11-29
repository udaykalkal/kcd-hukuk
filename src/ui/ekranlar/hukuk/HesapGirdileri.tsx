import { useId, useState } from "react";
import { kurusOku, liraMetni } from "../../../cekirdek/para";
import { tarihOku } from "../../../cekirdek/tarih";

type Alan = { ad: string; etiket: string; tur: string; tablo?: unknown };
const katla = (s: string) =>
  s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i").replace(/\s+/g, " ").trim();

/** Only an exact, unambiguous label may nominate an input. Money, dates and integers use the form's own parsers. */
export function girdiAdaylari(metin: string, alanlar: readonly Alan[]) {
  return metin.split(/\r?\n/).flatMap((line, i) => {
    const parsed = /^(.{1,160}?)\s*[:=]\s*(.{1,160})$/.exec(line.trim());
    if (!parsed) return [];
    const fields = alanlar.filter((a) => !a.tablo && katla(a.etiket) === katla(parsed[1]!));
    if (fields.length !== 1) return [];
    const alan = fields[0]!,
      raw = parsed[2]!.trim();
    let value = "";
    if (alan.tur === "para") {
      const k = kurusOku(raw);
      if (k.ok && k.deger >= 0) value = liraMetni(k.deger);
    }
    if (alan.tur === "tarih") {
      const d = tarihOku(raw);
      if (d.ok) value = d.deger;
    }
    if (alan.tur === "tam" && /^\d{1,9}$/.test(raw)) value = raw;
    return value ? [{ alan, value, line, i }] : [];
  });
}
export function HesapGirdileri({
  alanlar,
  uygula,
}: {
  alanlar: readonly Alan[];
  uygula: (ad: string, v: string, kaynak: string) => void;
}) {
  const [metin, setMetin] = useState(""),
    [belge, setBelge] = useState(""),
    [sayfa, setSayfa] = useState(0);
  const id = useId(),
    rows = girdiAdaylari(metin, alanlar);
  const adayDegerleri = new Map<string, Set<string>>();
  for (const r of rows) {
    const degerler = adayDegerleri.get(r.alan.ad) ?? new Set<string>();
    degerler.add(r.value);
    adayDegerleri.set(r.alan.ad, degerler);
  }
  const sira = Math.min(sayfa, Math.max(0, Math.ceil(rows.length / 30) - 1));
  return (
    <details>
      <summary>Belgeden girdi öner</summary>
      <label className="field">
        Belge adı ve sayfa
        <input className="input" value={belge} onChange={(e) => setBelge(e.target.value)} />
      </label>
      <label className="field" htmlFor={id}>
        Kaynak pasajı
      </label>
      <textarea
        id={id}
        className="textarea"
        maxLength={200000}
        value={metin}
        onChange={(e) => {
          setMetin(e.target.value);
          setSayfa(0);
        }}
      />
      <p className="small muted">
        Etiketi yanındaki değerle eşleştirir. Örnek biçim:{" "}
        {alanlar.find((a) => a.tur === "para" && !a.tablo)?.etiket ?? "Tutar"}: 1.000,00 TL. İşlem bu cihazda yapılır.
      </p>
      {metin && !rows.length ? (
        <p role="status">Eşleşen girdi bulunamadı. Değeri aşağıdaki forma girebilirsiniz.</p>
      ) : null}
      {rows.slice(sira * 30, (sira + 1) * 30).map((r) => (
        <p key={r.i} className="small">
          {r.line} {(adayDegerleri.get(r.alan.ad)?.size ?? 0) > 1 ? " · Çelişen değer" : ""}{" "}
          <button
            type="button"
            className="btn sm"
            disabled={!belge.trim()}
            onClick={() => uygula(r.alan.ad, r.value, belge.trim() + " · " + r.line.trim())}
          >
            Bu değeri kullan
          </button>
        </p>
      ))}
      {rows.length > 30 ? (
        <div className="btn-row">
          <button type="button" className="btn sm" disabled={sira === 0} onClick={() => setSayfa(sira - 1)}>
            Önceki
          </button>
          <span className="small">
            {sira + 1} / {Math.ceil(rows.length / 30)}
          </span>
          <button
            type="button"
            className="btn sm"
            disabled={(sira + 1) * 30 >= rows.length}
            onClick={() => setSayfa(sira + 1)}
          >
            Sonraki
          </button>
        </div>
      ) : null}
    </details>
  );
}
