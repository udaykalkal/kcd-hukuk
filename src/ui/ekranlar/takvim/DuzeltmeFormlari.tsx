import { useState, type FormEvent } from "react";
import { dosyaSatirlari } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut, useSorgu } from "../../kancalar";

const TURLER = ["Ertelendi", "Ara karar", "Karar", "Yapılamadı"] as const;
const LEHE = ["", "Lehe", "Kısmen", "Aleyhe"] as const;

/** "Dosyaya bağla" (plan D9): the file this hearing belongs to. */
export function DosyayaBaglaFormu({ kayitNo, simdiki, onKapat }: { kayitNo: string; simdiki: string; onKapat: () => void }) {
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const dosyalar = okuma ? (["dava", "icra", "sorusturma", "arabuluculuk"] as const).flatMap((t) => dosyaSatirlari(okuma, t)) : [];
  const [ara, setAra] = useState("");
  const [dosya, setDosya] = useState(simdiki);
  const kucuk = (x: string) => x.toLocaleLowerCase("tr");
  const yazi = (d: Record<string, string>) => [d.kayit, d.muvekkil, d.esas, d.merci ? gorunenMahkeme(d.merci) : ""].filter(Boolean).join(" · ");
  const bulunan = dosyalar.filter((d) => ara.trim() === "" || kucuk(yazi(d)).includes(kucuk(ara.trim()))).slice(0, 100);
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (alindi(await komut.calistir("durusmaDosyaBagla", { kayitNo, dosya }))) onKapat();
  }
  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Dosyaya bağla">
      <label className="small" htmlFor="db-ara">Dosya ara</label>
      <input id="db-ara" className="input" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Müvekkil, mahkeme, esas ya da numara" />
      <label className="small" htmlFor="db-dosya">Dosya</label>
      <select id="db-dosya" className="select" size={6} value={dosya} onChange={(e) => setDosya(e.target.value)}>
        {bulunan.map((d) => <option key={d.kayit} value={d.kayit}>{yazi(d)}</option>)}
      </select>
      <div className="btn-row">
        <button type="submit" className="btn primary" disabled={komut.calisiyor || !dosya || dosya === simdiki}>Bağla</button>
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
        <button type="submit" className="btn primary" disabled={komut.calisiyor || !ozet.trim()}>Kaydet</button>
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}
