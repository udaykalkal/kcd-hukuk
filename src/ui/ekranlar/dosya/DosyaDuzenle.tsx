import { useState, type FormEvent } from "react";
import { DAVA_TURLERI, SIFATLAR, SIFAT_SECENEKLERI } from "../../../alan/dosya/sorguSecim";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { kurusOku } from "../../../cekirdek/para";
import { hataMetni } from "../../../cekirdek/hata";
import { alindi } from "../../../oturum/kayitSonucu";
import { Pencere, paraBicimle } from "../../ds";
import { useKomut } from "../../kancalar";
import { YazimNotu } from "../ortak/YazimNotu";
import { KARSI, MERCI } from "./dosyaTur";

interface Alan {
  ad: string;
  etiket: string;
  /** The row's name when it differs from the command's field name. */
  satir?: string;
  secenek?: readonly string[];
  para?: boolean;
  uzun?: boolean;
  /** Offered even where the stored table has no such column: the first save adds it (the client's side, 17-K-08). */
  sutunsuzSunulur?: boolean;
}

function alanlar(tur: DosyaTur): Alan[] {
  const konu = tur === "icra" || tur === "arabuluculuk" ? "konuMetni" : "konu";
  return [
    { ad: "konu", satir: konu, etiket: "Konu" },
    { ad: "merci", etiket: MERCI[tur] },
    { ad: "esas", etiket: "Esas no" },
    { ad: "karsi", etiket: KARSI[tur] },
    { ad: "karsiVekil", etiket: "Karşı vekil" },
    ...(tur === "dava" ? [{ ad: "davaTuru", etiket: "Dava türü", secenek: DAVA_TURLERI }, { ad: "davaDegeri", etiket: "Dosya değeri (TL)", para: true }] : []),
    ...(tur === "icra" ? [{ ad: "alacak", etiket: "Alacak (TL)", para: true }] : []),
    ...(tur === "sorusturma" ? [{ ad: "sifat", etiket: "Müvekkilin sıfatı", secenek: SIFATLAR }] : []),
    ...(tur === "dava" || tur === "icra" ? [{ ad: "sifat", etiket: "Müvekkilin sıfatı", secenek: SIFAT_SECENEKLERI[tur], sutunsuzSunulur: true }] : []),
    { ad: "not", etiket: "Not", uzun: true },
  ];
}

/** "Düzenle" on the Bilgiler tab (plan D2): the file's details corrected where they are read, saved and undone as one. */
export function DosyaDuzenle({ tur, no, satir, onKapat }: { tur: DosyaTur; no: string; satir: Record<string, string>; onKapat: () => void }) {
  const komut = useKomut();
  // a field whose column the records do not have is not offered: saving it could only be refused (the side is the one exception: its first save adds the column)
  const liste = alanlar(tur).filter((a) => a.sutunsuzSunulur || (a.satir ?? a.ad) in satir);
  const ilk = (a: Alan): string => {
    const v = (satir[a.satir ?? a.ad] ?? "").trim();
    return a.para && v ? paraBicimle(v) : v;
  };
  const [deger, setDeger] = useState<Record<string, string>>(() => Object.fromEntries(liste.map((a) => [a.ad, ilk(a)])));
  const [hata, setHata] = useState("");
  const degisen = liste.filter((a) => (deger[a.ad] ?? "").trim() !== ilk(a));

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const yeni: Record<string, string | number> = {};
    for (const a of degisen) {
      const v = (deger[a.ad] ?? "").trim();
      if (!a.para || v === "") yeni[a.ad] = v;
      else {
        const k = kurusOku(v);
        if (!k.ok) return setHata(`${a.etiket}: ${hataMetni(k.kod)}`);
        yeni[a.ad] = k.deger;
      }
    }
    setHata("");
    const y = await komut.calistir("dosyaBilgiDuzenle", { dosya: no, alanlar: yeni });
    if (alindi(y)) onKapat();
  }

  return (
    <Pencere baslik="Dosya bilgilerini düzenle" onKapat={onKapat} disKapatir={false}>
      <form onSubmit={(e) => void gonder(e)} aria-label="Dosya bilgilerini düzenle">
        {liste.map((a) => {
          const id = `dd-${a.ad}`;
          const v = deger[a.ad] ?? "";
          const koy = (x: string) => setDeger({ ...deger, [a.ad]: x });
          return (
            <div key={a.ad}>
              <label className="small" htmlFor={id}>{a.etiket}</label>
              {a.secenek ? (
                <select id={id} className="select" value={v} onChange={(e) => koy(e.target.value)}>
                  <option value="">—</option>
                  {v && !a.secenek.includes(v) ? <option value={v}>{v}</option> : null}
                  {a.secenek.map((s) => <option key={s}>{s}</option>)}
                </select>
              ) : a.uzun ? (
                <textarea id={id} className="textarea" rows={3} value={v} onChange={(e) => koy(e.target.value)} />
              ) : (
                <input id={id} className="input" inputMode={a.para ? "decimal" : undefined} value={v} onChange={(e) => koy(e.target.value)} />
              )}
              {!a.secenek && !a.para && !a.uzun ? <YazimNotu tur="dosya" alan={a.ad} deger={v} mevcut={ilk(a)} dosyaTuru={tur} /> : null}
            </div>
          );
        })}
        {hata ? <p role="alert" className="small bad">{hata}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || degisen.length === 0}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
