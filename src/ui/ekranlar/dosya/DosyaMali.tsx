import { useMemo } from "react";
import type { MaliSatir } from "../../../alan/mali/tip";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useYeni } from "../../app/yeniBaglam";
import { useOturum } from "../../kancalar";
import { gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

/** One line of the money table: when, what kind, what for, how much (a masraf is a minus, an advance a plus). */
interface Hareket {
  s: MaliSatir;
  tur: string;
  tutar: string;
}

/**
 * The Mali tab of a dosya: only the money that belongs to this dosya (tahsilat, masraf, avans), from the same queries as
 * Mali. With none, one sentence and the two ways to start; "Tahsilat ekle" and "Masraf ekle" open the Yeni window with this
 * dosya already chosen.
 */
export function DosyaMali({ dosya, muvekkilNo, gun }: { dosya: string; muvekkilNo: string; gun: string }) {
  const o = useOturum();
  const yeni = useYeni();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const mali = useMemo(() => (o.magaza && muvekkilNo ? muvekkilMalisi(o.magaza, muvekkilNo, gun) : null), [o.magaza, muvekkilNo, gun]);
  const buDosya = (s: MaliSatir): boolean => s.dosyaNo.trim() === dosya;
  const hareketler: Hareket[] = [
    ...(mali?.ekstre.tahsilat ?? []).filter(buDosya).map((s) => ({ s, tur: "Tahsilat", tutar: paraMetni({ [s.kod]: s.tutar }) })),
    ...(mali?.ekstre.avans ?? []).filter(buDosya).map((s) => ({ s, tur: "Avans", tutar: `+ ${kurusMetni(s.tutar)}` })),
    ...(mali?.ekstre.gider ?? []).filter(buDosya).map((s) => ({ s, tur: "Masraf", tutar: `− ${kurusMetni(s.tutar)}` })),
  ].sort((a, b) => (b.s.tarih || b.s.ay).localeCompare(a.s.tarih || a.s.ay));
  const dugmeler = (
    <>
      <button type="button" className="btn" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => yeni.ac("Tahsilat", { dosya })}>Tahsilat ekle</button>
      <button type="button" className="btn" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => yeni.ac("Masraf", { dosya })}>Masraf ekle</button>
    </>
  );
  if (hareketler.length === 0) {
    return (
      <div className="empty compact kartta dy-mali-bos">
        <p>Bu dosyada henüz para hareketi yok</p>
        <div className="btn-row">{dugmeler}</div>
      </div>
    );
  }
  return (
    <div>
      <div className="bel-head">
        <h3 className="card-t">Para hareketleri<span className="count">{hareketler.length}</span></h3>
        <span className="grow" />
        {dugmeler}
      </div>
      <div className="grid-box">
        <table className="grid" aria-label="Para hareketleri">
          <thead>
            <tr>
              {["Tarih", "Tür", "Açıklama", "Tutar"].map((b, i) => <th key={b} className={i === 3 ? "r" : ""}><div className="th">{b}</div></th>)}
            </tr>
          </thead>
          <tbody>
            {hareketler.map(({ s, tur, tutar }) => (
              <tr key={s.id}>
                <td className="num">{gunMetni(s.tarih, s.ay) || "Tarih yok"}</td>
                <td>{tur}</td>
                <td>{s.aciklama}</td>
                <td className="num r">{tutar}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
