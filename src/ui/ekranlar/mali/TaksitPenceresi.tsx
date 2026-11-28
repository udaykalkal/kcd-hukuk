import { useState } from "react";
import { kurusOku, liraMetni, type Kurus } from "../../../cekirdek/para";
import { alindi } from "../../../oturum/kayitSonucu";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { kurusMetni } from "./maliDurum";

interface Sira { no?: string; vade: string; tutar: string; odendi: boolean }

/** "Taksitler" of an agreement (publish 1.25): dates and amounts are changed, added or taken out; a paid one stays as it is. */
export function TaksitPenceresi({ anlasma, onKapat }: { anlasma: { kayitNo: string; tutar: number; taksitler: readonly { no: string; vade: string; tutar: number; durum: string }[] }; onKapat: () => void }) {
  const komut = useKomut();
  const [liste, setListe] = useState<Sira[]>(() => anlasma.taksitler.map((t) => ({ no: t.no, vade: t.vade, tutar: liraMetni(t.tutar as Kurus), odendi: t.durum === "Ödendi" })));
  const oku = (s: string): number | null => {
    const r = kurusOku(s);
    return r.ok ? r.deger : null;
  };
  const toplam = liste.reduce((a, x) => a + (oku(x.tutar) ?? 0), 0);
  const eksik = liste.some((x) => !x.vade || (oku(x.tutar) ?? 0) <= 0);
  const degis = (i: number, y: Partial<Sira>) => setListe((l) => l.map((x, j) => (j === i ? { ...x, ...y } : x)));
  return (
    <Pencere baslik={`Taksitler · ${anlasma.kayitNo}`} onKapat={onKapat} boyut="M" disKapatir={false}>
      <form
        aria-label="Taksitler"
        onSubmit={(e) => {
          e.preventDefault();
          const taksitler = liste.map((x) => ({ ...(x.no ? { no: x.no } : {}), vade: x.vade, tutar: oku(x.tutar) as number }));
          void komut.calistir("taksitDegistir", { anlasma: anlasma.kayitNo, taksitler }).then((y) => {
            if (alindi(y)) onKapat();
          });
        }}
      >
        {liste.map((x, i) => (
          <div key={x.no ?? `yeni-${i}`} className="mr-sira">
            <span className="small">{x.no ? `Taksit ${x.no}` : "Yeni taksit"}{x.odendi ? " (ödendi)" : ""}</span>
            <input type="date" className="input mali-tarih" aria-label={`${i + 1}. taksitin vadesi`} value={x.vade} disabled={x.odendi} onChange={(e) => degis(i, { vade: e.target.value })} />
            <input className="input mali-tarih" inputMode="decimal" aria-label={`${i + 1}. taksitin tutarı`} value={x.tutar} disabled={x.odendi} onChange={(e) => degis(i, { tutar: e.target.value })} />
            {x.odendi ? null : <button type="button" className="btn ghost sm" aria-label={`${i + 1}. taksiti çıkar`} onClick={() => setListe((l) => l.filter((_, j) => j !== i))}>Çıkar</button>}
          </div>
        ))}
        <div className="mr-sira">
          <button type="button" className="btn ghost sm" onClick={() => setListe((l) => [...l, { vade: "", tutar: "", odendi: false }])}>Taksit ekle</button>
        </div>
        <p className={toplam === anlasma.tutar ? "small muted" : "small bad"} role="status">Taksit toplamı {kurusMetni(toplam)} · anlaşma {kurusMetni(anlasma.tutar)}</p>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || eksik}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
