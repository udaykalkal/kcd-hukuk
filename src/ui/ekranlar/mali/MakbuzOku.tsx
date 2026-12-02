import { useState } from "react";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { ekOku } from "../../../servis/ekOku";
import { makbuzAlanlari } from "./makbuz";
import { DosyaAlani } from "../../ds";

/** "Makbuzdan oku" (publish 1.24): the words of a receipt are read in the page and fill the form; the file is not uploaded. */
export function MakbuzOku({ bugun, onTutar, onTarih }: { bugun: string; onTutar: (t: string) => void; onTarih: (t: string) => void }) {
  const [tutarlar, setTutarlar] = useState<number[]>([]);
  const [not, setNot] = useState("");
  const [secilen, setSecilen] = useState<File | null>(null);

  async function oku(f: File) {
    const s = await ekOku(f.name, new Uint8Array(await f.arrayBuffer()));
    if (!s.ok) {
      setTutarlar([]);
      return setNot(s.neden);
    }
    const a = makbuzAlanlari(s.metin, bugun);
    setTutarlar(a.tutarlar);
    if (a.tarih) onTarih(a.tarih);
    if (a.tutarlar[0] !== undefined) onTutar(liraMetni(a.tutarlar[0] as Kurus));
    setNot(a.tutarlar.length ? "Makbuzdan dolduruldu. Tutarı ve tarihi belgeyle karşılaştırın. Dosya yüklenmedi." : "Makbuzda tutar bulunamadı; elle yazın.");
  }

  return (
    <div>
      <label className="small" htmlFor="mh-makbuz">Makbuzdan oku (PDF, Word ya da UDF; isteğe bağlı)</label>
      <DosyaAlani id="mh-makbuz" etiket="Makbuz" dosya={secilen} onDegis={(f) => { setSecilen(f); if (f) void oku(f); }} kabul=".pdf,.docx,.udf" />
      {tutarlar.length > 1 ? (
        <div className="btn-row" role="group" aria-label="Makbuzdaki tutarlar">
          {tutarlar.map((t) => <button key={t} type="button" className="btn ghost sm" onClick={() => onTutar(liraMetni(t as Kurus))}>{liraMetni(t as Kurus)} TL</button>)}
        </div>
      ) : null}
      {not ? <p className="small muted" role="status">{not}</p> : null}
    </div>
  );
}
