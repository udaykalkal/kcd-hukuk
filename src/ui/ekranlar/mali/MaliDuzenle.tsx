import { useState, type FormEvent } from "react";
import type { MaliGirdi } from "../../../alan/mali/tip";
import { hataMetni } from "../../../cekirdek/hata";
import { kurusOku } from "../../../cekirdek/para";
import { alindi } from "../../../oturum/kayitSonucu";
import { Pencere, ParaAlani, TarihAlani } from "../../ds";
import { useKomut } from "../../kancalar";

const tl = (kurus: number | null): string => (kurus === null ? "" : (kurus / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2 }));

/** "Düzenle" on a collection or an expense (plan D12): correct it instead of deleting and typing it again. */
export function MaliDuzenle({ tur, kayitNo, girdi, onKapat }: { tur: "tahsilat" | "masraf"; kayitNo: string; girdi: MaliGirdi; onKapat: () => void }) {
  const komut = useKomut();
  const t = tur === "tahsilat" ? girdi.tahsilatlar.find((x) => x.kayitNo === kayitNo) : undefined;
  const m = tur === "masraf" ? girdi.masraflar.find((x) => x.kayitNo === kayitNo) : undefined;
  const ilk = {
    tarih: t?.tarih ?? m?.tarih ?? "",
    // an expense row holds its figure in one of two columns: the one that has it
    tutar: tl(t ? t.net : (m?.gelir || m?.gider) ?? null),
    aciklama: t?.aciklama ?? m?.aciklama ?? "",
    nevi: m?.nevi ?? "",
  };
  const [d, setD] = useState(ilk);
  const [hata, setHata] = useState("");
  const baslik = tur === "tahsilat" ? "Tahsilatı düzenle" : "Masrafı düzenle";
  const degisti = (Object.keys(ilk) as (keyof typeof ilk)[]).some((k) => d[k] !== ilk[k]);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const alanlar: Record<string, string | number> = {};
    if (d.tarih !== ilk.tarih) alanlar.tarih = d.tarih;
    if (d.aciklama !== ilk.aciklama) alanlar.aciklama = d.aciklama;
    if (d.nevi !== ilk.nevi) alanlar.nevi = d.nevi;
    if (d.tutar !== ilk.tutar) {
      const k = kurusOku(d.tutar.trim());
      if (!k.ok) return setHata(hataMetni(k.kod));
      alanlar[tur === "tahsilat" ? "net" : "tutar"] = k.deger;
    }
    setHata("");
    const y = tur === "tahsilat" ? await komut.calistir("tahsilatDuzenle", { kayitNo, alanlar }) : await komut.calistir("masrafDuzenle", { kayitNo, alanlar });
    if (alindi(y)) onKapat();
  }

  return (
    <Pencere baslik={baslik} altBaslik={kayitNo} onKapat={onKapat} disKapatir={false}>
      <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        <label className="small" htmlFor="md-tarih">Tarih</label>
        <TarihAlani id="md-tarih" deger={d.tarih} onDegis={(v) => setD({ ...d, tarih: v })} />
        {tur === "masraf" ? (
          <>
            <label className="small" htmlFor="md-nevi">Nevi</label>
            <select id="md-nevi" className="select" value={d.nevi} onChange={(e) => setD({ ...d, nevi: e.target.value })}>
              {d.nevi !== "Masraf" && d.nevi !== "Avans" ? <option value={d.nevi}>{d.nevi || "—"}</option> : null}
              <option>Masraf</option>
              <option>Avans</option>
            </select>
          </>
        ) : null}
        <label className="small" htmlFor="md-tutar">{tur === "tahsilat" ? "Net tutar (TL)" : "Tutar (TL)"}</label>
        <ParaAlani id="md-tutar" deger={d.tutar} onDegis={(v) => setD({ ...d, tutar: v })} />
        <label className="small" htmlFor="md-aciklama">Açıklama</label>
        <input id="md-aciklama" className="input" value={d.aciklama} onChange={(e) => setD({ ...d, aciklama: e.target.value })} />
        {hata ? <p role="alert" className="small bad">{hata}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || !degisti}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
