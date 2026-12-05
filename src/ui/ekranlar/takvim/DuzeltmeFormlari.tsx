import { KaydetDugmesi } from "../../ds";
import { useState, type FormEvent } from "react";
import { dosyaSatirlari } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { DOSYA_KUTU } from "../../ikonHaritasi";
import { AramaliAlan } from "../ortak/AramaliAlan";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut, useSorgu } from "../../kancalar";

const TURLER = ["Ertelendi", "Ara karar", "Karar", "Yapılamadı"] as const;
const LEHE = ["", "Lehe", "Kısmen", "Aleyhe"] as const;

/** "Dosyaya bağla" (plan D9): the file this hearing belongs to. */
export function DosyayaBaglaFormu({ kayitNo, simdiki, onKapat }: { kayitNo: string; simdiki: string; onKapat: () => void }) {
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const dosyalar = okuma ? (["dava", "icra", "sorusturma", "arabuluculuk"] as const).flatMap((t) => dosyaSatirlari(okuma, t).map((d) => Object.assign(d, { tur: t }))) : [];
  const [dosya, setDosya] = useState(simdiki);
  const secenekler = dosyalar.map((d) => ({ id: d.kayit ?? "", ad: d.merci ? gorunenMahkeme(d.merci) : (d.muvekkil || d.kayit || ""), kod: d.kayit ?? "", ...DOSYA_KUTU[d.tur], ek: [d.muvekkil, d.esas].filter(Boolean).join(" · ") }));
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (alindi(await komut.calistir("durusmaDosyaBagla", { kayitNo, dosya }))) onKapat();
  }
  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Dosyaya bağla">
      <AramaliAlan id="db-dosya" etiket="Dosya" bos="Müvekkil, mahkeme, esas ya da numara yazın" secenekler={secenekler} deger={dosya} onDegis={setDosya} kodluYaz />
      <div className="btn-row">
        <KaydetDugmesi calisiyor={komut.calisiyor} disabled={!dosya || dosya === simdiki} sirasinda="Bağlanıyor…">Bağla</KaydetDugmesi>
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}

/** "Sonucu düzelt" (plan D10). The row keeps the result as "Tür — özet". */
export function SonucDuzeltFormu({ kayitNo, ilk, onKapat }: { kayitNo: string; ilk: { sonuc: string; sonucTur: string; lehe: string }; onKapat: () => void }) {
  const komut = useKomut();
  const [tur, setTur] = useState<string>((TURLER as readonly string[]).includes(ilk.sonucTur) ? ilk.sonucTur : "Ertelendi");
  const [ozet, setOzet] = useState(ilk.sonuc.startsWith(`${ilk.sonucTur} — `) ? ilk.sonuc.slice(ilk.sonucTur.length + 3) : ilk.sonuc);
  const [lehe, setLehe] = useState(ilk.lehe);
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (alindi(await komut.calistir("durusmaSonucDuzelt", { kayitNo, tur, ozet, ...(tur === "Karar" && lehe ? { leheAleyhe: lehe } : {}) }))) onKapat();
  }
  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Sonucu düzelt">
      <label className="small" htmlFor="sd-tur">Ne oldu?</label>
      <select id="sd-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value)}>
        {TURLER.map((t) => <option key={t}>{t}</option>)}
      </select>
      <label className="small" htmlFor="sd-ozet">Özet</label>
      <textarea id="sd-ozet" className="textarea" rows={3} value={ozet} onChange={(e) => setOzet(e.target.value)} />
      {tur === "Karar" ? (
        <>
          <label className="small" htmlFor="sd-lehe">Lehe / aleyhe</label>
          <select id="sd-lehe" className="select" value={lehe} onChange={(e) => setLehe(e.target.value)}>
            {LEHE.map((l) => <option key={l} value={l}>{l || "Belirtilmedi"}</option>)}
          </select>
        </>
      ) : null}
      <p className="small muted">Sonraki duruşma ve dosya durumu değişmez.</p>
      <div className="btn-row">
        <KaydetDugmesi calisiyor={komut.calisiyor} disabled={!ozet.trim()}>Kaydet</KaydetDugmesi>
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}
