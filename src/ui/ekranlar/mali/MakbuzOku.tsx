import { useState } from "react";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { ekOku } from "../../../servis/ekOku";
import { makbuzAlanlari } from "./makbuz";
import { DosyaAlani } from "../../ds";

/**
 * "Makbuzdan oku" (publish 1.24): the words of a receipt are read in the page and fill the form. Since 2.27 the file itself
 * is also kept in Drive when the expense is saved, unless the tick is taken off.
 */
export function MakbuzOku({ bugun, onTutar, onTarih, onDosya, sakla, onSakla, yerVar }: { bugun: string; onTutar: (t: string) => void; onTarih: (t: string) => void; onDosya: (f: File | null) => void; sakla: boolean; onSakla: (v: boolean) => void; /** The case or the client has a Drive folder. */ yerVar: boolean }) {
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
    setNot(a.tutarlar.length ? "Makbuzdan dolduruldu. Tutarı ve tarihi belgeyle karşılaştırın." : "Makbuzda tutar bulunamadı; elle yazın.");
  }

  return (
    <div>
      <label className="small" htmlFor="mh-makbuz">Makbuzdan oku (PDF, Word ya da UDF; isteğe bağlı)</label>
      <DosyaAlani id="mh-makbuz" etiket="Makbuz" dosya={secilen} onDegis={(f) => { setSecilen(f); onDosya(f); setTutarlar([]); setNot(""); if (f) void oku(f); }} kabul=".pdf,.docx,.udf" />
      {tutarlar.length > 1 ? (
        <div className="btn-row" role="group" aria-label="Makbuzdaki tutarlar">
          {tutarlar.map((t) => <button key={t} type="button" className="btn ghost sm" onClick={() => onTutar(liraMetni(t as Kurus))}>{liraMetni(t as Kurus)} TL</button>)}
        </div>
      ) : null}
      {not ? <p className="small muted" role="status">{not}</p> : null}
      {secilen && yerVar ? <label className="small"><input type="checkbox" checked={sakla} onChange={(e) => onSakla(e.target.checked)} /> Makbuzu Drive klasörüne kaydet</label> : null}
      {secilen && !yerVar ? <p className="small muted">Drive klasörü olmadığı için makbuz kaydedilmez; yalnız okunur.</p> : null}
    </div>
  );
}
